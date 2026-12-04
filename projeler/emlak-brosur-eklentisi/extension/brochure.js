import { L, esc, safeUrl, safeColor, parsePrice, store } from './shared.js';

const d = await store.get('local', 'brochure');
const doc = document.getElementById('doc');
if (!d) { doc.textContent = 'No data.'; }
else {
  const b = d.brand || {}, l = L[b.lang] || L.en;
  const locale = { en: 'en-GB', tr: 'tr-TR', de: 'de-DE' }[b.lang] || 'en-GB';
  document.documentElement.lang = b.lang || 'en';
  document.body.className = 't-' + (['classic', 'noir', 'minimal'].includes(b.template) ? b.template : 'classic');
  document.documentElement.style.setProperty('--acc', safeColor(b.accent));
  document.title = d.title || 'Brochure';
  const p = parsePrice(d.price);
  let priceStr = l.onRequest;
  if (!b.hidePrice && p) { try { priceStr = new Intl.NumberFormat(locale, { style: 'currency', currency: d.currency || 'EUR', maximumFractionDigits: 0 }).format(p); } catch { priceStr = p.toLocaleString(locale) + ' ' + esc(d.currency); } }
  const facts = [['area', d.area && `${esc(d.area)} m²`], ['rooms', esc(d.rooms)], ['bedrooms', esc(d.bedrooms)], ['bathrooms', esc(d.bathrooms)]].filter(([, v]) => v);
  const imgs = (d.images || []).map(safeUrl).filter(Boolean);
  const [cover, ...rest] = imgs;
  const web = safeUrl(/^https?:/i.test(b.web || '') ? b.web : b.web ? 'https://' + b.web : '');
  const contact = `<div class="contact"><p class="k">${l.contact}</p><p class="name">${esc(b.agent)}</p><p>${esc(b.agency)}</p><p>${esc(b.phone)}</p><p>${esc(b.email)}</p>${web ? `<p>${esc(web.replace(/^https?:\/\/|\/$/g, ''))}</p>` : ''}</div>`;
  doc.innerHTML = `
  <section class="page p1">
    <div class="cover">${cover ? `<img src="${esc(cover)}" alt="">` : ''}</div>
    <div class="head">
      <p class="addr">${esc(d.address)}</p>
      <h1>${esc(d.title)}</h1>
      <p class="price">${priceStr}</p>
      ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div><b>${v}</b><span>${l[k]}</span></div>`).join('')}</div>` : ''}
    </div>
    <footer>${esc(b.agency || b.agent)}</footer>
  </section>
  <section class="page p2">
    <div class="gallery g${Math.min(rest.length, 6)}">${rest.slice(0, 6).map((s) => `<img src="${esc(s)}" alt="">`).join('')}</div>
    <div class="body">
      <div class="desc"><p class="k">${l.features}</p><p>${esc(d.description)}</p></div>
      ${contact}
    </div>
    <footer>${esc(b.agency || b.agent)}${b.phone ? ' · ' + esc(b.phone) : ''}${d.credit ? `<span class="credit">${l.credit}</span>` : ''}</footer>
  </section>`;
}
document.getElementById('print').addEventListener('click', () => print());
