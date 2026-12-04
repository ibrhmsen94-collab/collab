import * as C from './core.js';
import { STR, LANGS } from './i18n.js';
import { LICENSE, FREE_LIMIT } from './config.js';
import { createLicense, openUnlockDialog } from './license.js';
const lic = createLicense({ app: 'vault', config: LICENSE });
lic.refresh().catch(() => {});

// ---------- depolama (IndexedDB, yalnızca şifreli blob) ----------
const DB = 'varlik-kasasi', STORE = 'kv';
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function kvGet(k) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function kvSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }

const prefs = (() => { try { return JSON.parse(localStorage.getItem('vk-prefs') || '{}'); } catch { return {}; } })();
const savePrefs = () => { try { localStorage.setItem('vk-prefs', JSON.stringify(prefs)); } catch {} };
let lang = prefs.lang || (navigator.language || 'en').slice(0, 2);
if (!STR[lang]) lang = 'en';

const S = { data: null, key: null, salt: null, iter: C.KDF_ITER, view: 'dashboard', filter: 'all', q: '', editing: null, flash: '' };
const app = document.getElementById('app');

const t = (k, vars) => { let s = STR[lang][k] ?? STR.en[k] ?? k; if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b); return s; };
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loc = () => ({ en: 'en-GB', tr: 'tr-TR', de: 'de-DE' }[lang]);
const cur = () => S.data?.settings?.currency || 'EUR';
const money = (n) => new Intl.NumberFormat(loc(), { style: 'currency', currency: cur(), maximumFractionDigits: 0 }).format(n || 0);
const fdate = (d) => { const x = C.parseDate(d); return x ? x.toLocaleDateString(loc(), { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }) : h(d); };
const safeImg = (src) => (typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src) ? src : '');
const today = () => C.todayISO();
const unlockPro = () => openUnlockDialog(lic, { title: t('proTitle'), body: t('proBody') + ' ' + t('freeLimit', { n: FREE_LIMIT }), buy: t('buy'), enter: t('enterKey'), activate: t('activate'), cancel: t('cancel'), invalid: t('invalidKey'), network: t('network') }).then((ok) => { if (ok) render(); return ok; });
const canAdd = (n = 1) => lic.isPro() || S.data.items.length + n <= FREE_LIMIT;
document.documentElement.lang = lang;

