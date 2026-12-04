import * as C from './core.js';
import { STR, LANGS } from './i18n.js';
import { LICENSE, FREE_LIMIT } from './config.js';
import { createLicense, openUnlockDialog } from './license.js';

const DB = 'lp-ledger', STORE = 'kv';
const idb = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function kvGet(k) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function kvSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }

const prefs = (() => { try { return JSON.parse(localStorage.getItem('lp-prefs') || '{}'); } catch { return {}; } })();
let lang = prefs.lang || (navigator.language || 'en').slice(0, 2); if (!STR[lang]) lang = 'en';
const lic = createLicense({ app: 'lp-ledger', config: LICENSE });
lic.refresh().catch(() => {});

const S = { data: null, key: null, salt: null, iter: C.KDF_ITER, view: 'overview', fundId: null, editing: null, flash: '' };
const app = document.getElementById('app');
const t = (k, v) => { let s = STR[lang][k] ?? STR.en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, b); return s; };
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loc = () => ({ en: 'en-GB', tr: 'tr-TR', de: 'de-DE' }[lang]);
const base = () => S.data?.settings?.base || 'EUR';
const money = (v, cur = base(), compact = false) => { try { return new Intl.NumberFormat(loc(), { style: 'currency', currency: cur, maximumFractionDigits: 0, notation: compact && Math.abs(v) >= 1e6 ? 'compact' : 'standard' }).format(v || 0); } catch { return Math.round(v || 0) + ' ' + cur; } };
const x = (v) => (v == null ? '—' : v.toFixed(2) + '×');
const pct = (v) => (v == null ? '—' : (v * 100).toFixed(1) + '%');
const fdate = (d) => (C.validDate(d) ? new Date(d + 'T00:00:00Z').toLocaleDateString(loc(), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const today = () => C.todayISO();
document.documentElement.lang = lang;

const bc = 'BroadcastChannel' in self ? new BroadcastChannel('lp-ledger') : null;
if (bc) bc.onmessage = () => { if (S.key) lock(); };
async function persist(prev) {
  try { await kvSet('vault', await C.seal(S.data, S.key, S.salt, S.iter)); bc?.postMessage('changed'); return true; }
  catch { if (prev) S.data = prev; S.flash = t('saveErr'); return false; }
}
const snap = () => structuredClone(S.data);
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const readFile = (f) => f.text();
function askPass(msg) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'dlg';
    d.innerHTML = `<form method="dialog"><p>${h(msg)}</p><input type="password" name="p" required autocomplete="off"><div class="actions"><span class="grow"></span><button value="cancel" formnovalidate>${t('cancel')}</button><button class="primary" value="ok">${t('unlock')}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? d.querySelector('input').value : null; d.remove(); res(v); });
    d.showModal();
  });
}
const unlockPro = () => openUnlockDialog(lic, { title: t('proTitle'), body: t('proBody') + ' ' + t('freeLimit', { n: FREE_LIMIT }), buy: t('buy'), enter: t('enterKey'), activate: t('activate'), cancel: t('cancel'), invalid: t('invalidKey'), network: t('network') }).then((ok) => { if (ok) render(); return ok; });
const needPro = async () => lic.isPro() || unlockPro();

const mark = () => `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><path d="M10 50 L26 34 L36 42 L54 16" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="54" cy="16" r="4" fill="currentColor"/><path d="M8 56h48" stroke="currentColor" stroke-width="3"/></svg>`;
const langPicker = () => `<div class="langs">${Object.entries(LANGS).map(([k, v]) => `<button data-action="lang" data-lang="${k}" class="${k === lang ? 'on' : ''}">${v}</button>`).join('')}</div>`;

async function renderLock() {
  const exists = !!(await kvGet('vault'));
  app.innerHTML = `<main class="lock"><div class="crest">${mark()}</div><h1>${t(exists ? 'unlockTitle' : 'createTitle')}</h1><p class="muted">${h(exists ? t('tagline') : t('createHint'))}</p>
  <form id="lockForm" data-mode="${exists ? 'open' : 'create'}" autocomplete="off">
    <label>${t('pass')}<input type="password" name="p1" required minlength="${exists ? 1 : 8}" autofocus></label>
    ${exists ? '' : `<label>${t('pass2')}<input type="password" name="p2" required></label>`}
    <p class="err" id="lockErr" role="alert"></p><button class="primary" type="submit">${t(exists ? 'unlock' : 'create')}</button></form>${langPicker()}</main>`;
}
async function onLock(form) {
  const err = form.querySelector('#lockErr'), btn = form.querySelector('button'); btn.disabled = true; err.textContent = '';
  try {
    if (form.dataset.mode === 'create') {
      if (form.p1.value.length < 8) throw new Error('errShort');
      if (form.p1.value !== form.p2.value) throw new Error('errMatch');
      const data = { funds: [], flows: [], settings: { base: 'EUR' } };
      const v = await C.createVault(data, form.p1.value);
      Object.assign(S, { data, key: v.key, salt: v.salt, iter: C.KDF_ITER }); await kvSet('vault', v.blob);
    } else {
      const v = await C.openVault(await kvGet('vault'), form.p1.value);
      Object.assign(S, { data: C.sanitizeData(v.data), key: v.key, salt: v.salt, iter: v.iter });
    }
    navigator.storage?.persist?.().catch(() => {});
    S.view = 'overview'; render();
  } catch (e) { err.textContent = t(e.message === 'format' ? 'errFormat' : e.message.startsWith('err') ? e.message : 'errPass'); btn.disabled = false; }
}
function lock() { Object.assign(S, { data: null, key: null, salt: null, editing: null, fundId: null }); renderLock(); }

function render() {
  if (!S.key) return renderLock();
  const tabs = ['overview', 'funds', 'settings'];
  app.innerHTML = `<header class="top"><div class="brand">${mark()}<span>${t('appName')}</span>${lic.configured && lic.isPro() ? `<em class="pro">${t('pro')}</em>` : ''}</div>
    <nav>${tabs.map((v) => `<button data-action="go" data-view="${v}" class="${S.view === v || (v === 'funds' && S.view === 'fund') ? 'on' : ''}">${t(v)}</button>`).join('')}</nav>
    <button class="ghost" data-action="lock">🔒 <span class="hide-s">${t('lock')}</span></button></header>
  ${S.flash ? `<div class="flash" role="status">${h(S.flash)}</div>` : ''}<main class="view">${views[S.view]()}</main>`;
  S.flash = '';
}

const kpi = (label, val, sub = '') => `<div class="kpi"><span>${label}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
function chart(pts) {
  if (pts.length < 2) return '';
  const W = 640, H = 180, P = 8, vals = pts.map((p) => p.value), min = Math.min(0, ...vals), max = Math.max(0, ...vals), r = max - min || 1;
  const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts.at(-1).date).getTime(), tr = t1 - t0 || 1;
  const X = (d) => P + ((new Date(d).getTime() - t0) / tr) * (W - 2 * P), Y = (v) => P + (1 - (v - min) / r) * (H - 2 * P);
  let d = `M${X(pts[0].date)},${Y(0)}`; for (const p of pts) d += ` L${X(p.date)},${Y(p.value)}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('jcurve')}"><line x1="${P}" x2="${W - P}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/><path d="${d}" class="line"/></svg>
  <div class="axis"><span>${fdate(pts[0].date)}</span><span>${money(min, base(), true)} … ${money(max, base(), true)}</span><span>${fdate(pts.at(-1).date)}</span></div>`;
}

const views = {
  overview() {
    const { funds, flows } = S.data;
    if (!funds.length) return `<section class="empty card">${mark()}<h2>${t('empty')}</h2><p class="muted">${h(t('tagline'))}</p><div class="actions"><button class="primary" data-action="newFund">+ ${t('add')}</button><button data-action="sample">${t('sample')}</button></div></section>`;
    const p = C.portfolio(funds, flows, today());
    return `<section class="kpis">
      ${kpi(t('nav'), money(p.nav))}${kpi(t('tvpi'), x(p.tvpi), `${t('dpi')} ${x(p.dpi)}`)}${kpi(t('irr'), pct(p.irr))}
      ${kpi(t('paidIn'), money(p.paidIn), `${t('commitment')} ${money(p.commitment)}`)}${kpi(t('distributed'), money(p.distributed), `${t('netCash')} ${money(p.netCash)}`)}${kpi(t('unfunded'), money(p.unfunded), `${t('next90')}: ${money(p.callsNext90)}`)}
    </section>
    <div class="cols">
      <section class="card"><h2>${t('upcoming')}</h2>${p.upcoming.length ? `<ul class="list">${p.upcoming.map((u) => `<li data-action="openFund" data-id="${h(u.fundId)}"><span>${h(u.fundName)}<small>${fdate(u.date)}</small></span><span class="right">${money(u.amount, u.currency)}${u.currency !== base() ? `<small>≈ ${money(u.base)}</small>` : ''}</span></li>`).join('')}</ul>` : `<p class="muted">${t('noUpcoming')}</p>`}</section>
      <section class="card"><h2>${t('jcurve')}</h2>${chart(C.jCurve(funds, flows, today())) || `<p class="muted">—</p>`}</section>
    </div>
    <section class="card tablecard"><table class="tbl"><thead><tr><th>${t('name')}</th><th class="num">${t('commitment')}</th><th class="num">${t('called')}</th><th class="num">${t('nav')}</th><th class="num">${t('tvpi')}</th><th class="num">${t('dpi')}</th><th class="num">${t('irr')}</th></tr></thead>
      <tbody>${p.per.map(({ fund: f, m }) => `<tr data-action="openFund" data-id="${h(f.id)}"><td><b>${h(f.name)}</b><small>${t('ty_' + f.type)}${f.vintage ? ' · ' + h(f.vintage) : ''} · ${h(f.currency)}</small></td><td class="num">${money(m.commitment, f.currency)}</td><td class="num">${pct(m.calledPct)}</td><td class="num">${money(m.nav, f.currency)}${m.navEstimated ? ` <small>${t('estimated')}</small>` : ''}</td><td class="num">${x(m.tvpi)}</td><td class="num">${x(m.dpi)}</td><td class="num">${pct(m.irr)}</td></tr>`).join('')}</tbody></table></section>`;
  },

  funds() {
    const { funds, flows } = S.data;
    return `<div class="toolbar"><span class="grow"></span><button class="primary" data-action="newFund">+ ${t('add')}</button></div>
    ${funds.length ? `<div class="grid">${funds.map((f) => { const m = C.fundMetrics(f, flows, today()); return `<button class="item" data-action="openFund" data-id="${h(f.id)}"><div class="meta"><small>${t('ty_' + f.type)}${f.manager ? ' · ' + h(f.manager) : ''}</small><b>${h(f.name)}</b><span>${money(m.nav, f.currency)} · ${t('tvpi')} ${x(m.tvpi)} · ${t('irr')} ${pct(m.irr)}</span><div class="bar" title="${t('called')} ${pct(m.calledPct)}"><i style="width:${Math.min(100, (m.calledPct || 0) * 100)}%"></i></div></div></button>`; }).join('')}</div>` : `<p class="muted">${t('empty')}</p>`}`;
  },

  fund() {
    const f = S.editing;
    const isNew = !S.data.funds.some((x) => x.id === f.id);
    const m = isNew ? null : C.fundMetrics(f, S.data.flows, today());
    const flows = S.data.flows.filter((x) => x.fundId === f.id).sort((a, b) => (a.date < b.date ? 1 : -1));
    const inp = (k, type = 'text', extra = '') => `<label>${k === 'fxToBase' ? t('fx', { b: base() }) : t(k)}<input name="${k}" type="${type}" value="${h(f[k])}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} ${extra}></label>`;
    return `
    ${m ? `<section class="kpis small">${kpi(t('commitment'), money(m.commitment, f.currency))}${kpi(t('paidIn'), money(m.paidIn, f.currency), `${t('called')} ${pct(m.calledPct)}`)}${kpi(t('distributed'), money(m.distributed, f.currency))}${kpi(t('nav'), money(m.nav, f.currency), m.navEstimated ? t('estimated') : '')}${kpi(t('tvpi'), x(m.tvpi), `${t('dpi')} ${x(m.dpi)} · ${t('rvpi')} ${x(m.rvpi)}`)}${kpi(t('irr'), pct(m.irr), `${t('unfunded')} ${money(m.unfunded, f.currency)}`)}</section>` : ''}
    <form id="fundForm" class="card form" autocomplete="off">
      <h2>${isNew ? t('add') : h(f.name)}</h2>
      ${inp('name', 'text', 'required maxlength="120"')}${inp('manager')}
      <label>${t('type')}<select name="type">${C.FUND_TYPES.map((ty) => `<option value="${ty}" ${ty === f.type ? 'selected' : ''}>${t('ty_' + ty)}</option>`).join('')}</select></label>
      ${inp('vintage', 'text', 'maxlength="4" inputmode="numeric"')}
      <label>${t('currency')}<select name="currency">${[...new Set(['EUR', 'USD', 'GBP', 'CHF', 'SEK', 'NOK', 'DKK', 'JPY', 'TRY', f.currency].filter(Boolean))].map((c) => `<option ${c === f.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      ${inp('commitment', 'number', 'min="0"')}${inp('fxToBase', 'number', 'min="0"')}
      <label class="wide">${t('notes')}<textarea name="notes" rows="2">${h(f.notes)}</textarea></label>
      <div class="actions wide">${isNew ? '' : `<button type="button" class="danger" data-action="delFund">${t('del')}</button>`}<span class="grow"></span><button type="button" data-action="go" data-view="funds">${t('cancel')}</button><button class="primary" type="submit">${t('save')}</button></div>
    </form>
    ${isNew ? '' : `<section class="card"><h2>${t('flows')}</h2>
      <form id="flowForm" class="flowform" autocomplete="off">
        <label>${t('date')}<input type="date" name="date" required value="${today()}"></label>
        <label>${t('kind')}<select name="kind">${C.KINDS.map((k) => `<option value="${k}">${t('k_' + k)}</option>`).join('')}</select></label>
        <label>${t('amount')} (${h(f.currency)})<input type="number" name="amount" step="any" min="0" required inputmode="decimal"></label>
        <button class="primary">+ ${t('addFlow')}</button>
      </form>
      ${flows.length ? `<table class="tbl"><thead><tr><th>${t('date')}</th><th>${t('kind')}</th><th class="num">${t('amount')}</th><th></th></tr></thead><tbody>${flows.map((fl) => `<tr class="k-${fl.kind}"><td>${fdate(fl.date)}</td><td>${t('k_' + fl.kind)}</td><td class="num">${money(fl.amount, f.currency)}</td><td class="num"><button class="x" data-action="delFlow" data-id="${h(fl.id)}" aria-label="${t('del')}">×</button></td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('noFlows')}</p>`}
    </section>`}`;
  },

  settings() {
    const st = S.data.settings;
    return `<div class="cols">
      <section class="card"><h2>${t('language')} / ${t('base')}</h2>${langPicker()}
        <label>${t('base')}<select id="base">${['EUR', 'USD', 'GBP', 'CHF'].map((c) => `<option ${c === st.base ? 'selected' : ''}>${c}</option>`).join('')}</select></label><p class="muted">${t('autolock')}</p></section>
      ${lic.configured ? `<section class="card"><h2>${t('pro')}</h2>${lic.isPro() ? `<p>✓ ${t('proActive')} <small class="muted">${h(lic.maskedKey())}</small></p><button data-action="removeKey">${t('removeKey')}</button>` : `<p class="muted">${t('proBody')}</p><button class="primary" data-action="pro">${t('activate')}</button>`}</section>` : ''}
      <section class="card"><h2>${t('backup')}</h2><button data-action="exportBackup">${t('exportBackup')}</button><label class="btn">${t('importBackup')}<input type="file" id="backupIn" accept=".json,application/json" hidden></label></section>
      <section class="card"><h2>${t('csv')}</h2><button data-action="exportCsv">${t('exportCsv')}</button><label class="btn">${t('importCsv')}<input type="file" id="csvIn" accept=".csv,text/csv,.txt" hidden></label><p class="muted small">${t('csvHint')}</p><button data-action="sample">${t('sample')}</button></section>
    </div>`;
  },
};

function readFundForm(form) {
  const f = { ...S.editing };
  for (const el of form.elements) if (el.name) f[el.name] = el.value.trim();
  f.commitment = Number(f.commitment) > 0 ? Number(f.commitment) : 0;
  f.fxToBase = Number(f.fxToBase) > 0 ? Number(f.fxToBase) : 1;
  return f;
}
const canAddFund = () => lic.isPro() || S.data.funds.length < FREE_LIMIT;

const actions = {
  lang(el) { lang = el.dataset.lang; prefs.lang = lang; try { localStorage.setItem('lp-prefs', JSON.stringify(prefs)); } catch {} document.documentElement.lang = lang; S.key ? render() : renderLock(); },
  go(el) { S.view = el.dataset.view; S.editing = null; render(); },
  lock,
  async newFund() {
    if (!canAddFund() && !(await unlockPro())) return;
    S.editing = { id: C.uid(), name: '', type: 'fund', currency: base(), commitment: '', fxToBase: 1 }; S.view = 'fund'; render();
  },
  openFund(el) { const f = S.data.funds.find((x) => x.id === el.dataset.id); if (!f) return; S.editing = { ...f }; S.view = 'fund'; render(); },
  async delFund() {
    if (!confirm(t('confirmDel'))) return;
    const prev = snap(); const id = S.editing.id;
    S.data.funds = S.data.funds.filter((f) => f.id !== id); S.data.flows = S.data.flows.filter((f) => f.fundId !== id);
    await persist(prev); S.editing = null; S.view = 'funds'; render();
  },
  async delFlow(el) {
    if (!confirm(t('confirmFlow'))) return;
    const prev = snap(); S.data.flows = S.data.flows.filter((f) => f.id !== el.dataset.id); await persist(prev); render();
  },
  async sample() {
    const prev = snap(); const d = C.sampleData(today());
    const room = lic.isPro() ? d.funds.length : Math.max(0, FREE_LIMIT - S.data.funds.length);
    const funds = d.funds.slice(0, room), ids = new Set(funds.map((f) => f.id));
    S.data.funds.push(...funds); S.data.flows.push(...d.flows.filter((f) => ids.has(f.fundId)));
    await persist(prev); S.view = 'overview'; render();
  },
  async pro() { await unlockPro(); },
  removeKey() { lic.deactivate(); render(); },
  exportBackup() { kvGet('vault').then((b) => download(`lp-ledger-${today()}.json`, JSON.stringify(b), 'application/json')); },
  async exportCsv() { if (!(await needPro())) return; download(`lp-cashflows-${today()}.csv`, '﻿' + C.flowsCSV(S.data.funds, S.data.flows), 'text/csv'); },
};

app.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (el && app.contains(el)) { e.preventDefault(); actions[el.dataset.action]?.(el, e); } });
app.addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.target;
  if (form.id === 'lockForm') return onLock(form);
  if (form.id === 'fundForm') {
    const f = readFundForm(form); if (!f.name) return;
    const prev = snap(), exists = S.data.funds.some((x) => x.id === f.id);
    S.data.funds = exists ? S.data.funds.map((x) => (x.id === f.id ? f : x)) : [...S.data.funds, f];
    if (await persist(prev)) S.editing = f;
    render();
  }
  if (form.id === 'flowForm') {
    const amount = Number(form.amount.value); // type=number → her zaman nokta ondalık
    if (!C.validDate(form.date.value) || !(amount > 0)) return;
    const prev = snap(); S.data.flows.push({ id: C.uid(), fundId: S.editing.id, date: form.date.value, kind: form.kind.value, amount });
    await persist(prev); render();
  }
});
app.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'base') { const prev = snap(); S.data.settings.base = el.value; let other = false; for (const f of S.data.funds) { if (f.currency === el.value) f.fxToBase = 1; else other = true; } if (await persist(prev) && other) S.flash = t('fxCheck'); render(); }
  if (el.id === 'csvIn' && el.files[0]) {
    const file = el.files[0]; el.value = '';
    if (!(await needPro())) return;
    const { newFunds, newFlows, skipped } = C.importFlows(C.parseCSV(await readFile(file)), S.data.funds, C.uid, S.data.flows);
    const prev = snap(); S.data.funds.push(...newFunds); S.data.flows.push(...newFlows);
    if (await persist(prev)) S.flash = t('importDone', { n: newFlows.length, s: skipped }); render();
  }
  if (el.id === 'backupIn' && el.files[0]) {
    const file = el.files[0]; el.value = '';
    try {
      const blob = JSON.parse(await readFile(file));
      if (!confirm(t('restoreConfirm'))) return;
      const pass = await askPass(t('restoreAsk')); if (pass === null) return;
      const v = await C.openVault(blob, pass); const prev = snap();
      S.data = C.sanitizeData(v.data);
      if (await persist(prev)) S.flash = t('restoreDone');
    } catch (err) { S.flash = t(err.message === 'wrong-pass' ? 'errPass' : 'errFormat'); }
    render();
  }
});

let last = Date.now();
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => (last = Date.now()), { passive: true });
setInterval(() => { if (S.key && Date.now() - last > 5 * 60 * 1000) lock(); }, 15000);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
