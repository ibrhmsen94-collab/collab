export const L = {
  en: { price: 'Price', area: 'Living area', rooms: 'Rooms', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms', contact: 'Your contact', onRequest: 'Price on request', credit: 'Created with Listing to Luxury Brochure', features: 'The property' },
  tr: { price: 'Fiyat', area: 'Yaşam alanı', rooms: 'Oda', bedrooms: 'Yatak odası', bathrooms: 'Banyo', contact: 'İletişim', onRequest: 'Fiyat talep üzerine', credit: 'Listing to Luxury Brochure ile hazırlandı', features: 'Mülk hakkında' },
  de: { price: 'Kaufpreis', area: 'Wohnfläche', rooms: 'Zimmer', bedrooms: 'Schlafzimmer', bathrooms: 'Badezimmer', contact: 'Ihr Ansprechpartner', onRequest: 'Preis auf Anfrage', credit: 'Erstellt mit Listing to Luxury Brochure', features: 'Objektbeschreibung' },
};
export const UI = {
  en: { extracting: 'Reading listing…', noData: 'Could not read this page. Open a property listing and try again.', title: 'Title', price: 'Price', currency: 'Currency', address: 'Address', area: 'Area (m²)', rooms: 'Rooms', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms', description: 'Description', images: 'Photos (select up to 8, first = cover)', template: 'Design', language: 'Brochure language', brand: 'Your branding', agent: 'Agent name', agency: 'Agency', phone: 'Phone', email: 'E-mail', web: 'Website', accent: 'Accent colour', create: 'Create brochure', hidePrice: 'Hide price ("on request")', t_classic: 'Classic ivory', t_noir: 'Noir', t_minimal: 'Minimal white', pro: 'Pro', proTitle: 'Unlock unlimited brochures', proBody: 'Unlimited brochures without the credit line.', buy: 'Buy a licence', enterKey: 'Licence key', activate: 'Activate', cancel: 'Cancel', invalidKey: 'This licence key is not valid.', network: 'No connection — try again.', left: '{n} free brochures left this month', proActive: 'Pro active' },
  tr: { extracting: 'İlan okunuyor…', noData: 'Bu sayfa okunamadı. Bir emlak ilanı açıp tekrar dene.', title: 'Başlık', price: 'Fiyat', currency: 'Para birimi', address: 'Adres', area: 'Alan (m²)', rooms: 'Oda', bedrooms: 'Yatak odası', bathrooms: 'Banyo', description: 'Açıklama', images: 'Fotoğraflar (en fazla 8, ilki kapak)', template: 'Tasarım', language: 'Broşür dili', brand: 'Markan', agent: 'Danışman adı', agency: 'Ofis', phone: 'Telefon', email: 'E-posta', web: 'Web sitesi', accent: 'Vurgu rengi', create: 'Broşür oluştur', hidePrice: 'Fiyatı gizle ("talep üzerine")', t_classic: 'Klasik fildişi', t_noir: 'Noir', t_minimal: 'Minimal beyaz', pro: 'Pro', proTitle: 'Sınırsız broşür', proBody: 'Alt bilgi satırı olmadan sınırsız broşür.', buy: 'Lisans satın al', enterKey: 'Lisans anahtarı', activate: 'Etkinleştir', cancel: 'Vazgeç', invalidKey: 'Bu lisans anahtarı geçerli değil.', network: 'Bağlantı yok — tekrar dene.', left: 'Bu ay {n} ücretsiz broşür kaldı', proActive: 'Pro etkin' },
  de: { extracting: 'Inserat wird gelesen…', noData: 'Diese Seite konnte nicht gelesen werden. Öffnen Sie ein Immobilieninserat und versuchen Sie es erneut.', title: 'Titel', price: 'Preis', currency: 'Währung', address: 'Adresse', area: 'Fläche (m²)', rooms: 'Zimmer', bedrooms: 'Schlafzimmer', bathrooms: 'Badezimmer', description: 'Beschreibung', images: 'Fotos (bis zu 8, erstes = Titelbild)', template: 'Design', language: 'Sprache des Exposés', brand: 'Ihr Branding', agent: 'Name', agency: 'Maklerbüro', phone: 'Telefon', email: 'E-Mail', web: 'Website', accent: 'Akzentfarbe', create: 'Exposé erstellen', hidePrice: 'Preis ausblenden („auf Anfrage“)', t_classic: 'Klassisch Elfenbein', t_noir: 'Noir', t_minimal: 'Minimal Weiß', pro: 'Pro', proTitle: 'Unbegrenzte Exposés freischalten', proBody: 'Unbegrenzte Exposés ohne Hinweiszeile.', buy: 'Lizenz kaufen', enterKey: 'Lizenzschlüssel', activate: 'Aktivieren', cancel: 'Abbrechen', invalidKey: 'Dieser Lizenzschlüssel ist ungültig.', network: 'Keine Verbindung — bitte erneut versuchen.', left: 'Noch {n} kostenlose Exposés diesen Monat', proActive: 'Pro aktiv' },
};
export const uiLang = () => { const l = (globalThis.navigator?.language || 'en').slice(0, 2); return UI[l] ? l : 'en'; };
// "1.250.000", "1,250,000.00", "2 450 000", "1,2 Mio" (popup'ta milyon çarpanı uygulanmış olur)
export function parsePrice(v) {
  let s = String(v || '').replace(/[\s\u00a0'’]/g, '').replace(/[^\d.,]/g, '');
  const ld = s.lastIndexOf('.'), lc = s.lastIndexOf(',');
  if (ld > -1 && lc > -1) { const dec = ld > lc ? '.' : ','; s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.'); }
  else if (ld > -1 || lc > -1) { const sep = ld > -1 ? '.' : ','; const p = s.split(sep); s = p.length > 2 || p[1].length === 3 ? p.join('') : p.join('.'); }
  const n = Math.round(Number(s));
  return Number.isFinite(n) && n > 0 ? n : null;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
export const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#a07c3b');
// Depolama: eklentide chrome.storage, testte sessionStorage
export const store = {
  async get(area, key) {
    if (globalThis.chrome?.storage?.[area]) return (await chrome.storage[area].get(key))[key];
    try { return JSON.parse(sessionStorage.getItem(area + ':' + key)); } catch { return undefined; }
  },
  async set(area, key, val) {
    if (globalThis.chrome?.storage?.[area]) return chrome.storage[area].set({ [key]: val });
    sessionStorage.setItem(area + ':' + key, JSON.stringify(val));
  },
};
