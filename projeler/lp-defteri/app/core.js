// LP Ledger — özel piyasa portföy hesapları (saf mantık)
export const KINDS = ['call', 'distribution', 'nav', 'expected'];
export const FUND_TYPES = ['fund', 'direct', 'spv', 'cofund'];
const DAY = 86400000;
// Yerel biçimli sayılar: "10.000", "1,250,000.50", "2500,5", "1 200"
export function parseNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  let s = String(v ?? '').replace(/[\s\u00a0'’]/g, '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return NaN;
  const ld = s.lastIndexOf('.'), lc = s.lastIndexOf(',');
  if (ld > -1 && lc > -1) { const dec = ld > lc ? '.' : ','; s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.'); }
  else if (ld > -1 || lc > -1) { const sep = ld > -1 ? '.' : ','; const p = s.split(sep); const int = p[0].replace('-', ''); s = p.length > 2 || (p[1].length === 3 && int.length >= 1 && int.length <= 3 && int !== '0') ? p.join('') : p.join('.'); }
  const x = Number(s);
  return Number.isFinite(x) ? x : NaN;
}
const n = (v) => { const x = parseNumber(v); return Number.isFinite(x) ? x : 0; };
const fx = (f) => (n(f.fxToBase) > 0 ? n(f.fxToBase) : 1);
export const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s + 'T00:00:00Z'));
export function todayISO(now = new Date()) { return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
const days = (a, b) => (new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / DAY;

/** XIRR: [{date, amount}] (yatırım negatif, getiri pozitif). Çözüm yoksa null. */
export function xirr(flows) {
  const fl = flows.filter((f) => validDate(f.date) && f.amount !== 0);
  if (!fl.some((f) => f.amount < 0) || !fl.some((f) => f.amount > 0)) return null;
  const t0 = fl.reduce((m, f) => (f.date < m ? f.date : m), fl[0].date);
  const npv = (r) => fl.reduce((s, f) => s + f.amount / Math.pow(1 + r, days(t0, f.date) / 365), 0);
  let lo = -0.9999, hi = 1;
  let flo = npv(lo), fhi = npv(hi);
  while (Math.sign(flo) === Math.sign(fhi) && hi < 1e6) { hi *= 4; fhi = npv(hi); }
  if (Math.sign(flo) === Math.sign(fhi) || !Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid);
    if (Math.abs(fm) < 1e-9 || hi - lo < 1e-10) return mid;
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Bir fonun hesapları (fon para biriminde) */
export function fundMetrics(fund, flows, today) {
  const own = flows.filter((f) => f.fundId === fund.id && validDate(f.date));
  const past = own.filter((f) => f.date <= today);
  const paidIn = past.filter((f) => f.kind === 'call').reduce((s, f) => s + n(f.amount), 0);
  const distributed = past.filter((f) => f.kind === 'distribution').reduce((s, f) => s + n(f.amount), 0);
  const navs = past.filter((f) => f.kind === 'nav').sort((a, b) => (a.date < b.date ? -1 : 1));
  const lastNav = navs.at(-1);
  // Son değerlemeden sonraki çağrı/dağıtımlar NAV'a yansıtılır (yaklaşık güncel değer)
  let nav, navEstimated = false, navDate = today;
  if (lastNav) {
    const after = past.filter((f) => f.date > lastNav.date);
    nav = Math.max(0, n(lastNav.amount) + after.filter((f) => f.kind === 'call').reduce((s, f) => s + n(f.amount), 0) - after.filter((f) => f.kind === 'distribution').reduce((s, f) => s + n(f.amount), 0));
    navEstimated = after.some((f) => f.kind === 'call' || f.kind === 'distribution');
  } else { nav = Math.max(0, paidIn - distributed); navEstimated = true; }
  const commitment = n(fund.commitment);
  const unfunded = Math.max(0, commitment - paidIn);
  const cash = past.filter((f) => f.kind === 'call' || f.kind === 'distribution').map((f) => ({ date: f.date, amount: f.kind === 'call' ? -n(f.amount) : n(f.amount) }));
  const irr = paidIn > 0 ? xirr([...cash, { date: navDate, amount: nav }]) : null;
  const expected = own.filter((f) => f.kind === 'expected' && f.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  return {
    commitment, paidIn, distributed, nav, navEstimated, unfunded,
    dpi: paidIn > 0 ? distributed / paidIn : null,
    rvpi: paidIn > 0 ? nav / paidIn : null,
    tvpi: paidIn > 0 ? (distributed + nav) / paidIn : null,
    calledPct: commitment > 0 ? paidIn / commitment : null,
    irr, expected,
  };
}

/** Portföy toplamları (baz para biriminde) */
export function portfolio(funds, flows, today) {
  const per = funds.map((f) => ({ fund: f, m: fundMetrics(f, flows, today), fx: fx(f) }));
  const sum = (k) => per.reduce((s, p) => s + p.m[k] * p.fx, 0);
  const paidIn = sum('paidIn'), distributed = sum('distributed'), nav = sum('nav');
  const cash = [];
  for (const p of per) {
    for (const f of flows) if (f.fundId === p.fund.id && validDate(f.date) && f.date <= today && (f.kind === 'call' || f.kind === 'distribution')) cash.push({ date: f.date, amount: (f.kind === 'call' ? -n(f.amount) : n(f.amount)) * p.fx });
  }
  const upcoming = per.flatMap((p) => p.m.expected.map((e) => ({ ...e, fundName: p.fund.name, base: n(e.amount) * p.fx, currency: p.fund.currency })))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const in90 = upcoming.filter((u) => days(today, u.date) <= 90).reduce((s, u) => s + u.base, 0);
  return {
    per, commitment: sum('commitment'), paidIn, distributed, nav, unfunded: sum('unfunded'),
    dpi: paidIn > 0 ? distributed / paidIn : null, tvpi: paidIn > 0 ? (distributed + nav) / paidIn : null,
    irr: paidIn > 0 ? xirr([...cash, { date: today, amount: nav }]) : null,
    upcoming, callsNext90: in90, netCash: distributed - paidIn,
  };
}

/** J-eğrisi: tarih sıralı kümülatif net nakit (baz para) */
export function jCurve(funds, flows, today) {
  const fxBy = Object.fromEntries(funds.map((f) => [f.id, fx(f)]));
  const pts = flows.filter((f) => fxBy[f.fundId] && validDate(f.date) && f.date <= today && (f.kind === 'call' || f.kind === 'distribution'))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  let c = 0; const out = [];
  for (const f of pts) { c += (f.kind === 'call' ? -1 : 1) * n(f.amount) * fxBy[f.fundId]; if (out.length && out.at(-1).date === f.date) out.at(-1).value = c; else out.push({ date: f.date, value: c }); }
  return out;
}

// ---------- CSV ----------
export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].reduce((b, c) => (first.split(c).length > first.split(b).length ? c : b), ',');
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.some((f) => f !== '')) rows.push(row); row = []; }
    else field += ch;
  }
  row.push(field); if (row.some((f) => f !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
const KIND_ALIASES = { call: ['call', 'capital call', 'contribution', 'kapitalabruf', 'çağrı'], distribution: ['distribution', 'dist', 'ausschüttung', 'dağıtım'], nav: ['nav', 'valuation', 'bewertung', 'değerleme'], expected: ['expected', 'planned', 'forecast', 'beklenen'] };
export function normKind(s) { s = String(s || '').trim().toLowerCase(); return Object.keys(KIND_ALIASES).find((k) => KIND_ALIASES[k].includes(s)) || null; }
/** CSV satırları (date, fund, type, amount[, currency]) → yeni fonlar + akışlar */
export function importFlows(rows, funds, idGen, existing = []) {
  const byName = new Map(funds.map((f) => [f.name.toLowerCase(), f]));
  const newFunds = [], newFlows = []; let skipped = 0;
  const seen = new Set((existing || []).map((f) => `${f.fundId}|${f.date}|${f.kind}|${n(f.amount)}`));
  for (const r of rows) {
    const date = r.date || r.datum || r.tarih, name = (r.fund || r.fonds || r.fon || '').trim(), kind = normKind(r.type || r.kind || r.typ || r.tür);
    const amount = n(r.amount ?? r.betrag ?? r.tutar);
    if (!validDate(date) || !name || !kind || !(amount > 0)) { skipped++; continue; }
    let f = byName.get(name.toLowerCase());
    if (!f) {
      const cur = String(r.currency || 'EUR').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(cur)) { skipped++; continue; }
      f = { id: idGen(), name, type: 'fund', currency: cur, commitment: 0, fxToBase: 1 }; byName.set(name.toLowerCase(), f); newFunds.push(f);
    }
    const sig = `${f.id}|${date}|${kind}|${amount}`;
    if (seen.has(sig)) { skipped++; continue; }
    seen.add(sig);
    newFlows.push({ id: idGen(), fundId: f.id, date, kind, amount });
  }
  return { newFunds, newFlows, skipped };
}
const esc = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function flowsCSV(funds, flows) {
  const name = Object.fromEntries(funds.map((f) => [f.id, f]));
  return ['date,fund,type,amount,currency', ...flows.filter((f) => name[f.fundId]).sort((a, b) => (a.date < b.date ? -1 : 1)).map((f) => [f.date, name[f.fundId].name, f.kind, f.amount, name[f.fundId].currency].map(esc).join(','))].join('\n');
}

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

// ---------- Şifreleme (Vault ile aynı biçim) ----------
const enc = new TextEncoder(), dec = new TextDecoder();
export function b64(buf) { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
export function unb64(str) { const s = atob(str), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
export const KDF_ITER = 600000, APP_ID = 'lp-ledger';
export async function deriveKey(pass, salt, iterations = KDF_ITER) {
  const c = globalThis.crypto.subtle;
  const base = await c.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return c.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(data, key, salt, iterations = KDF_ITER) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return { app: APP_ID, v: 1, iter: iterations, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
export async function createVault(data, pass) { const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)); const key = await deriveKey(pass, salt); return { blob: await seal(data, key, salt), key, salt }; }
export async function openVault(blob, pass) {
  if (!blob || blob.app !== APP_ID) throw new Error('format');
  const iter = blob.iter || KDF_ITER;
  if (!Number.isInteger(iter) || iter < 100000 || iter > 5000000) throw new Error('format');
  let salt, iv, ct;
  try { salt = unb64(blob.salt); iv = unb64(blob.iv); ct = unb64(blob.ct); } catch { throw new Error('format'); }
  const key = await deriveKey(pass, salt, iter);
  let pt; try { pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct); } catch { throw new Error('wrong-pass'); }
  let data; try { data = JSON.parse(dec.decode(pt)); } catch { throw new Error('format'); }
  return { data, key, salt, iter };
}
export function sanitizeData(d) {
  const str = (v, l = 120) => (typeof v === 'string' ? v.slice(0, l) : '');
  const funds = (Array.isArray(d?.funds) ? d.funds : []).filter((f) => f && typeof f.name === 'string').map((f) => ({
    id: /^[\w-]{1,40}$/.test(f.id || '') ? f.id : uid(), name: str(f.name), manager: str(f.manager), type: FUND_TYPES.includes(f.type) ? f.type : 'fund',
    vintage: str(String(f.vintage ?? ''), 4), currency: /^[A-Z]{3}$/.test(f.currency || '') ? f.currency : 'EUR', commitment: n(f.commitment), fxToBase: n(f.fxToBase) > 0 ? n(f.fxToBase) : 1, notes: str(f.notes, 2000),
  }));
  const ids = new Set(funds.map((f) => f.id));
  const flows = (Array.isArray(d?.flows) ? d.flows : []).filter((x) => x && ids.has(x.fundId) && validDate(x.date) && KINDS.includes(x.kind) && n(x.amount) >= 0)
    .map((x) => ({ id: /^[\w-]{1,40}$/.test(x.id || '') ? x.id : uid(), fundId: x.fundId, date: x.date, kind: x.kind, amount: n(x.amount), note: str(x.note, 300) }));
  const st = d?.settings || {};
  return { funds, flows, settings: { base: /^[A-Z]{3}$/.test(st.base || '') ? st.base : 'EUR' } };
}

export function sampleData(today) {
  const y = Number(today.slice(0, 4));
  const f1 = { id: uid(), name: 'Nordic Buyout Fund VI', manager: 'Example Capital', type: 'fund', vintage: String(y - 5), currency: 'EUR', commitment: 500000, fxToBase: 1 };
  const f2 = { id: uid(), name: 'US Growth Partners III', manager: 'Example Ventures', type: 'fund', vintage: String(y - 3), currency: 'USD', commitment: 250000, fxToBase: 0.92 };
  const f3 = { id: uid(), name: 'Seed — Example AI GmbH', manager: 'Direct', type: 'direct', vintage: String(y - 2), currency: 'EUR', commitment: 50000, fxToBase: 1 };
  const fl = (f, date, kind, amount) => ({ id: uid(), fundId: f.id, date, kind, amount });
  return {
    funds: [f1, f2, f3],
    flows: [
      fl(f1, `${y - 5}-03-15`, 'call', 75000), fl(f1, `${y - 4}-02-10`, 'call', 125000), fl(f1, `${y - 3}-06-01`, 'call', 100000), fl(f1, `${y - 2}-09-20`, 'call', 80000),
      fl(f1, `${y - 1}-04-30`, 'distribution', 120000), fl(f1, `${y}-03-31`, 'distribution', 90000), fl(f1, `${y}-06-30`, 'nav', 395000), fl(f1, addDays(today, 40), 'expected', 50000),
      fl(f2, `${y - 3}-05-01`, 'call', 60000), fl(f2, `${y - 2}-05-01`, 'call', 70000), fl(f2, `${y - 1}-07-15`, 'call', 40000), fl(f2, `${y}-06-30`, 'nav', 205000), fl(f2, addDays(today, 75), 'expected', 30000),
      fl(f3, `${y - 2}-01-20`, 'call', 50000), fl(f3, `${y}-02-01`, 'nav', 120000),
    ],
    settings: { base: 'EUR' },
  };
}
export function addDays(s, k) { return new Date(new Date(s + 'T00:00:00Z').getTime() + k * DAY).toISOString().slice(0, 10); }
