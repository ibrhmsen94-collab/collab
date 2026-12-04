// Uçtan uca test: node tests/e2e.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../app/', import.meta.url)), shots = fileURLToPath(new URL('../ekran-goruntuleri/', import.meta.url));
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
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text())); p.on('dialog', (d) => d.accept()); };
async function create(page) {
  await page.goto(url);
  await page.fill('[name=p1]', 'ledger-pass-1'); await page.fill('[name=p2]', 'ledger-pass-1'); await page.click('button[type=submit]');
}
try {
  const ctx = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(); watch(page);
  await create(page);
  await page.getByText('No investments yet.').waitFor(); ok('defter oluşturuldu');
  await page.click('text=Load example portfolio');
  await page.locator('.kpis').waitFor();
  assert.equal(await page.locator('.tbl tbody tr').count(), 3);
  assert.equal(await page.locator('.list li').count(), 2);
  assert.ok(await page.locator('svg.chart path.line').count() === 1);
  const tvpi = await page.locator('.kpi', { hasText: 'TVPI' }).locator('b').innerText();
  assert.match(tvpi, /^\d\.\d\d×$/); ok('örnek portföy: KPI, 3 fon, 2 beklenen çağrı, J-eğrisi (TVPI ' + tvpi + ')');
  await page.screenshot({ path: shots + 'masaustu-genel.png', fullPage: true });

  await page.click('.tbl tbody tr >> nth=0');
  await page.locator('#flowForm').waitFor();
  const before = await page.locator('#flowForm ~ table tbody tr').count();
  await page.selectOption('#flowForm [name=kind]', 'distribution'); await page.fill('#flowForm [name=amount]', '25000'); await page.click('#flowForm button');
  await page.waitForFunction((n) => document.querySelectorAll('table.tbl tbody tr').length === n, before + 1);
  assert.ok(await page.getByText('€25,000').count() >= 1); ok('nakit akışı eklendi');
  await page.click('table.tbl tbody tr >> nth=0 >> button.x');
  await page.waitForFunction((n) => document.querySelectorAll('table.tbl tbody tr').length === n, before); ok('nakit akışı silindi');
  await page.screenshot({ path: shots + 'masaustu-fon.png', fullPage: true });

  await page.click('nav >> text=Investments'); await page.click('text=+ Add investment');
  await page.fill('[name=name]', 'Infra Fund <b>II</b>'); await page.fill('[name=commitment]', '100000'); await page.click('#fundForm button[type=submit]');
  await page.locator('#flowForm').waitFor(); ok('yeni fon kaydedildi, akış formu açıldı');
  await page.click('nav >> text=Investments');
  await page.waitForFunction(() => document.querySelectorAll('.item').length === 4); assert.ok(await page.getByText('Infra Fund <b>II</b>').count() === 1); ok('HTML kaçışı');

  await page.click('nav >> text=Settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Export cash flows (CSV)')]);
  const csv = await readFile(await dl.path(), 'utf8'); assert.ok(csv.split('\n').length > 10); ok('CSV dışa aktarma');
  await page.setInputFiles('#csvIn', { name: 'c.csv', mimeType: 'text/csv', buffer: Buffer.from('date,fund,type,amount\n2025-03-01,Secondaries X,call,"40,000"\n2025-09-01,Secondaries X,nav,45000\nbad,Secondaries X,call,1\n') });
  await page.getByText('2 entries imported, 1 skipped.').waitFor(); ok('CSV içe aktarma');

  const raw = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('lp-ledger'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('vault'); g.onsuccess = () => res(JSON.stringify(g.result)); }; }));
  assert.ok(!raw.includes('Nordic') && !raw.includes('Secondaries')); ok('veri yalnızca şifreli');

  await page.reload(); await page.getByRole('heading', { name: 'Ledger locked' }).waitFor();
  await page.fill('[name=p1]', 'ledger-pass-1'); await page.click('button[type=submit]'); await page.locator('.kpis').waitFor();
  assert.equal(await page.locator('.tbl tbody tr').count(), 5); ok('yeniden açıldı, 5 yatırım');
  await page.click('nav >> text=Settings'); await page.click('.card .langs >> text=Deutsch'); await page.click('nav >> text=Übersicht');
  await page.getByText('Kumulierter Netto-Cashflow (J-Kurve)').waitFor(); ok('Almanca');
  await page.click('nav >> text=Einstellungen'); await page.click('.card .langs >> text=Türkçe'); await page.getByText('Şifreli yedek').waitFor(); ok('Türkçe');
  await ctx.close();

  // Lisanslı yapılandırma (Gumroad taklidi)
  const lc = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 900 } });
  await lc.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const LICENSE = { provider: 'gumroad', productId: 'lp-test', checkoutUrl: 'https://example.gumroad.com/l/lp' }; export const FREE_LIMIT = 2;" }));
  let verifyCalls = 0;
  await lc.route('https://api.gumroad.com/**', async (r) => { verifyCalls++; const body = r.request().postData() || ''; const good = body.includes('license_key=GOOD-KEY'); await r.fulfill({ status: good ? 200 : 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(good ? { success: true, purchase: {} } : { success: false }) }); });
  const lp = await lc.newPage(); watch(lp);
  await create(lp); await lp.click('text=Load example portfolio'); await lp.locator('.kpis').waitFor();
  assert.equal(await lp.locator('.tbl tbody tr').count(), 2); ok('ücretsiz sürüm: örnek 2 fonla sınırlı');
  await lp.click('nav >> text=Investments'); await lp.click('text=+ Add investment');
  await lp.locator('dialog.unlock').waitFor();
  assert.equal(await lp.locator('dialog .buy').getAttribute('href'), 'https://example.gumroad.com/l/lp'); ok('kilit penceresi + satın alma bağlantısı');
  await lp.screenshot({ path: shots + 'pro-kilidi.png' });
  await lp.fill('dialog [name=key]', 'BAD-KEY'); await lp.click('dialog .primary');
  await lp.getByText('This licence key is not valid.').waitFor(); ok('geçersiz anahtar reddedildi');
  await lp.fill('dialog [name=key]', 'GOOD-KEY'); await lp.click('dialog .primary');
  await lp.locator('.pro').waitFor(); ok('geçerli anahtar → Pro rozeti');
  await lp.locator('#fundForm').waitFor(); ok('Pro: sınır kalktı, yeni yatırım formu açıldı');
  assert.equal(verifyCalls, 2);
  await lp.click('nav >> text=Settings'); await lp.getByText('Pro active').waitFor(); await lp.click('text=Remove licence');
  await lp.getByRole('button', { name: 'Activate' }).waitFor(); ok('lisans kaldırma');
  await lc.close();

  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-DE' });
  const mp = await m.newPage(); watch(mp);
  await mp.goto(url); await mp.fill('[name=p1]', 'ledger-pass-1'); await mp.fill('[name=p2]', 'ledger-pass-1'); await mp.click('button[type=submit]');
  await mp.click('text=Beispielportfolio laden'); await mp.locator('.kpis').waitFor();
  assert.ok((await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'mobil taşma'); ok('mobil 390px taşma yok');
  await mp.screenshot({ path: shots + 'mobil-genel.png', fullPage: true });
  await m.close();
  assert.deepEqual(errors, []); ok('konsol hatası yok');
  console.log('\nE2E: TÜMÜ GEÇTİ');
} catch (e) { console.error('✗ son adım:', step, e, errors); process.exitCode = 1; }
finally { await browser.close(); server.close(); }
