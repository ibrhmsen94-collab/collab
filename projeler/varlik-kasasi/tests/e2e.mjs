// Uçtan uca tarayıcı testi (Playwright, Chromium). Çalıştır: node tests/e2e.mjs
import { createServer } from 'node:http';
import { readFile, mkdir, unlink } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../app/', import.meta.url));
const shots = fileURLToPath(new URL('../ekran-goruntuleri/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  try { const body = await readFile(join(root, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
await mkdir(shots, { recursive: true });
const backupPathAll = fileURLToPath(new URL('./.backup.json', import.meta.url));

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'secret-pass-1' : undefined));
let step = '';
const ok = (s) => { step = s; console.log('✓', s); };

try {
  await page.goto(url);
  await page.getByRole('heading', { name: 'Create your vault' }).waitFor();
  await page.fill('[name=p1]', 'secret-pass-1'); await page.fill('[name=p2]', 'secret-pass-X');
  await page.click('button[type=submit]');
  await page.getByText('Passphrases do not match.').waitFor(); ok('parola uyuşmazlığı yakalandı');
  await page.fill('[name=p2]', 'secret-pass-1'); await page.click('button[type=submit]');
  await page.getByText('No items yet.').waitFor(); ok('kasa oluşturuldu, boş durum');

  await page.click('text=Load sample collection');
  await page.locator('.big').waitFor();
  const total = await page.locator('.big').innerText();
  assert.match(total, /€/); ok('örnek koleksiyon + toplam: ' + total);
  assert.ok(await page.locator('.list li').count() >= 3); ok('hatırlatma/sigorta açığı listeleri dolu');
  await page.screenshot({ path: shots + 'masaustu-genel.png' });

  await page.click('nav >> text=Collection');
  await page.click('text=+ Add item');
  await page.selectOption('[name=type]', 'jewelry');
  await page.fill('[name=name]', 'Test Ring <script>');
  await page.fill('[name=brand]', 'Cartier');
  await page.fill('[name=currentValue]', '7000');
  await page.fill('[name=insuredValue]', '5000');
  await page.setInputFiles('#photoIn', { name: 'p.png', mimeType: 'image/png', buffer: await readFile(join(root, 'icon-192.png')) });
  await page.locator('.photos figure img').waitFor(); ok('fotoğraf eklendi ve küçültüldü');
  await page.click('button[type=submit]');
  await page.getByText('Test Ring <script>').waitFor(); ok('mücevher eklendi, HTML kaçışı doğru');
  await page.fill('#q', 'cartier');
  assert.equal(await page.locator('.item').count(), 1); ok('arama çalışıyor');
  await page.fill('#q', '');
  await page.screenshot({ path: shots + 'masaustu-koleksiyon.png' });

  await page.click('nav >> text=Collection');
  await page.click('[data-action=filter][data-type=wine]');
  assert.equal(await page.locator('.item').count(), 2); ok('kategori filtresi');
  assert.ok(await page.locator('.badge.last').count() === 1); ok('şarap "şimdi iç" rozeti');

  const raw = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('varlik-kasasi'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('vault'); g.onsuccess = () => res(JSON.stringify(g.result)); }; }));
  assert.ok(!raw.includes('Rolex') && !raw.includes('Cartier')); ok('IndexedDB yalnızca şifreli veri tutuyor');

  await page.click('nav >> text=Insurance report');
  assert.equal(await page.locator('.report tbody tr').count(), 8); ok('sigorta raporu 8 satır');
  await page.fill('#owner', 'J. Doe'); await page.locator('#owner').blur();
  await page.screenshot({ path: shots + 'masaustu-rapor.png', fullPage: true });
  const pdf = await page.pdf({ format: 'A4' }); assert.ok(pdf.length > 10000); ok('PDF çıktısı üretildi');

  await page.click('nav >> text=Settings');
  await page.setInputFiles('#csvIn', { name: 'ct.csv', mimeType: 'text/csv', buffer: Buffer.from('Wine,Producer,Vintage,Quantity,BeginConsume,EndConsume,Valuation\n"Riesling GG",Keller,2019,12,2024,2035,85\n') });
  await page.getByText('1 items imported.').waitFor(); ok('CellarTracker CSV içe aktarıldı');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Download backup')]);
  const backupPath = backupPathAll; await dl.saveAs(backupPath); ok('şifreli yedek indirildi');

  await page.reload();
  await page.getByRole('heading', { name: 'Vault locked' }).waitFor();
  await page.fill('[name=p1]', 'wrong-pass'); await page.click('button[type=submit]');
  await page.getByText('Wrong passphrase.').waitFor(); ok('yanlış parola reddedildi');
  await page.fill('[name=p1]', 'secret-pass-1'); await page.click('button[type=submit]');
  await page.locator('.big').waitFor(); ok('yeniden açıldı, veri kalıcı');

  await page.click('nav >> text=Settings');
  await page.click('.card .langs >> text=Türkçe');
  await page.getByRole('heading', { name: 'Şifreli yedek' }).waitFor(); ok('dil Türkçe');
  await page.click('.card .langs >> text=Deutsch');
  await page.click('nav >> text=Übersicht'); await page.getByText('Gesamtwert').waitFor(); ok('dil Almanca');
  await page.click('nav >> text=Einstellungen'); await page.click('.card .langs >> text=English');

  // yedeği geri yükle (dialog parolası secret-pass-1)
  await page.setInputFiles('#backupIn', backupPath);
  await page.fill('dialog input', 'secret-pass-1'); await page.click('dialog .primary');
  await page.getByText('Backup restored.', { exact: false }).waitFor(); ok('yedek geri yüklendi');

  // mobil
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR' });
  const mp = await m.newPage();
  await mp.goto(url);
  await mp.fill('[name=p1]', 'secret-pass-1'); await mp.fill('[name=p2]', 'secret-pass-1'); await mp.click('button[type=submit]');
  await mp.click('text=Örnek koleksiyon yükle'); await mp.locator('.big').waitFor();
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, 'mobilde yatay taşma: ' + overflow); ok('mobil 390px yatay taşma yok');
  await mp.screenshot({ path: shots + 'mobil-genel.png' });
  await mp.click('nav >> text=Koleksiyon'); await mp.screenshot({ path: shots + 'mobil-koleksiyon.png' });
  await mp.click('.item >> nth=0'); await mp.screenshot({ path: shots + 'mobil-form.png', fullPage: true });
  await m.close();

  assert.deepEqual(errors, []); ok('konsol hatası yok');
  console.log('\nE2E: TÜMÜ GEÇTİ');
} catch (e) {
  console.error('✗ son başarılı adım:', step, '\n', e, '\nkonsol:', errors);
  process.exitCode = 1;
} finally {
  await browser.close(); server.close();
  await unlink(backupPathAll).catch(() => {});
}