const bc = 'BroadcastChannel' in self ? new BroadcastChannel('varlik-kasasi') : null;
if (bc) bc.onmessage = () => { if (S.key) lock(); }; // başka sekme kaydetti → güncel veriyle yeniden aç
// Kaydeder; başarısızsa önceki duruma döner ve kullanıcıya bildirir
async function persist(prev) {
  try {
    await kvSet('vault', await C.seal(S.data, S.key, S.salt, S.iter));
    bc?.postMessage('changed');
    return true;
  } catch {
    if (prev) S.data = prev;
    S.flash = t('saveErr');
    return false;
  }
}
const snap = () => structuredClone(S.data);
function askPass(msg) {
  return new Promise((res) => {
    const d = document.createElement('dialog');
    d.className = 'dlg';
    d.innerHTML = `<form method="dialog"><p>${h(msg)}</p><input type="password" name="p" required autocomplete="off"><div class="actions"><span class="grow"></span><button value="cancel" formnovalidate>${t('cancel')}</button><button class="primary" value="ok">${t('unlock')}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? d.querySelector('input').value : null; d.remove(); res(v); });
    d.showModal();
  });
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const readFile = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(f); });

// ---------- kilit ----------
async function renderLock() {
  const exists = !!(await kvGet('vault'));
  app.innerHTML = `
  <main class="lock">
    <div class="crest">${crest()}</div>
    <h1>${t(exists ? 'unlockTitle' : 'createTitle')}</h1>
    <p class="muted">${exists ? h(t('tagline')) : h(t('createHint'))}</p>
    <form id="lockForm" data-mode="${exists ? 'open' : 'create'}" autocomplete="off">
      <label>${t('pass')}<input type="password" name="p1" required minlength="${exists ? 1 : 8}" autofocus></label>
      ${exists ? '' : `<label>${t('pass2')}<input type="password" name="p2" required></label>`}
      <p class="err" id="lockErr" role="alert"></p>
      <button class="primary" type="submit">${t(exists ? 'unlock' : 'create')}</button>
    </form>
    ${langPicker()}
  </main>`;
}
const langPicker = () => `<div class="langs">${Object.entries(LANGS).map(([k, v]) => `<button data-action="lang" data-lang="${k}" class="${k === lang ? 'on' : ''}">${v}</button>`).join('')}</div>`;
const crest = () => `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><rect x="6" y="10" width="52" height="44" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="10" fill="none" stroke="currentColor" stroke-width="3"/><path d="M32 22v4M32 38v4M22 32h4M38 32h4" stroke="currentColor" stroke-width="3"/></svg>`;

async function onLock(form) {
  const err = form.querySelector('#lockErr'), btn = form.querySelector('button');
  const p1 = form.p1.value;
  btn.disabled = true; err.textContent = '';
  try {
    if (form.dataset.mode === 'create') {
      if (p1.length < 8) throw new Error('errShort');
      if (p1 !== form.p2.value) throw new Error('errMatch');
      const data = { items: [], settings: { currency: 'EUR' } };
      const v = await C.createVault(data, p1);
      Object.assign(S, { data, key: v.key, salt: v.salt, iter: C.KDF_ITER });
      await kvSet('vault', v.blob);
    } else {
      const v = await C.openVault(await kvGet('vault'), p1);
      Object.assign(S, { data: v.data, key: v.key, salt: v.salt, iter: v.iter });
      S.data.items ||= []; S.data.settings ||= { currency: 'EUR' };
    }
    navigator.storage?.persist?.().catch(() => {});
    S.view = 'dashboard'; render();
  } catch (e) {
    err.textContent = t(e.message === 'wrong-pass' ? 'errPass' : e.message === 'format' ? 'errFormat' : e.message.startsWith('err') ? e.message : 'errPass');
    btn.disabled = false;
  }
}
function lock() { Object.assign(S, { data: null, key: null, salt: null, editing: null }); renderLock(); }

// ---------- kabuk ----------
function render() {
  if (!S.key) return renderLock();
  const tabs = ['dashboard', 'collection', 'report', 'settings'];
  app.innerHTML = `
  <header class="top">
    <div class="brand">${crest()}<span>${t('appName')}</span>${lic.configured && lic.isPro() ? `<em class="pro">${t('pro')}</em>` : ''}</div>
    <nav>${tabs.map((v) => `<button data-action="go" data-view="${v}" class="${S.view === v || (v === 'collection' && S.view === 'form') ? 'on' : ''}">${t(v)}</button>`).join('')}</nav>
    <button class="ghost" data-action="lock" title="${t('lock')}">🔒 <span class="hide-s">${t('lock')}</span></button>
  </header>
  ${S.flash ? `<div class="flash" role="status">${h(S.flash)}</div>` : ''}
  <main class="view">${views[S.view]()}</main>`;
  S.flash = '';
}

const typeLabel = (ty) => h(t('t_' + ty));
const daysLabel = (d) => (d < 0 ? t('overdue') : d === 0 ? t('today') : t('inDays', { n: d }));

const views = {
  dashboard() {
    const items = S.data.items, tot = C.totals(items);
    if (!items.length) return emptyState();
    const rem = C.reminders(items, today()), gaps = C.insuranceGaps(items);
    return `
    <section class="hero">
      <p class="label">${t('totalValue')}</p>
      <p class="big">${money(tot.value)}</p>
      <p class="sub">${t('cost')} ${money(tot.cost)} · ${t('gain')} <b class="${tot.gain >= 0 ? 'pos' : 'neg'}">${tot.gain >= 0 ? '+' : ''}${money(tot.gain)} (${tot.gainPct.toFixed(1)}%)</b></p>
    </section>
    <section class="cats">${C.TYPES.filter((ty) => tot.byType[ty]).map((ty) => `
      <button class="cat" data-action="filter" data-type="${ty}"><span>${typeLabel(ty)}</span><b>${money(tot.byType[ty].value)}</b><small>${tot.byType[ty].count} ${t('items')}</small></button>`).join('')}
    </section>
    <div class="cols">
      <section class="card"><h2>${t('reminders')}</h2>
        ${rem.length ? `<ul class="list">${rem.map((r) => `<li data-action="open" data-id="${h(r.id)}" class="${r.overdue ? 'warn' : ''}"><span>${h(r.name)}<small>${t('k_' + r.kind)}</small></span><span class="right">${r.kind.startsWith('drink') ? h(r.date) : fdate(r.date)}<small>${r.kind.startsWith('drink') ? '' : daysLabel(r.days)}</small></span></li>`).join('')}</ul>` : `<p class="muted">${t('noReminders')}</p>`}
      </section>
      <section class="card"><h2>${t('gaps')}</h2>
        ${gaps.length ? `<ul class="list">${gaps.map((g) => `<li data-action="open" data-id="${h(g.id)}"><span>${h(g.name)}<small>${t('insuredValue')}: ${money(g.insured)}</small></span><span class="right neg">−${money(g.gap)}<small>${t('gapOf')}</small></span></li>`).join('')}</ul>` : `<p class="muted">${t('noGaps')}</p>`}
      </section>
    </div>`;
  },

  collection() {
    return `
    <div class="toolbar">
      <div class="chips">${['all', ...C.TYPES].map((ty) => `<button data-action="filter" data-type="${ty}" class="${S.filter === ty ? 'on' : ''}">${ty === 'all' ? t('all') : typeLabel(ty)}</button>`).join('')}</div>
      <input id="q" type="search" placeholder="${t('search')}" value="${h(S.q)}">
      <button class="primary" data-action="new">+ ${t('add')}</button>
    </div>
    <div id="list" class="grid">${listHTML()}</div>`;
  },

  form() {
    const it = S.editing, wine = it.type === 'wine', counted = C.COUNTED.includes(it.type);
    const f = (name, type = 'text', extra = '') => `<label>${t(name)}${name === 'currentValue' && counted ? ` <small>(${t('perBottle')})</small>` : ''}<input name="${name}" type="${type}" value="${h(it[name])}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} ${extra}></label>`;
    const hist = (it.valueHistory || []).filter((p) => Number.isFinite(p.value));
    return `
    <form id="itemForm" class="card form" autocomplete="off">
      <h2>${it._new ? t('add') : h(it.name)}</h2>
      <label>${t('type')}<select name="type">${C.TYPES.map((ty) => `<option value="${ty}" ${ty === it.type ? 'selected' : ''}>${typeLabel(ty)}</option>`).join('')}</select></label>
      ${f('name', 'text', 'required')}${f('brand')}
      ${wine ? f('vintage') + f('quantity', 'number', 'min="0"') + f('drinkFrom', 'number') + f('drinkTo', 'number') : counted ? f('vintage') + f('quantity', 'number', 'min="0"') + f('reference') : f('reference') + f('serial') + f('nextService', 'date')}
      ${f('purchaseDate', 'date')}${f('purchasePrice', 'number', 'min="0"')}${f('currentValue', 'number', 'min="0"')}
      ${f('insuredValue', 'number', 'min="0"')}${f('insuranceRenewal', 'date')}
      ${f('location')}${f('heir')}
      <label class="wide">${t('notes')}<textarea name="notes" rows="3">${h(it.notes)}</textarea></label>
      <div class="wide"><p class="label">${t('photos')}</p>
        <div class="photos">${(it.photos || []).map((p, i) => safeImg(p) ? `<figure><img src="${safeImg(p)}" alt=""><button type="button" data-action="rmphoto" data-i="${i}" aria-label="${t('del')}">×</button></figure>` : '').join('')}
        ${(it.photos || []).length < 6 ? `<label class="addphoto">＋<input type="file" accept="image/*" multiple id="photoIn" hidden></label>` : ''}</div>
      </div>
      ${hist.length > 1 ? `<div class="wide"><p class="label">${t('valueHistory')}</p>${spark(hist)}</div>` : ''}
      <div class="actions wide">
        ${it._new ? '' : `<button type="button" class="danger" data-action="del">${t('del')}</button>`}
        <span class="grow"></span>
        <button type="button" data-action="go" data-view="collection">${t('cancel')}</button>
        <button class="primary" type="submit">${t('save')}</button>
      </div>
    </form>`;
  },

  report() {
    if (!lic.isPro()) return `<section class="empty card">${crest()}<h2>${t('report')}</h2><p class="muted">${t('proFeature')} ${t('proBody')}</p><div class="actions"><button class="primary" data-action="pro">${t('activate')}</button></div></section>`;
    const items = [...S.data.items].sort((a, b) => C.itemValue(b) - C.itemValue(a));
    const tot = C.totals(items);
    const ins = items.reduce((s, i) => s + (Number(i.insuredValue) || 0), 0);
    return `
    <div class="toolbar noprint"><label class="inline">${t('owner')} <input id="owner" value="${h(S.data.settings.owner)}"></label><span class="grow"></span><button class="primary" data-action="print">${t('print')}</button></div>
    <article class="report">
      <header><div>${crest()}</div><div><h1>${t('reportFor')}</h1><p>${h(S.data.settings.owner || '')}</p><p class="muted">${t('generated')}: ${fdate(today())}</p></div></header>
      <table>
        <thead><tr><th>#</th><th></th><th>${t('type')}</th><th>${t('name')}</th><th>${t('serial')} / ${t('reference')}</th><th>${t('purchaseDate')}</th><th class="num">${t('currentValue')}</th><th class="num">${t('insuredValue')}</th></tr></thead>
        <tbody>${items.map((it, i) => `<tr>
          <td>${i + 1}</td><td>${safeImg(it.photos?.[0]) ? `<img src="${safeImg(it.photos[0])}" alt="">` : ''}</td>
          <td>${typeLabel(it.type)}</td>
          <td><b>${h(it.brand)}</b> ${h(it.name)}${C.COUNTED.includes(it.type) ? ` ${h(it.vintage)} × ${C.qty(it)}` : ''}${it.location ? `<br><small>${t('location')}: ${h(it.location)}</small>` : ''}</td>
          <td><small>${h(it.serial)}${it.serial && it.reference ? '<br>' : ''}${h(it.reference)}</small></td>
          <td>${it.purchaseDate ? fdate(it.purchaseDate) : ''}</td>
          <td class="num">${money(C.itemValue(it))}</td><td class="num">${it.insuredValue ? money(it.insuredValue) : '—'}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="6">${t('total')} (${items.length})</td><td class="num">${money(tot.value)}</td><td class="num">${money(ins)}</td></tr></tfoot>
      </table>
    </article>`;
  },

  settings() {
    const st = S.data.settings;
    return `
    <div class="cols">
      <section class="card"><h2>${t('language')} / ${t('currency')}</h2>
        ${langPicker()}
        <label>${t('currency')}<select id="currency">${['EUR', 'USD', 'CHF', 'GBP', 'TRY'].map((c) => `<option ${c === st.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <p class="muted">${t('autolock')}</p>
      </section>
      ${lic.configured ? `<section class="card"><h2>${t('pro')}</h2>${lic.isPro() ? `<p>✓ ${t('proActive')} <small class="muted">${h(lic.maskedKey())}</small></p><button data-action="removeKey">${t('removeKey')}</button>` : `<p class="muted">${t('proBody')} ${t('freeLimit', { n: FREE_LIMIT })}</p><button class="primary" data-action="pro">${t('activate')}</button>`}</section>` : ''}
      <section class="card"><h2>${t('backup')}</h2>
        <button data-action="exportBackup">${t('exportBackup')}</button>
        <label class="btn">${t('importBackup')}<input type="file" id="backupIn" accept=".json,.vault,application/json" hidden></label>
      </section>
      <section class="card"><h2>${t('csv')}</h2>
        <button data-action="exportCsv">${t('exportCsv')}</button>
        <label>${t('type')}<select id="csvType">${C.TYPES.map((ty) => `<option value="${ty}">${typeLabel(ty)}</option>`).join('')}</select></label>
        <label class="btn">${t('importCsv')}<input type="file" id="csvIn" accept=".csv,.txt,text/csv" hidden></label>
        <button data-action="sample">${t('sample')}</button>
      </section>
      <section class="card"><h2>${t('changePass')}</h2>
        <form id="passForm"><label>${t('newPass')}<input type="password" name="p1" minlength="8" required></label><label>${t('pass2')}<input type="password" name="p2" required></label><p class="err" id="passErr" role="alert"></p><button class="primary">${t('save')}</button></form>
      </section>
    </div>`;
  },
};

function emptyState() {
  return `<section class="empty card">${crest()}<h2>${t('empty')}</h2><p class="muted">${h(t('tagline'))}</p>
  <div class="actions"><button class="primary" data-action="new">+ ${t('add')}</button><button data-action="sample">${t('sample')}</button></div></section>`;
}

function listHTML() {
  const q = S.q.toLowerCase();
  const items = S.data.items
    .filter((i) => S.filter === 'all' || i.type === S.filter)
    .filter((i) => !q || [i.name, i.brand, i.reference, i.serial, i.vintage, i.location, i.notes].some((v) => String(v ?? '').toLowerCase().includes(q)))
    .sort((a, b) => C.itemValue(b) - C.itemValue(a));
  if (!items.length) return `<p class="muted">${t('empty')}</p>`;
  return items.map((it) => {
    const ds = C.drinkStatus(it, today()), img = safeImg(it.photos?.[0]);
    return `<button class="item" data-action="open" data-id="${h(it.id)}">
      <div class="thumb">${img ? `<img src="${img}" alt="">` : `<span>${h(typeLabel(it.type)[0])}</span>`}</div>
      <div class="meta"><small>${typeLabel(it.type)}${it.brand ? ' · ' + h(it.brand) : ''}</small><b>${h(it.name)}${it.type === 'wine' && it.vintage ? ' ' + h(it.vintage) : ''}</b>
        <span>${money(C.itemValue(it))}${C.COUNTED.includes(it.type) ? ` · ${C.qty(it)} ${t('quantity').toLowerCase()}` : ''}${ds ? ` <em class="badge ${ds}">${t('d_' + ds)}</em>` : ''}</span></div>
    </button>`;
  }).join('');
}

function spark(hist) {
  const w = 280, hgt = 60, vals = hist.map((p) => p.value), min = Math.min(...vals), max = Math.max(...vals), r = max - min || 1;
  const pts = hist.map((p, i) => `${(i / (hist.length - 1)) * w},${hgt - 6 - ((p.value - min) / r) * (hgt - 12)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${hgt}" role="img" aria-label="${t('valueHistory')}"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"/></svg>
  <small class="muted">${fdate(hist[0].date)} ${money(hist[0].value)} → ${fdate(hist.at(-1).date)} ${money(hist.at(-1).value)}</small>`;
}

async function saveForm(form) {
  let it = readItemForm(form);
  if (!it.name) return false;
  const old = S.data.items.find((i) => i.id === it.id);
  const isNew = !!it._new; delete it._new;
  if (it.currentValue !== '' && String(old?.currentValue ?? '') !== it.currentValue) it = C.recordValue(it, it.currentValue, today());
  const prev = snap();
  S.data.items = isNew ? [...S.data.items, it] : S.data.items.map((i) => (i.id === it.id ? it : i));
  return persist(prev);
}

function readItemForm(form) {
  const it = { ...S.editing };
  for (const el of form.elements) if (el.name) it[el.name] = el.value.trim();
  return it;
}

async function resizeImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const sc = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

// ---------- eylemler ----------
const actions = {
  lang(el) { lang = el.dataset.lang; prefs.lang = lang; savePrefs(); document.documentElement.lang = lang; S.key ? render() : renderLock(); },
  go(el) { S.view = el.dataset.view; S.editing = null; render(); },
  lock,
  filter(el) { S.filter = el.dataset.type; S.view = 'collection'; render(); },
  async new() { if (!canAdd() && !(await unlockPro())) return; S.editing = { _new: true, id: C.uid(), type: S.filter !== 'all' ? S.filter : 'watch', photos: [], valueHistory: [] }; S.view = 'form'; render(); },
  open(el) { const it = S.data.items.find((i) => i.id === el.dataset.id); if (!it) return; S.editing = structuredClone(it); S.view = 'form'; render(); },
  async del() {
    if (!confirm(t('confirmDel'))) return;
    const prev = snap();
    S.data.items = S.data.items.filter((i) => i.id !== S.editing.id);
    await persist(prev); S.editing = null; S.view = 'collection'; render();
  },
  rmphoto(el) { const form = document.getElementById('itemForm'); S.editing = readItemForm(form); S.editing.photos.splice(Number(el.dataset.i), 1); render(); },
  print() { window.print(); },
  async pro() { await unlockPro(); },
  removeKey() { lic.deactivate(); render(); },
  async sample() { const prev = snap(); const smp = C.sampleItems(); S.data.items.push(...(lic.isPro() ? smp : smp.slice(0, Math.max(0, FREE_LIMIT - S.data.items.length)))); await persist(prev); S.view = 'dashboard'; render(); },
  exportBackup() { kvGet('vault').then((b) => download(`vault-${today()}.json`, JSON.stringify(b), 'application/json')); },
  exportCsv() { download(`collection-${today()}.csv`, '﻿' + C.toCSV(S.data.items), 'text/csv'); },
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el && app.contains(el)) { e.preventDefault(); actions[el.dataset.action]?.(el, e); }
});

app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'lockForm') return onLock(form);
  if (form.id === 'itemForm') { if (await saveForm(form)) { S.editing = null; S.view = 'collection'; } render(); }
  if (form.id === 'passForm') {
    const err = form.querySelector('#passErr');
    if (form.p1.value.length < 8) return (err.textContent = t('errShort'));
    if (form.p1.value !== form.p2.value) return (err.textContent = t('errMatch'));
    const v = await C.createVault(S.data, form.p1.value);
    Object.assign(S, { key: v.key, salt: v.salt, iter: C.KDF_ITER });
    await kvSet('vault', v.blob); S.flash = t('changed'); render();
  }
});

