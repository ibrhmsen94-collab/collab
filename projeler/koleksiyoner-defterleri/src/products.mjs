import { page, cover, divider, table, fields, lines, esc } from './kit.mjs';

// ---------------- Saat koleksiyoncusu defteri ----------------
const W = {
  en: { product: "The Watch Collector's Logbook", kicker: 'Private Edition', title: 'The Watch<br>Collector’s Logbook', sub: 'Provenance · Service · Insurance', owner: 'Collection of',
    howT: 'How to use this logbook', how: ['Record every watch once on its own profile page, the day it arrives — serials and paperwork are hardest to find later.', 'Keep the overview pages up to date: they are what your insurer, appraiser or heirs will ask for first.', 'Log every service with date, workshop and cost. A documented service history supports resale value.', 'Photograph each watch (dial, caseback, serial, box and papers) and note where the photos are stored.', 'Store this logbook separately from the watches.'],
    tip: 'Tip: write serial numbers in pencil first and check them twice against the case and the papers.',
    ovT: 'Collection Overview', ov: [['#', 5], ['Brand & model', 25], ['Reference', 14], ['Serial no.', 14], ['Year', 7], ['Purchased', 11], ['Price', 12], ['Insured', 12]],
    prT: 'Watch Profile', prK: 'No.', pr: ['Brand', 'Model', 'Reference', 'Serial no.', 'Calibre', 'Case material', 'Diameter', 'Dial', 'Year', 'Bracelet / strap', 'Purchased from', 'Purchase date', 'Price paid', 'Insured value'],
    full: 'Full set', fullItems: ['Box', 'Outer box', 'Papers / warranty', 'Hang tag', 'Manuals', 'Receipt', 'Extra links', 'Service papers'],
    photo: 'Photo', shT: 'Service history', sh: [['Date', 18], ['Workshop', 30], ['Work done', 37], ['Cost', 15]], notes: 'Notes',
    slT: 'Service Log', sl: [['Date', 11], ['Watch', 22], ['Workshop', 18], ['Work done', 25], ['Cost', 11], ['Next due', 13]],
    inT: 'Insurance Schedule', inF: ['Insurer', 'Policy no.', 'Broker', 'Renewal date', 'Appraiser', 'Last appraisal'], in: [['Watch', 34], ['Serial no.', 20], ['Appraised value', 16], ['Insured value', 16], ['Date', 14]],
    wrT: 'Wrist Time', wrK: 'Mark the watch worn each day', months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], watch: 'Watch',
    wlT: 'Wish List', wl: [['Brand & model', 32], ['Reference', 16], ['Target price', 14], ['Where / dealer', 20], ['Priority', 9], ['✓', 9]],
    ntT: 'Notes', divProfiles: 'The Watches', divProfilesSub: 'One page for every piece in the collection', divRecords: 'Records', divRecordsSub: 'Service, insurance and wearing log' },
  de: { product: 'Das Uhrensammler-Logbuch', kicker: 'Private Edition', title: 'Das<br>Uhrensammler-Logbuch', sub: 'Provenienz · Service · Versicherung', owner: 'Sammlung von',
    howT: 'So nutzen Sie dieses Logbuch', how: ['Erfassen Sie jede Uhr am Tag des Eintreffens auf einer eigenen Seite — Seriennummern und Papiere sind später am schwersten zu finden.', 'Halten Sie die Übersichtsseiten aktuell: Danach fragen Versicherer, Gutachter und Erben zuerst.', 'Notieren Sie jeden Service mit Datum, Werkstatt und Kosten. Eine dokumentierte Servicehistorie stützt den Wiederverkaufswert.', 'Fotografieren Sie jede Uhr (Zifferblatt, Gehäuseboden, Seriennummer, Box und Papiere) und notieren Sie, wo die Fotos liegen.', 'Bewahren Sie dieses Logbuch getrennt von den Uhren auf.'],
    tip: 'Tipp: Seriennummern zuerst mit Bleistift eintragen und zweimal mit Gehäuse und Papieren abgleichen.',
    ovT: 'Sammlungsübersicht', ov: [['#', 5], ['Marke & Modell', 25], ['Referenz', 14], ['Seriennr.', 14], ['Jahr', 7], ['Gekauft', 11], ['Preis', 12], ['Versichert', 12]],
    prT: 'Uhrenprofil', prK: 'Nr.', pr: ['Marke', 'Modell', 'Referenz', 'Seriennr.', 'Kaliber', 'Gehäusematerial', 'Durchmesser', 'Zifferblatt', 'Jahr', 'Band', 'Gekauft bei', 'Kaufdatum', 'Kaufpreis', 'Versicherungswert'],
    full: 'Full Set', fullItems: ['Box', 'Umkarton', 'Papiere / Garantie', 'Hangtag', 'Anleitungen', 'Rechnung', 'Extraglieder', 'Servicebelege'],
    photo: 'Foto', shT: 'Servicehistorie', sh: [['Datum', 18], ['Werkstatt', 30], ['Arbeiten', 37], ['Kosten', 15]], notes: 'Notizen',
    slT: 'Servicebuch', sl: [['Datum', 11], ['Uhr', 22], ['Werkstatt', 18], ['Arbeiten', 25], ['Kosten', 11], ['Nächster', 13]],
    inT: 'Versicherungsliste', inF: ['Versicherer', 'Policennr.', 'Makler', 'Verlängerung', 'Gutachter', 'Letztes Gutachten'], in: [['Uhr', 34], ['Seriennr.', 20], ['Gutachtenwert', 16], ['Versicherungswert', 16], ['Datum', 14]],
    wrT: 'Tragezeit', wrK: 'Getragene Uhr pro Tag markieren', months: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], watch: 'Uhr',
    wlT: 'Wunschliste', wl: [['Marke & Modell', 32], ['Referenz', 16], ['Zielpreis', 14], ['Wo / Händler', 20], ['Priorität', 9], ['✓', 9]],
    ntT: 'Notizen', divProfiles: 'Die Uhren', divProfilesSub: 'Eine Seite für jedes Stück der Sammlung', divRecords: 'Aufzeichnungen', divRecordsSub: 'Service, Versicherung und Tragezeit' },
};
export function watch(lang, ctx) {
  const t = W[lang]; ctx.product = t.product;
  const out = [cover(ctx, { kicker: t.kicker, title: t.title, sub: t.sub, owner: t.owner })];
  out.push(page(ctx, t.howT, t.kicker, `<div class="prose">${t.how.map((p, i) => `<p><b>${i + 1}.</b> ${esc(p)}</p>`).join('')}</div><div class="note">${esc(t.tip)}</div>${lines()}`));
  for (let i = 0; i < 2; i++) out.push(page(ctx, t.ovT, `${i + 1} / 2`, table(t.ov, 22)));
  out.push(divider(ctx, t.divProfiles, t.divProfilesSub));
  for (let i = 1; i <= 12; i++) out.push(page(ctx, t.prT, `${t.prK} ${String(i).padStart(2, '0')}`, `
    <div class="two" style="grid-template-columns:1.6fr 1fr">${fields(t.pr.slice(0, 10), 2)}<div class="box">${esc(t.photo)}</div></div>
    ${fields(t.pr.slice(10), 2)}
    <div><p class="label">${esc(t.full)}</p><div class="checks">${t.fullItems.map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>
    <div><p class="label">${esc(t.shT)}</p><div style="height:42mm">${table(t.sh, 5)}</div></div>
    <p class="label" style="margin-bottom:0">${esc(t.notes)}</p>${lines()}`));
  out.push(divider(ctx, t.divRecords, t.divRecordsSub));
  for (let i = 0; i < 2; i++) out.push(page(ctx, t.slT, `${i + 1} / 2`, table(t.sl, 24)));
  out.push(page(ctx, t.inT, '', `${fields(t.inF, 2)}<div class="fill">${table(t.in, 16)}</div>`));
  out.push(page(ctx, t.wrT, t.wrK, `<table class="fill grid12"><colgroup><col style="width:22%">${t.months.map(() => '<col>').join('')}</colgroup><thead><tr><th>${esc(t.watch)}</th>${t.months.map((m) => `<th>${m}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: 14 }, () => `<tr><td></td>${t.months.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`));
  out.push(page(ctx, t.wlT, '', table(t.wl, 20)));
  for (let i = 0; i < 2; i++) out.push(page(ctx, t.ntT, '', '<div class="dots fill"></div>'));
  return out;
}

