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
  await page.fill('[name=p1]', 'secret-pass-1'); await page.fill('[name=p2]', 'secret-pass-1'); await page.click('button[type=submit]');
  await page.click('text=Load sample collection'); await page.locator('.big').waitFor();
  await page.click('nav >> text=Insurance report'); await page.getByText('This is a Pro feature.', { exact: false }).waitFor(); ok('rapor Pro arkasında');
  for (let i = 0; i < 3; i++) { await page.click('nav >> text=Collection'); await page.click('text=+ Add item'); await page.fill('[name=name]', 'Item ' + i); await page.click('button[type=submit]'); await page.getByText('Item ' + i).waitFor(); }
  assert.equal(await page.locator('.item').count(), 10); ok('ücretsiz sınır: 10 parça');
  await page.click('text=+ Add item'); await page.locator('dialog.unlock').waitFor(); ok('11. parçada kilit penceresi');
  await page.fill('dialog [name=key]', 'NOPE'); await page.click('dialog .primary'); await page.getByText('This licence key is not valid.').waitFor();
  await page.fill('dialog [name=key]', 'GOOD-KEY-1234'); await page.click('dialog .primary');
  await page.locator('#itemForm').waitFor(); await page.locator('.pro').waitFor(); ok('Lemon Squeezy anahtarı → Pro, form açıldı');
  await page.click('nav >> text=Insurance report'); await page.locator('.report table').waitFor(); ok('rapor açıldı');
  assert.deepEqual(errors, []); console.log('\nE2E-PRO: TÜMÜ GEÇTİ');
} catch (e) { console.error('✗', step, e, errors); process.exitCode = 1; } finally { await browser.close(); server.close(); }
