// Tek komut: store.config.json → dist/ (site + 3 PWA) + cikti/site.zip + cikti/listing-brochure.zip
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const R = (...p) => join(here, ...p);
const cfg = JSON.parse(readFileSync(process.env.STORE_CONFIG || R('store.config.json'), 'utf8'));

import { licenseOf, injectConfig, render, httpsOrEmpty, placeholders } from './lib.mjs';

const missing = placeholders(cfg);
if (missing.length) {
  const msg = `Doldurulmamış alanlar (store.config.json): ${missing.join(', ')}`;
  if (process.argv.includes('--release')) throw new Error(msg + ' — Impressum ve e-posta olmadan yayın yapılamaz.');
  console.warn('UYARI: ' + msg + ' (yayın derlemesi için: npm run release)');
}
const today = new Date().toISOString().slice(0, 10);
const apps = Object.fromEntries(Object.entries(cfg.apps).map(([id, a]) => [id, { ...a, lic: licenseOf(a, `apps.${id}`) }]));
const ext = licenseOf(cfg.extension, 'extension');
const vars = {
  brand: cfg.brand, contactEmail: cfg.contactEmail, year: today.slice(0, 4), date: today,
  'imprint.name': cfg.imprint.name, 'imprint.street': cfg.imprint.street, 'imprint.city': cfg.imprint.city, 'imprint.country': cfg.imprint.country, 'imprint.vatId': cfg.imprint.vatId,
  'vault.buy': apps.vault.lic.checkoutUrl, 'days.buy': apps.days.lic.checkoutUrl, 'lp.buy': apps.lp.lic.checkoutUrl,
  'ext.buy': ext.checkoutUrl, 'ext.store': httpsOrEmpty(cfg.extension.chromeStoreUrl, 'extension.chromeStoreUrl'),
  ...Object.fromEntries(Object.entries(cfg.printables).map(([k, v]) => [`pr.${k}`, httpsOrEmpty(v, `printables.${k}`)])),
};

const dist = process.env.DIST || R('dist'), out = process.env.OUT || R('cikti');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'img'), { recursive: true });
mkdirSync(out, { recursive: true });

for (const f of readdirSync(R('site'))) {
  const p = R('site', f);
  if (extname(f) === '.html') writeFileSync(join(dist, f), render(readFileSync(p, 'utf8'), vars));
  else cpSync(p, join(dist, f));
}
const IMG = {
  vault: '../varlik-kasasi/ekran-goruntuleri/masaustu-genel.png', days: '../gun-sayaci/ekran-goruntuleri/masaustu.png',
  lp: '../lp-defteri/ekran-goruntuleri/masaustu-genel.png', brochure: '../emlak-brosur-eklentisi/ekran-goruntuleri/brosur-klasik.png',
  watch: '../koleksiyoner-defterleri/cikti/gorseller/watch-en.png', wine: '../koleksiyoner-defterleri/cikti/gorseller/wine-en.png', legacy: '../koleksiyoner-defterleri/cikti/gorseller/legacy-en.png',
};
for (const [k, p] of Object.entries(IMG)) cpSync(R(p), join(dist, 'img', `${k}.png`));

for (const [id, a] of Object.entries(apps)) {
  const to = join(dist, id);
  cpSync(R(a.src), to, { recursive: true });
  writeFileSync(join(to, 'config.js'), injectConfig(readFileSync(join(to, 'config.js'), 'utf8'), a.lic));
}
// Netlify + Cloudflare Pages ikisi de _headers okur
writeFileSync(join(dist, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
${Object.keys(apps).map((id) => `/${id}/sw.js\n  Cache-Control: no-cache\n`).join('')}`);

// Chrome eklentisi: lisans ayarını enjekte et ve zip'le
const extTmp = join(out, '.ext-build');
rmSync(extTmp, { recursive: true, force: true });
cpSync(R('../emlak-brosur-eklentisi/extension'), extTmp, { recursive: true });
writeFileSync(join(extTmp, 'config.js'), injectConfig(readFileSync(join(extTmp, 'config.js'), 'utf8'), ext));
for (const z of ['site.zip', 'listing-brochure.zip']) rmSync(join(out, z), { force: true });
execFileSync('zip', ['-qr', join(out, 'listing-brochure.zip'), '.'], { cwd: extTmp });
rmSync(extTmp, { recursive: true, force: true });
execFileSync('zip', ['-qr', join(out, 'site.zip'), '.'], { cwd: dist });

const size = (p) => (statSync(p).size / 1048576).toFixed(1) + ' MB';
console.log(`dist/ hazır · site.zip ${size(join(out, 'site.zip'))} · listing-brochure.zip ${size(join(out, 'listing-brochure.zip'))}`);
console.log(Object.entries(apps).map(([id, a]) => `${id}: ${a.lic.provider}`).join(' · ') + ` · extension: ${ext.provider}`);
