import * as C from './core.js';
import { LICENSE } from './config.js';
import { createLicense, openUnlockDialog } from './license.js';
const lic = createLicense({ app: 'days', config: LICENSE });
lic.refresh().catch(() => {});

const STR = {
  en: { pro: 'Pro', proTitle: 'Unlock Days Pro', proBody: 'Stay planner, 183-day tax-residency tracking and import.', buy: 'Buy a licence', enterKey: 'Licence key', activate: 'Activate', invalidKey: 'This licence key is not valid.', network: 'No connection — try again.', proActive: 'Pro active', removeKey: 'Remove licence', cancelBtn: 'Cancel', title: 'Days', sub: 'Schengen 90/180 and tax-residency day counter', schengen: 'Schengen 90/180', used: 'days used', left: 'days left', over: 'Over the limit by {n} days', freeOn: 'Next day you may enter: {d}', ok: 'Within the limit', year: 'Days per country', none: 'No days recorded this year.', near: '{c}: {n} days — {l} left before 183', overC: '{c}: {n} days — 183-day threshold passed', here: "I'm here today", checkin: 'Check in', planner: 'Stay planner', entry: 'If I enter on', canStay: 'I can stay until {d} ({n} days)', cannot: 'Entry on this day would exceed 90/180.', trips: 'Trips', add: 'Add trip', country: 'Country', from: 'From', to: 'To (empty = ongoing)', save: 'Save', cancel: 'Cancel', edit: 'Edit', del: 'Delete', confirmDel: 'Delete this trip?', ongoing: 'ongoing', days: 'days', data: 'Data', exp: 'Export', imp: 'Import', imported: '{n} trips imported.', disclaimer: 'Arrival and departure days count as full days. Information only — not legal or tax advice. EU/EEA/Swiss citizens and residence-permit holders are not limited by 90/180; tax residency depends on more than days (home, centre of vital interests, treaties).', warnAt: 'Warn from', badFile: 'Invalid file.', badDates: 'End date is before start date.', sample: 'Load example' },
  tr: { pro: 'Pro', proTitle: 'Gün Pro', proBody: 'Kalış planlayıcı, 183 gün vergi ikametgahı takibi ve içe aktarma.', buy: 'Lisans satın al', enterKey: 'Lisans anahtarı', activate: 'Etkinleştir', invalidKey: 'Bu lisans anahtarı geçerli değil.', network: 'Bağlantı yok — tekrar dene.', proActive: 'Pro etkin', removeKey: 'Lisansı kaldır', cancelBtn: 'Vazgeç', title: 'Gün', sub: 'Schengen 90/180 ve vergi ikametgahı gün sayacı', schengen: 'Schengen 90/180', used: 'gün kullanıldı', left: 'gün kaldı', over: 'Sınır {n} gün aşıldı', freeOn: 'Girebileceğin ilk gün: {d}', ok: 'Sınır içinde', year: 'Ülkelere göre günler', none: 'Bu yıl kayıtlı gün yok.', near: '{c}: {n} gün — 183 için {l} gün kaldı', overC: '{c}: {n} gün — 183 gün eşiği aşıldı', here: 'Bugün buradayım', checkin: 'Giriş yap', planner: 'Kalış planlayıcı', entry: 'Şu gün girersem', canStay: '{d} tarihine kadar kalabilirim ({n} gün)', cannot: 'Bu gün giriş 90/180 sınırını aşar.', trips: 'Seyahatler', add: 'Seyahat ekle', country: 'Ülke', from: 'Başlangıç', to: 'Bitiş (boş = devam ediyor)', save: 'Kaydet', cancel: 'Vazgeç', edit: 'Düzenle', del: 'Sil', confirmDel: 'Bu seyahat silinsin mi?', ongoing: 'devam ediyor', days: 'gün', data: 'Veri', exp: 'Dışa aktar', imp: 'İçe aktar', imported: '{n} seyahat içe aktarıldı.', disclaimer: 'Giriş ve çıkış günleri tam gün sayılır. Yalnızca bilgi amaçlıdır — hukuki veya vergi danışmanlığı değildir. AB/AEA/İsviçre vatandaşları ve oturum izni sahipleri 90/180 ile sınırlı değildir; vergi ikametgahı yalnızca gün sayısına bağlı değildir (konut, yaşam merkezi, anlaşmalar).', warnAt: 'Uyarı eşiği', badFile: 'Geçersiz dosya.', badDates: 'Bitiş tarihi başlangıçtan önce.', sample: 'Örnek yükle' },
  de: { pro: 'Pro', proTitle: 'Tage Pro freischalten', proBody: 'Aufenthaltsplaner, 183-Tage-Steuerwohnsitz-Tracking und Import.', buy: 'Lizenz kaufen', enterKey: 'Lizenzschlüssel', activate: 'Aktivieren', invalidKey: 'Dieser Lizenzschlüssel ist ungültig.', network: 'Keine Verbindung — bitte erneut versuchen.', proActive: 'Pro aktiv', removeKey: 'Lizenz entfernen', cancelBtn: 'Abbrechen', title: 'Tage', sub: 'Schengen-90/180- und Steuerwohnsitz-Tagezähler', schengen: 'Schengen 90/180', used: 'Tage genutzt', left: 'Tage übrig', over: 'Limit um {n} Tage überschritten', freeOn: 'Nächster möglicher Einreisetag: {d}', ok: 'Innerhalb des Limits', year: 'Tage pro Land', none: 'Dieses Jahr keine Tage erfasst.', near: '{c}: {n} Tage — noch {l} bis 183', overC: '{c}: {n} Tage — 183-Tage-Schwelle überschritten', here: 'Ich bin heute hier', checkin: 'Einchecken', planner: 'Aufenthaltsplaner', entry: 'Wenn ich einreise am', canStay: 'Ich kann bis {d} bleiben ({n} Tage)', cannot: 'Einreise an diesem Tag überschreitet 90/180.', trips: 'Reisen', add: 'Reise hinzufügen', country: 'Land', from: 'Von', to: 'Bis (leer = laufend)', save: 'Speichern', cancel: 'Abbrechen', edit: 'Bearbeiten', del: 'Löschen', confirmDel: 'Diese Reise löschen?', ongoing: 'laufend', days: 'Tage', data: 'Daten', exp: 'Exportieren', imp: 'Importieren', imported: '{n} Reisen importiert.', disclaimer: 'An- und Abreisetage zählen als volle Tage. Nur zur Information — keine Rechts- oder Steuerberatung. EU/EWR/Schweizer Bürger und Inhaber eines Aufenthaltstitels unterliegen nicht der 90/180-Regel; der Steuerwohnsitz hängt nicht nur von Tagen ab (Wohnung, Lebensmittelpunkt, DBA).', warnAt: 'Warnen ab', badFile: 'Ungültige Datei.', badDates: 'Enddatum liegt vor dem Startdatum.', sample: 'Beispiel laden' },
};
const LANGS = { en: 'English', tr: 'Türkçe', de: 'Deutsch' };
const KEY = 'gs-data';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const D = Object.assign({ trips: [], warnAt: 150, lang: null, home: 'DE' }, load());
let lang = D.lang || (navigator.language || 'en').slice(0, 2); if (!STR[lang]) lang = 'en';
const S = { year: Number(C.todayISO().slice(0, 4)), editing: null, entry: C.todayISO(), flash: '' };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const t = (k, v) => { let s = STR[lang][k] ?? STR.en[k]; if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, b); return s; };
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loc = () => ({ en: 'en-GB', tr: 'tr-TR', de: 'de-DE' }[lang]);
let names = new Intl.DisplayNames([loc()], { type: 'region' });
const flag = (c) => (/^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : '🏳️');
const cname = (c) => { try { return names.of(c) || c; } catch { return c; } };
const fdate = (s) => (C.valid(s) ? C.toDate(s).toLocaleDateString(loc(), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const sortedCountries = () => [...C.COUNTRIES].sort((a, b) => cname(a).localeCompare(cname(b), loc()));
const options = (sel) => sortedCountries().map((c) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${flag(c)} ${h(cname(c))}</option>`).join('');
const span = (a, b) => Math.round((C.toDate(b) - C.toDate(a)) / 86400000) + 1;
const app = document.getElementById('app');
const unlockPro = () => openUnlockDialog(lic, { title: t('proTitle'), body: t('proBody'), buy: t('buy'), enter: t('enterKey'), activate: t('activate'), cancel: t('cancelBtn'), invalid: t('invalidKey'), network: t('network') }).then((ok) => { if (ok) render(); return ok; });
const proCard = () => `<div class="procard"><p class="muted">${t('proBody')}</p><button class="primary" data-a="pro">${t('activate')} ${t('pro')}</button></div>`;

function render() {
  const today = C.todayISO();
  const trips = D.trips.filter((x) => C.valid(x.from));
  const sc = C.schengenStatus(trips, today);
  const by = C.daysByCountry(trips, S.year, today);
  const alerts = C.residencyAlerts(by, D.warnAt);
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const pct = Math.min(1, sc.used / 90), R = 52, circ = 2 * Math.PI * R;
  const until = C.maxStayUntil(trips, S.entry, today);
  const years = [...new Set([S.year, Number(today.slice(0, 4)), ...trips.map((x) => Number(x.from.slice(0, 4)))])].sort((a, b) => b - a);
  app.innerHTML = `
  <header class="top"><div><h1>${t('title')}${lic.configured && lic.isPro() ? ` <em class="pro">${t('pro')}</em>` : ''}</h1><p class="muted">${t('sub')}</p></div>
    <div class="langs">${Object.entries(LANGS).map(([k, v]) => `<button data-a="lang" data-l="${k}" class="${k === lang ? 'on' : ''}">${v}</button>`).join('')}</div></header>
  ${S.flash ? `<p class="flash" role="status">${h(S.flash)}</p>` : ''}
  <main>
    <section class="card schengen ${sc.overstay ? 'bad' : sc.remaining <= 10 ? 'warn' : ''}">
      <h2>${t('schengen')}</h2>
      <div class="ringrow">
        <svg viewBox="0 0 120 120" class="ring" role="img" aria-label="${sc.used}/90"><circle cx="60" cy="60" r="${R}" class="track"/><circle cx="60" cy="60" r="${R}" class="val" stroke-dasharray="${circ * pct} ${circ}" transform="rotate(-90 60 60)"/><text x="60" y="58" text-anchor="middle" class="n">${sc.used}</text><text x="60" y="78" text-anchor="middle" class="d">/ 90</text></svg>
        <div><p class="big">${sc.remaining} <span>${t('left')}</span></p>
          <p>${sc.overstay ? `<b class="neg">${t('over', { n: sc.used - 90 })}</b><br>${t('freeOn', { d: fdate(C.nextFreeDay(trips, today)) })}` : t('ok')}</p></div>
      </div>
    </section>

    <section class="card">
      <h2>${t('here')}</h2>
      <form id="checkin" class="row"><select name="country" aria-label="${t('country')}">${options(D.home)}</select><button class="primary">${t('checkin')}</button></form>
      <h2>${t('planner')}</h2>
      ${lic.isPro() ? `<label class="row">${t('entry')} <input type="date" id="entry" value="${S.entry}"></label>
      <p>${until ? t('canStay', { d: `<b>${fdate(until)}</b>`, n: span(S.entry, until) }) : `<b class="neg">${t('cannot')}</b>`}</p>` : proCard()}
    </section>

    <section class="card wide">
      <div class="row between"><h2>${t('year')}</h2><select id="year">${years.map((y) => `<option ${y === S.year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
      ${!lic.isPro() ? proCard() : ''}${!lic.isPro() ? '' : alerts.map((a) => `<p class="alert ${a.level}">${a.level === 'over' ? t('overC', { c: h(cname(a.country)), n: a.days }) : t('near', { c: h(cname(a.country)), n: a.days, l: a.left })}</p>`).join('')}
      ${!lic.isPro() ? '' : rows.length ? `<div class="bars">${rows.map(([c, n]) => `<div class="bar"><span class="lbl">${flag(c)} ${h(cname(c))}</span><span class="track"><i style="--w:${Math.min(100, (n / 366) * 100)}%" class="${n >= 183 ? 'over' : n >= D.warnAt ? 'near' : ''}"></i><b class="mark" title="183"></b></span><span class="n">${n}</span></div>`).join('')}</div>` : `<p class="muted">${t('none')}</p>`}
      ${!lic.isPro() ? '' : `<label class="row small">${t('warnAt')} <input type="number" id="warnAt" min="30" max="183" value="${D.warnAt}"> ${t('days')}</label>`}
    </section>

    <section class="card wide">
      <div class="row between"><h2>${t('trips')}</h2><span><button data-a="sample">${t('sample')}</button> <button class="primary" data-a="new">+ ${t('add')}</button></span></div>
      ${S.editing ? `<form id="trip" class="tripform">
        <label>${t('country')}<select name="country">${options(S.editing.country)}</select></label>
        <label>${t('from')}<input type="date" name="from" required value="${h(S.editing.from)}"></label>
        <label>${t('to')}<input type="date" name="to" value="${h(S.editing.to)}"></label>
        <p class="neg" id="tripErr" role="alert"></p>
        <div class="row">${S.editing._new ? '' : `<button type="button" class="danger" data-a="del">${t('del')}</button>`}<span class="grow"></span><button type="button" data-a="cancel">${t('cancel')}</button><button class="primary">${t('save')}</button></div>
      </form>` : ''}
      <ul class="trips">${[...trips].sort((a, b) => (a.from < b.from ? 1 : -1)).map((x) => {
        const end = C.tripEnd(x, today);
        return `<li><button data-a="edit" data-id="${h(x.id)}"><span>${flag(x.country)} <b>${h(cname(x.country))}</b>${C.SCHENGEN.has(x.country) ? ' <em>S</em>' : ''}</span><span class="muted">${fdate(x.from)} – ${x.to ? fdate(x.to) : t('ongoing')}</span><span class="n">${end >= x.from ? span(x.from, end) : 0} ${t('days')}</span></button></li>`;
      }).join('')}</ul>
    </section>

    <section class="card wide">
      <h2>${t('data')}</h2>
      <div class="row"><button data-a="export">${t('exp')}</button>${lic.isPro() ? `<label class="btn">${t('imp')}<input type="file" id="imp" accept=".json,application/json" hidden></label>` : ''}</div>${lic.isPro() ? '' : proCard()}
      ${lic.configured && lic.isPro() ? `<p class="small">✓ ${t('proActive')} <span class="muted">${h(lic.maskedKey())}</span> <button data-a="removeKey">${t('removeKey')}</button></p>` : ''}
      <p class="muted small">${t('disclaimer')}</p>
    </section>
  </main>`;
  S.flash = '';
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a;
  if (a === 'lang') { lang = el.dataset.l; D.lang = lang; names = new Intl.DisplayNames([loc()], { type: 'region' }); document.documentElement.lang = lang; save(); }
  if (a === 'new') S.editing = { _new: true, id: uid(), country: D.home, from: C.todayISO(), to: '' };
  if (a === 'edit') S.editing = { ...D.trips.find((x) => x.id === el.dataset.id) };
  if (a === 'cancel') S.editing = null;
  if (a === 'pro') { unlockPro(); return; }
  if (a === 'removeKey') lic.deactivate();
  if (a === 'del' && confirm(t('confirmDel'))) { D.trips = D.trips.filter((x) => x.id !== S.editing.id); S.editing = null; save(); }
  if (a === 'export') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'gun-sayaci', v: 1, trips: D.trips }, null, 1)], { type: 'application/json' }));
    link.download = `days-${C.todayISO()}.json`; document.body.appendChild(link); link.click(); link.remove();
    return;
  }
  if (a === 'sample') {
    const y = C.todayISO().slice(0, 4), T = C.todayISO();
    D.trips.push({ id: uid(), country: 'DE', from: `${y}-01-02`, to: `${y}-05-20` }, { id: uid(), country: 'AE', from: `${y}-05-21`, to: `${y}-06-15` }, { id: uid(), country: 'IT', from: `${y}-07-01`, to: `${y}-08-10` }, { id: uid(), country: 'GB', from: `${y}-09-01`, to: `${y}-09-12` }, { id: uid(), country: 'ES', from: C.addDays(T, -20), to: '' });
    save();
  }
  render();
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'checkin') { D.home = f.country.value; D.trips = C.checkIn(D.trips, f.country.value, C.todayISO(), uid); save(); }
  if (f.id === 'trip') {
    const tr = { id: S.editing.id, country: f.country.value, from: f.from.value, to: f.to.value };
    if (tr.to && tr.to < tr.from) { f.querySelector('#tripErr').textContent = t('badDates'); return; }
    D.trips = S.editing._new ? [...D.trips, tr] : D.trips.map((x) => (x.id === tr.id ? tr : x));
    S.editing = null; save();
  }
  render();
});

app.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'year') S.year = Number(el.value);
  else if (el.id === 'entry' && C.valid(el.value)) S.entry = el.value;
  else if (el.id === 'warnAt') { const n = Number(el.value); if (n >= 30 && n <= 183) { D.warnAt = n; save(); } }
  else if (el.id === 'imp' && el.files[0]) {
    try {
      const j = JSON.parse(await el.files[0].text());
      const list = (Array.isArray(j.trips) ? j.trips : []).filter((x) => x && C.valid(x.from) && /^[A-Z]{2}$/.test(x.country) && (!x.to || (C.valid(x.to) && x.to >= x.from)))
        .map((x) => ({ id: uid(), country: x.country, from: x.from, to: x.to || '' }));
      D.trips.push(...list); save(); S.flash = t('imported', { n: list.length });
    } catch { S.flash = t('badFile'); }
  } else return;
  render();
});

document.documentElement.lang = lang;
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
