// Varlık Kasası — saf iş mantığı (DOM yok, Node'da test edilebilir)
export const TYPES = ['watch', 'wine', 'spirits', 'cigar', 'art', 'car', 'jewelry', 'other'];
export const COUNTED = ['wine', 'spirits', 'cigar']; // adetli kategoriler
const DAY = 86400000;

// Yerel biçimli sayılar: "1.200,50", "1,200.50", "1 200", "12,5", "€ 9.800"
export function parseNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (v === '' || v === null || v === undefined) return NaN;
  let s = String(v).replace(/[\s\u00a0'’]/g, '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return NaN;
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastDot > -1 && lastComma > -1) {
    const dec = lastDot > lastComma ? '.' : ',';
    s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else {
    const sep = lastDot > -1 ? '.' : lastComma > -1 ? ',' : null;
    if (sep) {
      const parts = s.split(sep);
      const thousands = parts.length > 2 || (parts[1].length === 3 && parts[0].replace('-', '').length >= 1);
      s = thousands ? parts.join('') : parts.join('.');
    }
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
const num = parseNumber;
const or0 = (n) => (Number.isFinite(n) ? n : 0);

export function parseDate(s) {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return isNaN(d) ? null : d;
}
export function todayISO(now = new Date()) {
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0'), d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function daysUntil(dateStr, todayStr) {
  const a = parseDate(todayStr), b = parseDate(dateStr);
  if (!a || !b) return null;
  return Math.round((b - a) / DAY);
}

export function qty(item) {
  if (!COUNTED.includes(item.type)) return 1;
  const q = num(item.quantity);
  return Number.isFinite(q) ? Math.max(0, Math.floor(q)) : 1;
}
export function unitValue(item) {
  const v = num(item.currentValue);
  return Number.isFinite(v) ? v : or0(num(item.purchasePrice));
}
export function itemValue(item) { return unitValue(item) * qty(item); }
export function itemCost(item) { return or0(num(item.purchasePrice)) * qty(item); }

export function totals(items) {
  const byType = {};
  let value = 0, cost = 0;
  for (const it of items) {
    const v = itemValue(it), c = itemCost(it);
    value += v; cost += c;
    const t = (byType[it.type] ||= { value: 0, count: 0 });
    t.value += v; t.count += qty(it);
  }
  const gain = value - cost;
  return { value, cost, gain, gainPct: cost > 0 ? (gain / cost) * 100 : 0, count: items.length, byType };
}

// Şarap içme penceresi: early | ready | last | past | null
export function drinkStatus(item, todayStr) {
  if (item.type !== 'wine') return null;
  const from = num(item.drinkFrom), to = num(item.drinkTo);
  if (!Number.isFinite(from) && !Number.isFinite(to)) return null;
  const y = Number(todayStr.slice(0, 4));
  if (Number.isFinite(from) && y < from) return 'early';
  if (Number.isFinite(to) && y > to) return 'past';
  if (Number.isFinite(to) && y === to) return 'last';
  return 'ready';
}

export function reminders(items, todayStr, horizon = 60) {
  const out = [];
  for (const it of items) {
    for (const kind of ['nextService', 'insuranceRenewal']) {
      const d = daysUntil(it[kind], todayStr);
      if (d !== null && d <= horizon) out.push({ id: it.id, name: it.name, kind, date: it[kind], days: d, overdue: d < 0 });
    }
    const ds = drinkStatus(it, todayStr);
    if ((ds === 'last' || ds === 'past') && qty(it) > 0) {
      out.push({ id: it.id, name: it.name, kind: ds === 'last' ? 'drinkLast' : 'drinkPast', date: String(it.drinkTo), days: ds === 'last' ? 0 : -1, overdue: ds === 'past' });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

export function insuranceGaps(items) {
  return items
    .map((it) => {
      const value = itemValue(it), insured = or0(num(it.insuredValue));
      return { id: it.id, name: it.name, value, insured, gap: value - insured };
    })
    .filter((g) => g.value > 0 && g.gap > 0)
    .sort((a, b) => b.gap - a.gap);
}

export function recordValue(item, value, dateStr) {
  const v = num(value);
  if (!Number.isFinite(v)) return item;
  const hist = Array.isArray(item.valueHistory) ? item.valueHistory.filter((h) => h.date !== dateStr) : [];
  hist.push({ date: dateStr, value: v });
  hist.sort((a, b) => (a.date < b.date ? -1 : 1));
  return { ...item, currentValue: v, valueHistory: hist };
}

// ---------- CSV ----------
export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const cands = [',', ';', '\t'];
  const delim = cands.reduce((best, c) => (first.split(c).length > first.split(best).length ? c : best), ',');
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const CSV_FIELDS = ['id', 'type', 'name', 'brand', 'reference', 'serial', 'purchaseDate', 'purchasePrice', 'currentValue', 'insuredValue', 'insuranceRenewal', 'nextService', 'vintage', 'quantity', 'drinkFrom', 'drinkTo', 'location', 'heir', 'notes'];
const esc = (v) => {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s; // formül enjeksiyonunu önle
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function toCSV(items) {
  return [CSV_FIELDS.join(','), ...items.map((it) => CSV_FIELDS.map((f) => esc(it[f])).join(','))].join('\n');
}

const ALIASES = {
  name: ['name', 'wine', 'title', 'model'],
  brand: ['brand', 'producer', 'maker', 'artist', 'make'],
  type: ['type', 'category'],
  reference: ['reference', 'ref', 'model number'],
  serial: ['serial', 'serial number'],
  vintage: ['vintage', 'year'],
  quantity: ['quantity', 'qty', 'bottles'],
  drinkFrom: ['drinkfrom', 'beginconsume', 'drink from'],
  drinkTo: ['drinkto', 'endconsume', 'drink to'],
  currentValue: ['currentvalue', 'valuation', 'value', 'market value'],
  purchasePrice: ['purchaseprice', 'price', 'cost'],
  purchaseDate: ['purchasedate', 'purchase date'],
  insuredValue: ['insuredvalue', 'insured value'],
  insuranceRenewal: ['insurancerenewal'],
  nextService: ['nextservice'],
  location: ['location', 'bin', 'cellar'],
  heir: ['heir'],
  notes: ['notes', 'note'],
};
export function importRows(rows, defaultType = 'wine', idGen = uid) {
  return rows
    .map((r) => {
      const lower = Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().trim(), v]));
      const it = {};
      for (const [field, keys] of Object.entries(ALIASES)) {
        const k = keys.find((a) => lower[a] !== undefined && lower[a] !== '');
        if (k) it[field] = lower[k];
      }
      if (!it.name) return null;
      it.type = TYPES.includes(it.type) ? it.type : defaultType;
      for (const f of ['purchasePrice', 'currentValue', 'insuredValue', 'quantity']) if (it[f] !== undefined) { const n = num(it[f]); it[f] = Number.isFinite(n) ? n : ''; }
      if (it.vintage === '1001') it.vintage = 'NV'; // CellarTracker NV kodu
      for (const f of ['drinkFrom', 'drinkTo']) if (it[f] === '9999') delete it[f];
      it.id = idGen();
      return it;
    })
    .filter(Boolean);
}

/** Dışarıdan gelen (yedek) veriyi doğrular ve temizler */
export function sanitizeData(d) {
  const items = (Array.isArray(d?.items) ? d.items : [])
    .filter((x) => x && typeof x === 'object' && typeof x.name === 'string')
    .map((x) => {
      const it = {};
      for (const [k, v] of Object.entries(x)) if (/^[A-Za-z]{1,30}$/.test(k) && (v === null || ['string', 'number', 'boolean'].includes(typeof v))) it[k] = v;
      it.id = typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) ? x.id : uid();
      it.type = TYPES.includes(x.type) ? x.type : 'other';
      it.photos = Array.isArray(x.photos) ? x.photos.filter((p) => typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(p)).slice(0, 6) : [];
      it.valueHistory = Array.isArray(x.valueHistory) ? x.valueHistory.filter((h) => h && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && Number.isFinite(h.value)).map((h) => ({ date: h.date, value: h.value })) : [];
      return it;
    });
  const st = d?.settings && typeof d.settings === 'object' ? d.settings : {};
  return { items, settings: { currency: ['EUR', 'USD', 'CHF', 'GBP', 'TRY'].includes(st.currency) ? st.currency : 'EUR', owner: typeof st.owner === 'string' ? st.owner.slice(0, 120) : '' } };
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------- Şifreleme (AES-GCM 256 + PBKDF2-SHA256) ----------
const enc = new TextEncoder(), dec = new TextDecoder();
export function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function unb64(str) {
  const s = atob(str), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
export const KDF_ITER = 600000; // OWASP 2023+ önerisi (PBKDF2-SHA256)
export async function deriveKey(pass, salt, iterations = KDF_ITER) {
  const c = globalThis.crypto.subtle;
  const base = await c.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return c.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(data, key, salt, iterations = KDF_ITER) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return { app: 'varlik-kasasi', v: 1, iter: iterations, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
export async function createVault(data, pass) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pass, salt);
  return { blob: await seal(data, key, salt), key, salt };
}
export async function openVault(blob, pass) {
  if (!blob || blob.app !== 'varlik-kasasi') throw new Error('format');
  const salt = unb64(blob.salt), iter = blob.iter || KDF_ITER;
  if (!Number.isInteger(iter) || iter < 100000 || iter > 5000000) throw new Error('format');
  const key = await deriveKey(pass, salt, iter);
  let pt;
  try {
    pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, key, unb64(blob.ct));
  } catch {
    throw new Error('wrong-pass');
  }
  return { data: JSON.parse(dec.decode(pt)), key, salt, iter };
}

export function sampleItems() {
  const y = new Date().getFullYear();
  return [
    { id: uid(), type: 'watch', name: 'Submariner Date', brand: 'Rolex', reference: '126610LN', serial: 'XXXX1234', purchaseDate: '2021-05-14', purchasePrice: 9800, currentValue: 12900, insuredValue: 10000, insuranceRenewal: `${y + 1}-01-15`, nextService: `${y + 3}-05-01`, location: 'Safe A', valueHistory: [] },
    { id: uid(), type: 'watch', name: 'Royal Oak 15510ST', brand: 'Audemars Piguet', reference: '15510ST.OO.1320ST.06', purchaseDate: '2023-02-01', purchasePrice: 32000, currentValue: 41500, insuredValue: 41500, valueHistory: [] },
    { id: uid(), type: 'wine', name: 'Château Margaux', brand: 'Château Margaux', vintage: '2010', quantity: 6, purchasePrice: 650, currentValue: 980, drinkFrom: y - 2, drinkTo: y, location: 'Cellar B3', valueHistory: [] },
    { id: uid(), type: 'wine', name: 'Barolo Monfortino', brand: 'Giacomo Conterno', vintage: '2015', quantity: 3, purchasePrice: 900, currentValue: 1200, drinkFrom: y + 3, drinkTo: y + 25, valueHistory: [] },
    { id: uid(), type: 'spirits', name: 'Single Malt 25 Year Old', brand: 'Example Distillery', vintage: '1998', quantity: 2, purchasePrice: 1400, currentValue: 1650, insuredValue: 0, location: 'Cellar B1', valueHistory: [] },
    { id: uid(), type: 'art', name: 'Untitled (Blue)', brand: 'Local artist', purchaseDate: '2019-09-20', purchasePrice: 18000, currentValue: 24000, insuredValue: 0, heir: 'Daughter', valueHistory: [] },
    { id: uid(), type: 'car', name: '911 Carrera (993)', brand: 'Porsche', serial: 'WP0ZZZ99ZTS3xxxxx', purchasePrice: 78000, currentValue: 96000, insuredValue: 90000, nextService: `${y}-12-20`, valueHistory: [] },
  ];
}
