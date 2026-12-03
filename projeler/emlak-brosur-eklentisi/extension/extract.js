// İlan sayfasından veri çıkarır. chrome.scripting.executeScript ile enjekte edilir;
// dosyanın son ifadesi sonuç olarak döner.
(() => {
  function extractListing(doc, baseUrl) {
    const base = baseUrl || doc.location?.href || '';
    const abs = (u) => { try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
    const meta = (p) => doc.querySelector(`meta[property="${p}"],meta[name="${p}"]`)?.getAttribute('content')?.trim() || '';
    const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

    // JSON-LD
    const nodes = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) return o.forEach(walk);
      nodes.push(o);
      if (o['@graph']) walk(o['@graph']);
      for (const k of ['mainEntity', 'itemOffered', 'about', 'containsPlace']) if (o[k]) walk(o[k]);
    };
    doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => { try { walk(JSON.parse(s.textContent)); } catch {} });
    const pick = (f) => { for (const n of nodes) { const v = f(n); if (v !== undefined && v !== null && v !== '') return v; } return ''; };
    const qv = (v) => (v && typeof v === 'object' ? v.value ?? v['@value'] ?? '' : v);
    const addr = pick((n) => n.address);
    const addrStr = typeof addr === 'string' ? addr : addr ? [addr.streetAddress, [addr.postalCode, addr.addressLocality].filter(Boolean).join(' '), addr.addressRegion, addr.addressCountry?.name || addr.addressCountry].filter((x) => typeof x === 'string' && x).join(', ') : '';
    const offer = pick((n) => (n.offers ? (Array.isArray(n.offers) ? n.offers[0] : n.offers) : n['@type'] === 'Offer' ? n : null));

    const text = clean(doc.body?.innerText || doc.body?.textContent || '');
    const re = (r) => (text.match(r) || [])[1] || '';
    const num = (s) => clean(s).replace(/[^\d.,]/g, '');

    // Fiyat
    let price = '', currency = '';
    if (offer && offer.price) { price = String(offer.price); currency = offer.priceCurrency || ''; }
    if (!price) { price = meta('product:price:amount') || meta('og:price:amount'); currency = meta('product:price:currency') || meta('og:price:currency'); }
    if (!price) {
      const el = [...doc.querySelectorAll('[class*="price" i],[id*="price" i],[class*="preis" i],[class*="fiyat" i],[data-testid*="price" i]')].find((e) => /\d/.test(e.textContent));
      const src = el ? clean(el.textContent) : text;
      const m = src.match(/(€|EUR|CHF|£|\$|₺|TL)\s?(\d{1,3}(?:[.,'  ]\d{3})+|\d{4,})|(\d{1,3}(?:[.,'  ]\d{3})+|\d{4,})(?:,-)?\s?(€|EUR|CHF|£|\$|₺|TL)/);
      if (m) { price = (m[2] || m[3]).replace(/[\s\u00a0']/g, '.'); currency = m[1] || m[4]; }
      // "€ 1,2 Mio." / "2.5 Millionen" / "1,5 milyon"
      const mm = src.match(/(€|EUR|CHF|£|\$|₺|TL)?\s?(\d+(?:[.,]\d+)?)\s?(Mio\.?|Millionen|Million|milyon|million|M)(?![a-z])\s?(€|EUR|CHF|£|\$|₺|TL)?/i);
      if (mm && (mm[1] || mm[4] || !price)) { price = String(Math.round(Number(mm[2].replace(',', '.')) * 1e6)); currency = mm[1] || mm[4] || currency; }
    }
    const curMap = { '€': 'EUR', '$': 'USD', '£': 'GBP', '₺': 'TRY', TL: 'TRY' };
    currency = curMap[currency] || currency || '';

    const area = clean(qv(pick((n) => n.floorSize)) || re(/(\d[\d.,]*)\s?(?:m²|m2|qm|sqm)(?![a-z])/i));
    const rooms = clean(qv(pick((n) => n.numberOfRooms)) || re(/(\d+(?:[.,]5)?)\s?(?:Zimmer|rooms?\b|oda\b)/i));
    const bedrooms = clean(qv(pick((n) => n.numberOfBedrooms)) || re(/(\d+)\s?(?:bedrooms?|beds?\b|Schlafzimmer|yatak odası)/i));
    const bathrooms = clean(qv(pick((n) => n.numberOfBathroomsTotal ?? n.numberOfFullBathrooms)) || re(/(\d+)\s?(?:bathrooms?|baths?\b|Badezimmer|Bäder|banyo)/i));

    // Görseller
    const imgs = [];
    const add = (u) => { if (!u || typeof u !== "string") return; const a = abs(u); if (!a || imgs.includes(a)) return; const path = new URL(a).pathname; if (!/\.svg$|(^|[\/_.-])(logo|icons?|sprite|avatar|placeholder)([\/_.-]|$)/i.test(path)) imgs.push(a); };
    const ldImg = pick((n) => n.image || n.photo);
    (Array.isArray(ldImg) ? ldImg : [ldImg]).forEach((i) => add(typeof i === 'object' && i ? i.url || i.contentUrl : i));
    doc.querySelectorAll('meta[property="og:image"],meta[property="og:image:url"]').forEach((m) => add(m.content));
    doc.querySelectorAll('img').forEach((img) => {
      const w = img.naturalWidth || Number(img.getAttribute('width')) || 0;
      const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy') || '';
      const set = img.getAttribute('srcset') || img.getAttribute('data-srcset');
      const best = set ? set.split(',').map((s) => s.trim().split(/\s+/)).sort((a, b) => parseInt(b[1] || 0) - parseInt(a[1] || 0))[0]?.[0] : '';
      if (w >= 400 || (!w && (best || src))) add(best || src);
    });

    const title = clean(pick((n) => (/(Residence|House|Apartment|SingleFamilyResidence|Accommodation|RealEstateListing|Product|Place)/.test([].concat(n['@type']).join(' ')) ? n.name : '')) || meta('og:title') || doc.querySelector('h1')?.textContent || doc.title);
    const description = clean(pick((n) => n.description) || meta('og:description') || meta('description')).slice(0, 1500);
    return { title, price: num(price), currency, address: clean(addrStr), area: num(area), rooms: num(rooms), bedrooms: num(bedrooms), bathrooms: num(bathrooms), description, images: imgs.slice(0, 24), url: base };
  }
  globalThis.extractListing = extractListing;
  return typeof document !== 'undefined' ? extractListing(document) : null;
})();