app.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.name === 'type' && el.form?.id === 'itemForm') { S.editing = readItemForm(el.form); render(); }
  if (el.id === 'currency') { const prev = snap(); S.data.settings.currency = el.value; await persist(prev); render(); }
  if (el.id === 'owner') { const prev = snap(); S.data.settings.owner = el.value.trim(); if (!(await persist(prev))) render(); }
  if (el.id === 'photoIn' && el.files.length) {
    S.editing = readItemForm(document.getElementById('itemForm'));
    S.editing.photos = S.editing.photos || [];
    for (const f of [...el.files].slice(0, 6 - S.editing.photos.length)) S.editing.photos.push(await resizeImage(f));
    render();
  }
  if (el.id === 'csvIn' && el.files[0]) {
    if (!lic.isPro() && !(await unlockPro())) { el.value = ''; return; }
    const items = C.importRows(C.parseCSV(await readFile(el.files[0])), document.getElementById('csvType').value);
    const prev = snap(); S.data.items.push(...items); if (await persist(prev)) S.flash = t('importDone', { n: items.length }); render();
  }
  if (el.id === 'backupIn' && el.files[0]) {
    try {
      const blob = JSON.parse(await readFile(el.files[0]));
      el.value = '';
      if (!confirm(t('restoreConfirm'))) return;
      const pass = await askPass(t('restoreAsk'));
      if (pass === null) return;
      const v = await C.openVault(blob, pass);
      const prev = snap();
      S.data = C.sanitizeData(v.data);
      if (await persist(prev)) S.flash = t('restoreDone');
    } catch (err) { S.flash = t(err.message === 'wrong-pass' ? 'errPass' : 'errFormat'); }
    render();
  }
});

app.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('list').innerHTML = listHTML(); }
});

// ---------- otomatik kilit ----------
let last = Date.now();
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => (last = Date.now()), { passive: true });
setInterval(async () => {
  if (!S.key || Date.now() - last <= 5 * 60 * 1000) return;
  const form = document.getElementById('itemForm');
  if (form) await saveForm(form); // kaydedilmemiş düzenleme kaybolmasın
  lock();
}, 15000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