// ---------------- Şarap mahzeni günlüğü ----------------
const V = {
  en: { product: 'The Cellar Journal', kicker: 'Private Edition', title: 'The Cellar<br>Journal', sub: 'Inventory · Drinking windows · Tasting notes', owner: 'Cellar of',
    howT: 'How to use this journal', how: ['Log each purchase in the inventory with its rack position — a bottle you cannot find is a bottle you will not drink.', 'Copy the drinking window from the producer or a trusted critic into the planner, then shade the years in which each wine should be opened.', 'When a bottle leaves the cellar, enter it in the “Bottles out” log and reduce the inventory count.', 'Write a tasting note while the bottle is open; a few words on each dimension are enough.'],
    tip: 'Tip: review the planner every January and move wines that are entering their last year to the front of the cellar.',
    mapT: 'Cellar Map', mapK: 'Racks & positions', rack: 'Rack',
    invT: 'Inventory', inv: [['Wine', 24], ['Producer', 16], ['Vintage', 8], ['Region', 13], ['Qty', 6], ['Location', 10], ['Drink', 11], ['Price', 12]],
    plT: 'Drinking-Window Planner', plK: 'Shade the ideal years', wine: 'Wine & vintage',
    tnT: 'Tasting Notes', tn: ['Wine', 'Vintage', 'Date', 'Occasion', 'Appearance', 'Nose', 'Palate', 'Finish', 'Food', 'Score'],
    puT: 'Purchase Log', pu: [['Date', 11], ['Wine', 28], ['Vintage', 9], ['From', 20], ['Qty', 7], ['Price / btl', 12], ['Total', 13]],
    boT: 'Bottles Out', bo: [['Date', 11], ['Wine', 30], ['Vintage', 9], ['Opened / gifted / sold', 22], ['With / to', 18], ['Rating', 10]],
    ntT: 'Notes', divT: 'Tasting Notes', divS: 'Two notes per page' },
  de: { product: 'Das Weinkeller-Journal', kicker: 'Private Edition', title: 'Das Weinkeller-<br>Journal', sub: 'Bestand · Trinkfenster · Verkostungsnotizen', owner: 'Keller von',
    howT: 'So nutzen Sie dieses Journal', how: ['Erfassen Sie jeden Kauf mit Lagerplatz im Bestand — eine Flasche, die man nicht findet, wird nicht getrunken.', 'Übertragen Sie das Trinkfenster des Erzeugers oder eines vertrauenswürdigen Kritikers in den Planer und schattieren Sie die passenden Jahre.', 'Verlässt eine Flasche den Keller, tragen Sie sie unter „Entnahmen“ ein und reduzieren den Bestand.', 'Schreiben Sie die Verkostungsnotiz, solange die Flasche offen ist; wenige Worte je Kategorie genügen.'],
    tip: 'Tipp: Prüfen Sie den Planer jeden Januar und stellen Sie Weine im letzten Trinkjahr nach vorne.',
    mapT: 'Kellerplan', mapK: 'Regale & Plätze', rack: 'Regal',
    invT: 'Bestand', inv: [['Wein', 24], ['Erzeuger', 16], ['Jahrgang', 8], ['Region', 13], ['Anz.', 6], ['Platz', 10], ['Trinken', 11], ['Preis', 12]],
    plT: 'Trinkfenster-Planer', plK: 'Ideale Jahre schattieren', wine: 'Wein & Jahrgang',
    tnT: 'Verkostungsnotizen', tn: ['Wein', 'Jahrgang', 'Datum', 'Anlass', 'Optik', 'Nase', 'Gaumen', 'Abgang', 'Speisen', 'Wertung'],
    puT: 'Einkaufsbuch', pu: [['Datum', 11], ['Wein', 28], ['Jahrgang', 9], ['Bezugsquelle', 20], ['Anz.', 7], ['Preis / Fl.', 12], ['Summe', 13]],
    boT: 'Entnahmen', bo: [['Datum', 11], ['Wein', 30], ['Jahrgang', 9], ['Getrunken / verschenkt / verkauft', 22], ['Mit / an', 18], ['Wertung', 10]],
    ntT: 'Notizen', divT: 'Verkostungsnotizen', divS: 'Zwei Notizen pro Seite' },
};
export function wine(lang, ctx, year) {
  const t = V[lang]; ctx.product = t.product;
  const out = [cover(ctx, { kicker: t.kicker, title: t.title, sub: t.sub, owner: t.owner })];
  out.push(page(ctx, t.howT, t.kicker, `<div class="prose">${t.how.map((p, i) => `<p><b>${i + 1}.</b> ${esc(p)}</p>`).join('')}</div><div class="note">${esc(t.tip)}</div>${lines()}`));
  const rackGrid = (r) => `<div><p class="label">${esc(t.rack)} ${r}</p><table style="height:52mm"><tbody>${Array.from({ length: 6 }, (_, y) => `<tr>${Array.from({ length: 8 }, (_, x) => `<td style="border:.4pt solid var(--line);font-size:5.5pt;color:#b7b0a3;vertical-align:top">${String.fromCharCode(65 + y)}${x + 1}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  out.push(page(ctx, t.mapT, t.mapK, `<div class="two">${rackGrid(1)}${rackGrid(2)}</div><div class="two">${rackGrid(3)}${rackGrid(4)}</div><div class="dots fill"></div>`));
  for (let i = 0; i < 4; i++) out.push(page(ctx, t.invT, `${i + 1} / 4`, table(t.inv, 24)));
  const yrs = Array.from({ length: 12 }, (_, i) => year + i);
  out.push(page(ctx, t.plT, t.plK, `<table class="fill grid12"><colgroup><col style="width:28%">${yrs.map(() => '<col>').join('')}</colgroup><thead><tr><th>${esc(t.wine)}</th>${yrs.map((y) => `<th>${String(y).slice(2)}’</th>`).join('')}</tr></thead><tbody>${Array.from({ length: 24 }, () => `<tr><td></td>${yrs.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`));
  out.push(divider(ctx, t.divT, t.divS));
  const note = () => `<div style="flex:1;display:flex;flex-direction:column;gap:1mm;border:.6pt solid var(--line);border-radius:1.5mm;padding:3mm 4mm">${fields(t.tn.slice(0, 4), 2)}${t.tn.slice(4, 8).map((l) => `<div class="field" style="min-height:10mm"><label>${esc(l)}</label></div>`).join('')}${fields(t.tn.slice(8), 2)}<div style="display:flex;gap:2mm;margin-top:1mm;font-size:12pt;color:var(--acc)">☆ ☆ ☆ ☆ ☆</div></div>`;
  for (let i = 0; i < 10; i++) out.push(page(ctx, t.tnT, `${i * 2 + 1}–${i * 2 + 2}`, note() + note()));
  for (let i = 0; i < 2; i++) out.push(page(ctx, t.puT, `${i + 1} / 2`, table(t.pu, 24)));
  for (let i = 0; i < 2; i++) out.push(page(ctx, t.boT, `${i + 1} / 2`, table(t.bo, 24)));
  out.push(page(ctx, t.ntT, '', '<div class="dots fill"></div>'));
  return out;
}

// ---------------- Miras dosyası (varlıklı aile sürümü) ----------------
const L = {
  en: { product: 'The Legacy File — Private Wealth Edition', kicker: 'Strictly Confidential', title: 'The Legacy File', sub: 'Private Wealth Edition', owner: 'Prepared by',
    howT: 'Before you begin', how: ['This file tells the people you trust what exists, where it is and whom to call — so that nothing is lost and no one has to guess at the worst possible moment.', 'Write where things are, never the secrets themselves. Do not record passwords, PINs or full account numbers here; note where the password manager’s emergency kit or the sealed envelope is kept.', 'Review it once a year and after every major event: a sale, a move, a birth, a new adviser.', 'Tell at least two trusted people that this file exists and where it is kept.'],
    disc: 'This document is an organiser, not a will and not legal, tax or financial advice. Have your estate documents prepared and reviewed by qualified professionals in each relevant jurisdiction.',
    review: [['Reviewed on', 30], ['By', 40], ['Signature', 30]],
    s: {
      personal: ['Personal Details', ['Full name', 'Date of birth', 'Place of birth', 'Citizenship(s)', 'Residence(s)', 'Tax residency', 'Marital status / regime', 'Passport kept at', 'ID kept at', 'Health directive kept at']],
      family: ['Family & Dependants', [['Name', 28], ['Relationship', 18], ['Date of birth', 15], ['Phone', 19], ['Notes', 20]]],
      advisers: ['Key Advisers', [['Role', 18], ['Name', 22], ['Firm', 20], ['Phone', 18], ['E-mail', 22]], ['Lawyer', 'Notary', 'Tax adviser', 'Private banker', 'Wealth manager', 'Family office', 'Insurance broker', 'Executor', 'Physician', 'Security']],
      first: ['The First 72 Hours', 'What should happen first — whom to call, what to secure, who looks after children, pets and staff.'],
      property: ['Property', ['Address', 'Use (main / holiday / rental)', 'Owned by (person / entity)', 'Deed kept at', 'Mortgage / lender', 'Insurer & policy no.', 'Property manager', 'Caretaker / housekeeper', 'Alarm company', 'Keys & codes kept at', 'Utilities', 'Notes']],
      banks: ['Bank & Custody Accounts', [['Institution', 22], ['Country', 11], ['Type', 14], ['Last 4 digits', 12], ['Held by', 16], ['Contact', 25]]],
      privinv: ['Private Investments', [['Fund / company', 26], ['Vehicle / entity', 18], ['Commitment', 14], ['Documents at', 18], ['GP / contact', 24]]],
      entities: ['Companies, Trusts & Foundations', [['Name', 24], ['Type', 14], ['Jurisdiction', 14], ['Role', 14], ['Documents at', 16], ['Adviser', 18]]],
      insurance: ['Insurance Policies', [['Type', 16], ['Insurer', 18], ['Policy no.', 16], ['Covers', 24], ['Renewal', 12], ['Broker', 14]]],
      collections: ['Collections & Valuables', [['Category', 16], ['Inventory kept at', 22], ['Stored at', 18], ['Appraiser', 16], ['Insured with', 14], ['Wish', 14]]],
      vehicles: ['Vehicles, Boats & Aircraft', [['Description', 26], ['Registration', 14], ['Kept at', 16], ['Owned by', 14], ['Insurer', 14], ['Manager / crew', 16]]],
      digital: ['Digital Life', [['Service / account', 26], ['Used for', 20], ['Credentials kept at', 22], ['2FA device', 14], ['Wish (close / keep)', 18]], 'Password manager — emergency kit kept at:'],
      staff: ['Household & Staff', [['Name', 22], ['Role', 16], ['Phone', 16], ['Contract at', 16], ['Pay / notice', 14], ['Notes', 16]]],
      pets: ['Pets', [['Name', 18], ['Species', 14], ['Vet', 22], ['Insurance', 16], ['Carer if needed', 30]]],
      docs: ['Document Locator', [['Document', 30], ['Original kept at', 30], ['Copy kept at', 22], ['Date', 18]], ['Will / testament', 'Codicils', 'Marriage contract', 'Powers of attorney', 'Health directive', 'Deeds', 'Share certificates', 'Trust deeds', 'Insurance policies', 'Tax returns', 'Birth / marriage certificates', 'Safe deposit box']],
      wishes: ['Wishes & Letters', 'Personal wishes, ceremonies, gifts of sentimental items and where personal letters are kept.'],
    }, notes: 'Notes', part1: 'People', part1s: 'Who you are and whom to call', part2: 'Assets', part2s: 'What exists and where to find it', part3: 'Life & Wishes', part3s: 'Everything else that matters' },
  de: { product: 'Die Vermächtnis-Mappe — Private Wealth Edition', kicker: 'Streng vertraulich', title: 'Die Vermächtnis-<br>Mappe', sub: 'Private Wealth Edition', owner: 'Erstellt von',
    howT: 'Bevor Sie beginnen', how: ['Diese Mappe zeigt Ihren Vertrauten, was existiert, wo es ist und wen man anruft — damit nichts verloren geht und niemand im schwierigsten Moment raten muss.', 'Notieren Sie, wo etwas liegt, nie die Geheimnisse selbst. Keine Passwörter, PINs oder vollständigen Kontonummern; vermerken Sie, wo das Notfall-Kit des Passwortmanagers oder der versiegelte Umschlag liegt.', 'Prüfen Sie die Mappe jährlich und nach jedem wichtigen Ereignis: Verkauf, Umzug, Geburt, neuer Berater.', 'Informieren Sie mindestens zwei Vertrauenspersonen, dass es diese Mappe gibt und wo sie liegt.'],
    disc: 'Dieses Dokument ist ein Organizer, kein Testament und keine Rechts-, Steuer- oder Finanzberatung. Lassen Sie Nachlassdokumente von qualifizierten Fachleuten in jeder relevanten Rechtsordnung erstellen und prüfen.',
    review: [['Geprüft am', 30], ['Von', 40], ['Unterschrift', 30]],
    s: {
      personal: ['Persönliche Angaben', ['Vollständiger Name', 'Geburtsdatum', 'Geburtsort', 'Staatsangehörigkeit(en)', 'Wohnsitz(e)', 'Steuerlicher Wohnsitz', 'Familienstand / Güterstand', 'Reisepass liegt', 'Ausweis liegt', 'Patientenverfügung liegt']],
      family: ['Familie & Angehörige', [['Name', 28], ['Beziehung', 18], ['Geburtsdatum', 15], ['Telefon', 19], ['Notizen', 20]]],
      advisers: ['Wichtige Berater', [['Funktion', 18], ['Name', 22], ['Kanzlei / Firma', 20], ['Telefon', 18], ['E-Mail', 22]], ['Rechtsanwalt', 'Notar', 'Steuerberater', 'Privatbankier', 'Vermögensverwalter', 'Family Office', 'Versicherungsmakler', 'Testamentsvollstrecker', 'Hausarzt', 'Sicherheit']],
      first: ['Die ersten 72 Stunden', 'Was zuerst geschehen soll — wen anrufen, was sichern, wer sich um Kinder, Tiere und Personal kümmert.'],
      property: ['Immobilie', ['Adresse', 'Nutzung (Haupt / Ferien / vermietet)', 'Eigentümer (Person / Gesellschaft)', 'Grundbuchunterlagen liegen', 'Darlehen / Bank', 'Versicherer & Policennr.', 'Hausverwaltung', 'Hausmeister / Haushälterin', 'Alarmanlage / Firma', 'Schlüssel & Codes liegen', 'Versorger', 'Notizen']],
      banks: ['Bank- & Depotkonten', [['Institut', 22], ['Land', 11], ['Art', 14], ['Letzte 4 Ziffern', 12], ['Inhaber', 16], ['Kontakt', 25]]],
      privinv: ['Private Beteiligungen', [['Fonds / Unternehmen', 26], ['Vehikel / Gesellschaft', 18], ['Zeichnung', 14], ['Unterlagen liegen', 18], ['GP / Kontakt', 24]]],
      entities: ['Gesellschaften, Trusts & Stiftungen', [['Name', 24], ['Art', 14], ['Rechtsordnung', 14], ['Funktion', 14], ['Unterlagen liegen', 16], ['Berater', 18]]],
      insurance: ['Versicherungen', [['Art', 16], ['Versicherer', 18], ['Policennr.', 16], ['Deckt', 24], ['Verlängerung', 12], ['Makler', 14]]],
      collections: ['Sammlungen & Wertsachen', [['Kategorie', 16], ['Inventar liegt', 22], ['Aufbewahrt', 18], ['Gutachter', 16], ['Versichert bei', 14], ['Wunsch', 14]]],
      vehicles: ['Fahrzeuge, Boote & Flugzeuge', [['Beschreibung', 26], ['Kennzeichen', 14], ['Standort', 16], ['Eigentümer', 14], ['Versicherer', 14], ['Verwalter / Crew', 16]]],
      digital: ['Digitales Leben', [['Dienst / Konto', 26], ['Wofür', 20], ['Zugangsdaten liegen', 22], ['2FA-Gerät', 14], ['Wunsch (löschen / behalten)', 18]], 'Passwortmanager — Notfall-Kit liegt:'],
      staff: ['Haushalt & Personal', [['Name', 22], ['Funktion', 16], ['Telefon', 16], ['Vertrag liegt', 16], ['Lohn / Kündigung', 14], ['Notizen', 16]]],
      pets: ['Haustiere', [['Name', 18], ['Art', 14], ['Tierarzt', 22], ['Versicherung', 16], ['Betreuung im Notfall', 30]]],
      docs: ['Dokumenten-Fundorte', [['Dokument', 30], ['Original liegt', 30], ['Kopie liegt', 22], ['Datum', 18]], ['Testament', 'Nachträge', 'Ehevertrag', 'Vollmachten', 'Patientenverfügung', 'Grundbuchauszüge', 'Aktienurkunden', 'Trust-Urkunden', 'Versicherungspolicen', 'Steuererklärungen', 'Geburts- / Heiratsurkunden', 'Schließfach']],
      wishes: ['Wünsche & Briefe', 'Persönliche Wünsche, Zeremonien, Erinnerungsstücke und wo persönliche Briefe liegen.'],
    }, notes: 'Notizen', part1: 'Menschen', part1s: 'Wer Sie sind und wen man anruft', part2: 'Vermögen', part2s: 'Was existiert und wo es zu finden ist', part3: 'Leben & Wünsche', part3s: 'Alles andere, was zählt' },
};
export function legacy(lang, ctx) {
  const t = L[lang], s = t.s; ctx.product = t.product;
  const tbl = (k, rows, kick = '') => page(ctx, s[k][0], kick, table(s[k][1], rows));
  const prefilled = (cols, labels, extra) => `<table class="fill"><colgroup>${cols.map(([, w]) => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr>${cols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${labels.map((l) => `<tr><td style="font-size:7.5pt;color:var(--muted)">${esc(l)}</td>${cols.slice(1).map(() => '<td></td>').join('')}</tr>`).join('')}${Array.from({ length: extra }, () => `<tr>${cols.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`;
  const out = [cover(ctx, { kicker: t.kicker, title: t.title, sub: t.sub, owner: t.owner })];
  out.push(page(ctx, t.howT, t.kicker, `<div class="prose">${t.how.map((p, i) => `<p><b>${i + 1}.</b> ${esc(p)}</p>`).join('')}</div><div class="note">${esc(t.disc)}</div><div class="fill">${table(t.review, 10)}</div>`));
  out.push(divider(ctx, t.part1, t.part1s));
  out.push(page(ctx, s.personal[0], '', `${fields(s.personal[1], 1)}<p class="label">${esc(t.notes)}</p>${lines()}`));
  out.push(tbl('family', 18));
  out.push(page(ctx, s.advisers[0], '', prefilled(s.advisers[1], s.advisers[2], 6)));
  out.push(page(ctx, s.first[0], t.kicker, `<p class="prose" style="color:var(--muted)">${esc(s.first[1])}</p>${lines()}`));
  out.push(divider(ctx, t.part2, t.part2s));
  for (let i = 1; i <= 3; i++) out.push(page(ctx, s.property[0], `${i} / 3`, `${fields(s.property[1], 1)}`));
  for (let i = 0; i < 2; i++) out.push(tbl('banks', 22, `${i + 1} / 2`));
  out.push(tbl('privinv', 20)); out.push(tbl('entities', 16)); out.push(tbl('insurance', 20)); out.push(tbl('collections', 16)); out.push(tbl('vehicles', 14));
  out.push(divider(ctx, t.part3, t.part3s));
  out.push(page(ctx, s.digital[0], '', `<div class="field"><label>${esc(s.digital[2])}</label></div><div class="fill">${table(s.digital[1], 20)}</div>`));
  out.push(tbl('staff', 16)); out.push(tbl('pets', 10));
  out.push(page(ctx, s.docs[0], '', prefilled(s.docs[1], s.docs[2], 6)));
  out.push(page(ctx, s.wishes[0], '', `<p class="prose" style="color:var(--muted)">${esc(s.wishes[1])}</p>${lines()}`));
  out.push(page(ctx, t.notes, '', '<div class="dots fill"></div>'));
  return out;
}
