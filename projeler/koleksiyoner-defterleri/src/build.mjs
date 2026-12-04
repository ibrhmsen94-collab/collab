// 3 ürün × EN/DE × A4/Letter = 12 PDF + Etsy/Gumroad görselleri
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { css } from './kit.mjs';
import { watch, wine, legacy } from './products.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'cikti');
mkdirSync(join(out, 'gorseller'), { recursive: true });
const font = (pkg, file) => readFileSync(join(root, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64');
const face = (fam, pkg, file, w, st = 'normal') => `@font-face{font-family:"${fam}";src:url(data:font/woff2;base64,${font(pkg, file)}) format("woff2");font-weight:${w};font-style:${st}}`;
const FONTS = [
  face('Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-400-normal.woff2', 400),
  face('Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-400-italic.woff2', 400, 'italic'),
  face('Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-500-normal.woff2', 500),
  face('Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-600-normal.woff2', 600),
  face('Inter', 'inter', 'inter-latin-400-normal.woff2', 400),
  face('Inter', 'inter', 'inter-latin-600-normal.woff2', 600),
].join('') + ':root{--sans:"Inter","Helvetica Neue",Arial,sans-serif}';

const BRAND = 'Quietware';
const YEAR = Number(process.env.YEAR) || new Date().getFullYear() + 1;
export const PRODUCTS = {
  watch: { accent: '#8a6a2f', make: (l, c) => watch(l, c) },
  wine: { accent: '#6e2338', make: (l, c) => wine(l, c, YEAR) },
  legacy: { accent: '#2f4a5e', make: (l, c) => legacy(l, c) },
};
export const html = (id, lang, fmt) => {
  const p = PRODUCTS[id];
  const pages = p.make(lang, { n: 0, brand: BRAND });
  return { count: pages.length, doc: `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${css(fmt, p.accent)}${FONTS}</style><body>${pages.join('')}</body></html>` };
};

const browser = await chromium.launch();
const page = await browser.newPage();
const manifest = {};
for (const id of Object.keys(PRODUCTS)) for (const lang of ['en', 'de']) for (const fmt of ['a4', 'letter']) {
  const { count, doc } = html(id, lang, fmt);
  await page.setContent(doc, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const file = `${id}-${lang}-${fmt}.pdf`;
  await page.pdf({ path: join(out, file), preferCSSPageSize: true, printBackground: true });
  manifest[file] = count;
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Liste görselleri: 2000×1600, kapak + 2 iç sayfa yelpazesi
const shot = async (id, lang, idx) => {
  const { doc } = html(id, lang, 'a4');
  const p2 = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.4 });
  await p2.setContent(doc, { waitUntil: 'load' });
  await p2.evaluate(() => document.fonts.ready);
  const el = (await p2.$$('.page'))[idx];
  const buf = await el.screenshot({ type: 'png' });
  await p2.close();
  return buf.toString('base64');
};
const PICKS = { watch: [0, 5, 20], wine: [0, 2, 9], legacy: [0, 6, 14] };
const TXT = {
  en: { watch: ['The Watch Collector’s Logbook', 'Provenance · Service · Insurance'], wine: ['The Cellar Journal', 'Cellar map · Inventory · Drinking windows · Tasting notes'], legacy: ['The Legacy File', 'The family emergency binder · Private Wealth Edition'], tag: 'Printable PDF · A4 + US Letter · Instant download' },
  de: { watch: ['Das Uhrensammler-Logbuch', 'Provenienz · Service · Versicherung'], wine: ['Das Weinkeller-Journal', 'Kellerplan · Bestand · Trinkfenster · Verkostung'], legacy: ['Die Vermächtnis-Mappe', 'Der Notfallordner für Familien · Private Wealth Edition'], tag: 'Druckbares PDF · A4 + US Letter · Sofort-Download' },
};
const shotPage = await browser.newPage({ viewport: { width: 2000, height: 1600 } });
for (const id of Object.keys(PRODUCTS)) for (const lang of ['en', 'de']) {
  const [a, b, c] = await Promise.all(PICKS[id].map((i) => shot(id, lang, i)));
  const [t, s] = TXT[lang][id];
  const acc = PRODUCTS[id].accent;
  await shotPage.setContent(`<!doctype html><meta charset="utf-8"><style>${FONTS}
  body{margin:0;width:2000px;height:1600px;background:linear-gradient(135deg,#efe9df,#d9d0c2);font-family:Inter;overflow:hidden;position:relative}
  img{position:absolute;width:560px;box-shadow:0 30px 60px rgba(0,0,0,.28);border-radius:4px}
  .a{left:130px;top:340px}.b{left:720px;top:320px;transform:rotate(1.5deg)}.c{left:1310px;top:350px;transform:rotate(-1.5deg)}
  h1{position:absolute;left:150px;top:80px;margin:0;font:400 92px "Cormorant Garamond";color:#1d1c1a}
  p{position:absolute;left:155px;top:210px;margin:0;font-size:30px;letter-spacing:.08em;color:${acc}}
  .tag{position:absolute;right:80px;bottom:60px;background:${acc};color:#fff;padding:22px 36px;font-size:28px;letter-spacing:.06em;border-radius:6px;z-index:5}
  </style><h1>${t}</h1><p>${s}</p><img class="a" src="data:image/png;base64,${a}"><img class="b" src="data:image/png;base64,${b}"><img class="c" src="data:image/png;base64,${c}"><div class="tag">${TXT[lang].tag}</div>`, { waitUntil: 'load' });
  await shotPage.evaluate(() => document.fonts.ready);
  await shotPage.screenshot({ path: join(out, 'gorseller', `${id}-${lang}.png`) });
}
await browser.close();
console.log(manifest);

// Satış paketleri: ürün başına tek zip (EN+DE, A4+Letter) — Etsy/Gumroad'a tek dosya yüklenir
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
mkdirSync(join(out, 'paketler'), { recursive: true });
for (const id of Object.keys(PRODUCTS)) {
  const z = join(out, 'paketler', `${id}-quietware.zip`);
  rmSync(z, { force: true });
  execFileSync('zip', ['-jq', z, ...['en', 'de'].flatMap((l) => ['a4', 'letter'].map((f) => join(out, `${id}-${l}-${f}.pdf`)))]);
}
