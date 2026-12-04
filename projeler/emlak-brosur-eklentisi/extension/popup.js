import { UI, uiLang, esc, safeUrl, safeColor, store } from './shared.js';
import { LICENSE, FREE_PER_MONTH } from './config.js';
import { createLicense, openUnlockDialog } from './license.js';
const lic = createLicense({ app: 'brochure', config: LICENSE });
lic.refresh().catch(() => {});
const month = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
async function usedThisMonth() { const u = (await store.get('local', 'usage')) || {}; return u.month === month() ? u.count || 0 : 0; }
const u = UI[uiLang()];
const root = document.getElementById('root');
document.getElementById('status').textContent = u.extracting;

async function readListing() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['extract.js'] });
  return res?.result;
}

const field = (k, v, type = 'text') => `<label>${u[k]}<input name="${k}" type="${type}" value="${esc(v)}"></label>`;

async function main() {
  let d;
  try { d = await readListing(); } catch { d = null; }
  if (!d || (!d.title && !d.images?.length)) { root.innerHTML = `<p class="status">${u.noData}</p>`; return; }
  const brand = Object.assign({ agent: '', agency: '', phone: '', email: '', web: '', accent: '#a07c3b', template: 'classic', lang: uiLang(), hidePrice: false }, (await store.get('sync', 'brand')) || {});
  const used = await usedThisMonth();
  const unlock = () => openUnlockDialog(lic, { title: u.proTitle, body: u.proBody, buy: u.buy, enter: u.enterKey, activate: u.activate, cancel: u.cancel, invalid: u.invalidKey, network: u.network });
  root.innerHTML = `
  ${lic.configured ? `<p class="plan">${lic.isPro() ? `✓ ${u.proActive}` : `${esc(u.left.replace('{n}', Math.max(0, FREE_PER_MONTH - used)))} · <button type="button" id="goPro" class="link">${u.pro}</button>`}</p>` : ''}
  <form id="f">
    ${field('title', d.title)}
    <div class="two">${field('price', d.price)}<label>${u.currency}<select name="currency">${[...new Set(['EUR', 'CHF', 'GBP', 'USD', 'TRY', 'AED', ...(/^[A-Z]{3}$/.test(d.currency || '') ? [d.currency] : [])])].map((c) => `<option ${c === (d.currency || 'EUR') ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" name="hidePrice" ${brand.hidePrice ? 'checked' : ''}> ${u.hidePrice}</label>
    ${field('address', d.address)}
    <div class="four">${field('area', d.area)}${field('rooms', d.rooms)}${field('bedrooms', d.bedrooms)}${field('bathrooms', d.bathrooms)}</div>
    <label>${u.description}<textarea name="description" rows="4">${esc(d.description)}</textarea></label>
    <p class="lbl">${u.images}</p>
    <div class="imgs">${d.images.map((src, i) => `<label class="img"><input type="checkbox" name="img" value="${esc(src)}" ${i < 8 ? 'checked' : ''}><img src="${esc(safeUrl(src))}" alt="" loading="lazy"></label>`).join('')}</div>
    <div class="two">
      <label>${u.template}<select name="template">${['classic', 'noir', 'minimal'].map((t) => `<option value="${t}" ${t === brand.template ? 'selected' : ''}>${u['t_' + t]}</option>`).join('')}</select></label>
      <label>${u.language}<select name="lang">${[['en', 'English'], ['tr', 'Türkçe'], ['de', 'Deutsch']].map(([k, v]) => `<option value="${k}" ${k === brand.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    </div>
    <details ${brand.agent ? '' : 'open'}><summary>${u.brand}</summary>
      <div class="two">${field('agent', brand.agent)}${field('agency', brand.agency)}${field('phone', brand.phone, 'tel')}${field('email', brand.email, 'email')}${field('web', brand.web)}<label>${u.accent}<input type="color" name="accent" value="${safeColor(brand.accent)}"></label></div>
    </details>
    <button class="primary" type="submit">${u.create}</button>
  </form>`;
  const form = root.querySelector('#f');
  root.querySelector('#goPro')?.addEventListener('click', async () => { if (await unlock()) location.reload(); });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'img' && form.querySelectorAll('[name=img]:checked').length > 8) e.target.checked = false;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pro = lic.isPro();
    if (!pro && (await usedThisMonth()) >= FREE_PER_MONTH && !(await unlock())) return;
    const fd = new FormData(form);
    const g = (k) => String(fd.get(k) || '').trim();
    const b = { agent: g('agent'), agency: g('agency'), phone: g('phone'), email: g('email'), web: g('web'), accent: safeColor(g('accent')), template: g('template'), lang: g('lang'), hidePrice: fd.get('hidePrice') === 'on' };
    await store.set('sync', 'brand', b);
    const data = { title: g('title'), price: g('price'), currency: g('currency'), address: g('address'), area: g('area'), rooms: g('rooms'), bedrooms: g('bedrooms'), bathrooms: g('bathrooms'), description: g('description'), images: fd.getAll('img').map(safeUrl).filter(Boolean).slice(0, 8), url: safeUrl(d.url), brand: b, credit: !lic.isPro() };
    await store.set('local', 'brochure', data);
    const count = async () => { if (!lic.isPro()) await store.set('local', 'usage', { month: month(), count: (await usedThisMonth()) + 1 }); };
    if (globalThis.chrome?.tabs) { await chrome.tabs.create({ url: chrome.runtime.getURL('brochure.html') }); await count(); }
    else { await count(); location.href = 'brochure.html'; }
  });
}
main();
