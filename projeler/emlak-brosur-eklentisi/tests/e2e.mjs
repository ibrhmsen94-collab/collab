// Uçtan uca test: node tests/e2e.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const ext = here('../extension/'), fix = here('./fixtures/'), shots = here('../ekran-goruntuleri/');
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = p.startsWith('/fixtures/') ? join(fix, p.slice(10)) : p.startsWith('/ext/') ? join(ext, p.slice(5)) : null;
  try { const b = await readFile(file); res.writeHead(200, { 'content-type': MT[extname(file)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
const origin = `http://127.0.0.1:${server.address().port}`;
await mkdir(shots, { recursive: true });
const extractSrc = await readFile(join(ext, 'extract.js'), 'utf8');
const browser = await chromium.launch();
const errors = []; let step = '';
const ok = (s) => { step = s; console.log('✓', s); };
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/404|Failed to load resource/.test(m.text()) && errors.push(m.text())); };

try {
  const page = await browser.newPage(); watch(page);
  await page.goto(origin + '/fixtures/listing-jsonld.html');
  const a = await page.evaluate(extractSrc);
  assert.equal(a.title, 'Villa Azure'); assert.equal(a.price, '2450000'); assert.equal(a.currency, 'EUR');
  assert.equal(a.address, 'Chemin des Pins 12, 06230 Villefranche-sur-Mer, FR');
  assert.deepEqual([a.area, a.rooms, a.bedrooms, a.bathrooms], ['420', '8', '5', '4']);
  assert.ok(a.description.startsWith('A contemporary villa'));
  assert.equal(a.images.length, 7, JSON.stringify(a.images)); assert.ok(a.images.every((u) => /photo\d\.jpg$/.test(u)));
  ok('JSON-LD ilanı: başlık, fiyat, adres, alan, odalar, 7 fotoğraf (logo/küçük elendi)');

  await page.goto(origin + '/fixtures/listing-de.html');
  const b = await page.evaluate(extractSrc);
  assert.equal(b.title, 'Exklusives Penthouse in Schwabing'); assert.equal(b.price, '1.250.000'); assert.equal(b.currency, 'EUR');
  assert.deepEqual([b.area, b.rooms, b.bedrooms, b.bathrooms], ['185', '5', '3', '2']);
  assert.ok(b.images.some((u) => u.endsWith('photo2.jpg')) && b.images.some((u) => u.endsWith('photo5.jpg')) && !b.images.some((u) => /logo/.test(u)));
  ok('Almanca düz HTML ilanı: metinden fiyat/m²/Zimmer, lazy + srcset görselleri');

  await page.goto(origin + '/fixtures/listing-mio.html');
  const c = await page.evaluate(extractSrc);
  assert.equal(c.price, '4200000'); assert.equal(c.currency, 'EUR'); assert.equal(c.area, '380');
  assert.deepEqual(c.images.map((u) => new URL(u).pathname), ['/fixtures/silicon-valley/photo1.jpg']);
  ok('"€ 4,2 Mio." fiyatı; logo/ikon yolları elenir, "silicon" gibi adlar korunur');
  const { parsePrice } = await import(new URL('../extension/shared.js', import.meta.url));
  assert.deepEqual(['1.250.000', '1,250,000.00', '2 450 000', '4200000', '1.200,50', ''].map(parsePrice), [1250000, 1250000, 2450000, 4200000, 1201, null]);
  ok('parsePrice yerel biçimler');

  // Popup (chrome API taklidi) → broşür
  const pp = await browser.newPage({ viewport: { width: 400, height: 900 }, locale: 'de-DE' }); watch(pp);
  await pp.addInitScript((data) => {
    globalThis.chrome = { tabs: { query: async () => [{ id: 1 }], create: () => { location.href = 'brochure.html'; } }, scripting: { executeScript: async () => [{ result: data }] }, runtime: { getURL: (p) => p } };
  }, a);
  await pp.goto(origin + '/ext/popup.html');
  await pp.locator('input[name=title]').waitFor();
  assert.equal(await pp.inputValue('input[name=price]'), '2450000');
  assert.equal(await pp.locator('[name=img]:checked').count(), 7); ok('popup alanları doldu (Almanca arayüz)');
  await pp.locator('[name=img]').nth(6).uncheck();
  await pp.fill('[name=agent]', 'Sophie Laurent'); await pp.fill('[name=agency]', 'Maison Riviera Estates');
  await pp.fill('[name=phone]', '+33 4 93 00 00 00'); await pp.fill('[name=email]', 'sophie@example.com'); await pp.fill('[name=web]', 'example.com');
  await pp.selectOption('[name=lang]', 'en');
  await pp.screenshot({ path: shots + 'popup.png', fullPage: true });
  await pp.click('button.primary');
  await pp.waitForURL(/brochure\.html/);
  await pp.setViewportSize({ width: 900, height: 1300 });
  await pp.locator('.p1 h1').waitFor();
  assert.equal(await pp.locator('.page').count(), 2);
  assert.match(await pp.locator('.price').innerText(), /€2,450,000/);
  assert.equal(await pp.locator('.gallery img').count(), 5); assert.equal(await pp.locator('.credit').count(), 0); ok('broşür: 2 sayfa, fiyat biçimi, 5 galeri fotoğrafı, ücretsiz modda alt bilgi yok');
  await pp.waitForFunction(() => [...document.images].every((i) => i.complete));
  await pp.screenshot({ path: shots + 'brosur-klasik.png', fullPage: true });
  const pdf = await pp.pdf({ preferCSSPageSize: true, printBackground: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.equal(pages, 2, 'PDF sayfa sayısı ' + pages); ok('PDF tam 2 A4 sayfa');

  // Noir + fiyat gizli + XSS denemesi
  await pp.evaluate(() => { const d = JSON.parse(sessionStorage.getItem('local:brochure')); d.brand.template = 'noir'; d.brand.hidePrice = true; d.brand.lang = 'tr'; d.title = '<img src=x onerror=alert(1)>'; d.images.push('javascript:alert(1)'); sessionStorage.setItem('local:brochure', JSON.stringify(d)); });
  await pp.reload(); await pp.locator('.p1 h1').waitFor();
  assert.equal(await pp.locator('.price').innerText(), 'Fiyat talep üzerine');
  assert.equal(await pp.locator('h1 img').count(), 0); ok('noir şablon, fiyat gizleme, HTML kaçışı');
  await pp.waitForFunction(() => [...document.images].every((i) => i.complete));
  await pp.screenshot({ path: shots + 'brosur-noir.png', fullPage: true });

  // Lisanslı mod: ayda 3 ücretsiz broşür, sonra kilit penceresi
  const lp = await browser.newPage({ viewport: { width: 400, height: 900 }, locale: 'en-GB' }); watch(lp);
  await lp.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const LICENSE = { provider: 'gumroad', productId: 'b', checkoutUrl: 'https://example.gumroad.com/l/b' }; export const FREE_PER_MONTH = 3;" }));
  await lp.route('https://api.gumroad.com/**', (r) => { const good = (r.request().postData() || '').includes('license_key=GOOD'); return r.fulfill({ status: good ? 200 : 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ success: good, purchase: {} }) }); });
  await lp.addInitScript((data) => { globalThis.chrome = { tabs: { query: async () => [{ id: 1 }], create: () => { location.href = 'brochure.html'; } }, scripting: { executeScript: async () => [{ result: data }] }, runtime: { getURL: (p) => p } }; }, a);
  for (let i = 0; i < 3; i++) {
    await lp.goto(origin + '/ext/popup.html'); await lp.locator('.plan').waitFor();
    assert.match(await lp.locator('.plan').innerText(), new RegExp(`${3 - i} free brochures left`));
    await lp.click('button.primary'); await lp.waitForURL(/brochure\.html/); await lp.locator('.credit').waitFor();
  }
  ok('3 ücretsiz broşür, alt bilgi satırıyla');
  await lp.goto(origin + '/ext/popup.html'); await lp.locator('.plan').waitFor(); await lp.click('button.primary');
  await lp.locator('dialog.unlock').waitFor(); ok('4. broşürde kilit');
  await lp.fill('dialog [name=key]', 'GOOD-1'); await lp.click('dialog .primary');
  await lp.waitForURL(/brochure\.html/); await lp.locator('.p1 h1').waitFor();
  assert.equal(await lp.locator('.credit').count(), 0); ok('Pro: sınırsız, alt bilgi yok');
  await lp.close();

  // Gerçek eklenti yüklemesi (manifest doğrulama)
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const ep = await ctx.newPage();
  await ep.goto('chrome://extensions');
  const info = await ep.evaluate(() => new Promise((r) => chrome.developerPrivate.getExtensionsInfo((x) => r(x.map((e) => ({ id: e.id, name: e.name, errors: (e.manifestErrors || []).length + (e.runtimeErrors || []).length, state: e.state }))))));
  await ctx.close();
  assert.equal(info.length, 1); assert.equal(info[0].state, 'ENABLED'); assert.equal(info[0].errors, 0);
  ok(`eklenti Chromium'a hatasız yüklendi: "${info[0].name}"`);

  assert.deepEqual(errors, []); ok('konsol hatası yok');
  console.log('\nE2E: TÜMÜ GEÇTİ');
} catch (e) { console.error('✗ son adım:', step, e, errors); process.exitCode = 1; }
finally { await browser.close(); server.close(); }
