// Lisanslı mod testi (Gumroad API taklidi): node tests/e2e-pro.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../app/', import.meta.url));
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html'; try { const b = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MT[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } }).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(); const errors = []; let step = '';
const ok = (s) => { step = s; console.log('✓', s); };
try {
  const ctx = await browser.newContext({ locale: 'en-GB' });
  await ctx.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const LICENSE = { provider: 'lemonsqueezy', productId: '42', storeId: '7', checkoutUrl: 'https://example.lemonsqueezy.com/buy/x' }; export const FREE_LIMIT = 10;" }));
  await ctx.route('https://api.lemonsqueezy.com/**', (r) => { const good = (r.request().postData() || '').includes('license_key=GOOD'); return r.fulfill({ status: good ? 200 : 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(good ? { valid: true, license_key: { status: 'active' }, meta: { product_id: 42, store_id: 7 } } : { valid: false, error: 'license_key not found.' }) }); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(url);
  await page.getByText('90 days left').waitFor(); ok('Schengen sayacı ücretsiz');
  assert.equal(await page.locator('.procard').count(), 3); assert.equal(await page.locator('#entry').count(), 0); ok('planlayıcı, 183 gün ve dışa aktarma Pro arkasında');
  await page.click('.procard >> nth=0 >> button'); await page.locator('dialog.unlock').waitFor();
  await page.fill('dialog [name=key]', 'GOOD-KEY-1234'); await page.click('dialog .primary');
  await page.locator('#entry').waitFor(); await page.locator('.pro').waitFor();
  assert.equal(await page.locator('.procard').count(), 0); ok('Pro: tüm bölümler açıldı');
  assert.deepEqual(errors, []); console.log('\nE2E-PRO: TÜMÜ GEÇTİ');
} catch (e) { console.error('✗', step, e, errors); process.exitCode = 1; } finally { await browser.close(); server.close(); }

