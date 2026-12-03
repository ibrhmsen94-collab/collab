// Uçtan uca test: node tests/e2e.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../app/', import.meta.url));
const shots = fileURLToPath(new URL('../ekran-goruntuleri/', import.meta.url));
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  try { const b = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MT[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
await mkdir(shots, { recursive: true });
const browser = await chromium.launch();
const errors = []; let step = '';
const ok = (s) => { step = s; console.log('✓', s); };
try {
  const ctx = await browser.newContext({ locale: 'en-GB', viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  await page.goto(url);
  await page.getByText('90 days left').waitFor(); ok('boş durumda 90 gün kaldı');
  await page.click('text=Load example');
  await page.locator('.bars .bar').first().waitFor();
  assert.ok(await page.locator('.bar').count() >= 4); ok('örnek seyahatler, ülke çubukları');
  assert.ok(await page.locator('.trips li').count() === 5); ok('5 seyahat listelendi');
  await page.screenshot({ path: shots + 'masaustu.png', fullPage: true });

  await page.click('text=+ Add trip');
  await page.selectOption('#trip [name=country]', 'FR');
  await page.fill('#trip [name=from]', '2026-03-10'); await page.fill('#trip [name=to]', '2026-03-01');
  await page.click('#trip button.primary');
  await page.getByText('End date is before start date.').waitFor(); ok('tarih doğrulaması');
  await page.fill('#trip [name=to]', '2026-03-12'); await page.click('#trip button.primary');
  assert.equal(await page.locator('.trips li').count(), 6); ok('seyahat eklendi');

  await page.selectOption('#checkin select', 'PT');
  await page.click('#checkin button');
  assert.equal(await page.locator('.trips li').count(), 7); ok('bugün buradayım check-in');

  await page.fill('#entry', '2027-03-01'); await page.locator('#entry').dispatchEvent('change');
  await page.getByText('I can stay until').waitFor(); ok('kalış planlayıcı');

  await page.click('.trips li >> nth=0'); await page.click('text=Delete');
  assert.equal(await page.locator('.trips li').count(), 6); ok('silme');

  await page.reload(); assert.equal(await page.locator('.trips li').count(), 6); ok('localStorage kalıcılığı');
  await page.click('text=Türkçe'); await page.getByText('Seyahatler').waitFor(); ok('Türkçe');
  await page.click('text=Deutsch'); await page.getByText('Reisen', { exact: true }).waitFor(); ok('Almanca');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Exportieren')]);
  const p = await dl.path(); const j = JSON.parse(await readFile(p, 'utf8')); assert.equal(j.trips.length, 6); ok('dışa aktarma');
  await page.setInputFiles('#imp', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ trips: [{ country: 'CH', from: '2026-04-01', to: '2026-04-03' }, { country: '<x>', from: 'bad' }] })) });
  await page.getByText('1 Reisen importiert.').waitFor(); ok('içe aktarma (geçersiz kayıt elendi)');

  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR' });
  const mp = await m.newPage(); mp.on('pageerror', (e) => errors.push(e.message));
  await mp.goto(url); await mp.click('text=Örnek yükle'); await mp.locator('.bar').first().waitFor();
  assert.ok((await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0); ok('mobil taşma yok');
  await mp.screenshot({ path: shots + 'mobil.png', fullPage: true });
  assert.deepEqual(errors, []); ok('konsol hatası yok');
  console.log('\nE2E: TÜMÜ GEÇTİ');
} catch (e) { console.error('✗ son adım:', step, e, errors); process.exitCode = 1; }
finally { await browser.close(); server.close(); }
