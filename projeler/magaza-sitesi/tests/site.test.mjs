// Birim (lib) + uçtan uca: test ayarıyla geçici klasöre derle, sun, sayfaları ve uygulamaları aç
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { licenseOf, injectConfig, render } from '../lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('licenseOf doğrular', () => {
  assert.deepEqual(licenseOf({ provider: 'none' }, 'x'), { provider: 'none', productId: '', storeId: '', checkoutUrl: '' });
  assert.throws(() => licenseOf({ provider: 'stripe' }, 'x'), /provider/);
  assert.throws(() => licenseOf({ provider: 'gumroad', productId: '' }, 'x'), /productId/);
  assert.throws(() => licenseOf({ provider: 'gumroad', productId: 'a', checkoutUrl: 'http://x' }, 'x'), /https/);
  assert.throws(() => licenseOf({ provider: 'none', checkoutUrl: 'javascript:alert(1)' }, 'x'), /https/);
});
test('injectConfig yalnız LICENSE satırını değiştirir', () => {
  const src = "// a\nexport const LICENSE = { provider: 'none' };\nexport const FREE_LIMIT = 10;\n";
  const r = injectConfig(src, { provider: 'gumroad', productId: 'p"x', storeId: '', checkoutUrl: '' });
  assert.match(r, /export const LICENSE = \{"provider":"gumroad","productId":"p\\"x"/);
  assert.match(r, /FREE_LIMIT = 10/);
  assert.throws(() => injectConfig('x', {}), /LICENSE/);
});
test('render: boş link öğesini siler, değerleri kaçışlar, bilinmeyeni reddeder', () => {
  const h = '<a class="b" data-need="k.buy" href="{{k.buy}}">Buy</a><p data-need="v">VAT {{v}}</p><b>{{n}}</b>';
  assert.equal(render(h, { 'k.buy': '', v: '', n: '<x>' }), '<b>&lt;x&gt;</b>');
  assert.equal(render(h, { 'k.buy': 'https://a/b?c=1&d=2', v: 'DE1', n: 'x' }), '<a class="b" href="https://a/b?c=1&amp;d=2">Buy</a><p>VAT DE1</p><b>x</b>');
  assert.throws(() => render('{{nope}}', {}), /nope/);
});

test('derleme + tarayıcıda site ve uygulamalar', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'qw-'));
  const cfg = JSON.parse(readFileSync(join(root, 'store.config.json'), 'utf8'));
  cfg.apps.vault = { ...cfg.apps.vault, provider: 'gumroad', productId: 'vault-test', checkoutUrl: 'https://example.gumroad.com/l/vault' };
  cfg.printables.watch = 'https://example.etsy.com/listing/1';
  cfg.imprint.vatId = '';
  writeFileSync(join(tmp, 'c.json'), JSON.stringify(cfg));
  const DIST = join(tmp, 'dist'), OUT = join(tmp, 'out');
  execFileSync('node', [join(root, 'build.mjs')], { env: { ...process.env, STORE_CONFIG: join(tmp, 'c.json'), DIST, OUT } });
  assert.ok(existsSync(join(OUT, 'site.zip')) && existsSync(join(OUT, 'listing-brochure.zip')));
  assert.match(readFileSync(join(DIST, 'vault/config.js'), 'utf8'), /"provider":"gumroad","productId":"vault-test"/);
  assert.match(readFileSync(join(DIST, 'vault/config.js'), 'utf8'), /FREE_LIMIT = 10/);
  assert.match(readFileSync(join(DIST, 'days/config.js'), 'utf8'), /"provider":"none"/);
  assert.match(readFileSync(join(DIST, '_headers'), 'utf8'), /\/vault\/sw.js\n  Cache-Control: no-cache/);
  const zl = execFileSync('unzip', ['-Z1', join(OUT, 'listing-brochure.zip')]).toString();
  assert.match(zl, /^manifest\.json$/m); assert.match(zl, /^license\.js$/m);

  const bad = { ...cfg, printables: { ...cfg.printables, wine: 'http://insecure' } };
  writeFileSync(join(tmp, 'bad.json'), JSON.stringify(bad));
  assert.throws(() => execFileSync('node', [join(root, 'build.mjs')], { env: { ...process.env, STORE_CONFIG: join(tmp, 'bad.json'), DIST: join(tmp, 'd2'), OUT: join(tmp, 'o2') }, stdio: 'pipe' }));

  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(DIST, p);
    if (!f.startsWith(DIST) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
  }).listen(0);
  const base = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ locale: 'en-US' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(base);
    assert.equal(await page.locator('h1 [lang=en]').isVisible(), true);
    assert.equal(await page.locator('a[href="https://example.gumroad.com/l/vault"]').count(), 1);
    assert.equal(await page.locator('a:has-text("Buy Pro")').count(), 1, 'yalnız vault satın al linki');
    assert.equal(await page.locator('a[href="https://example.etsy.com/listing/1"]').count(), 1);
    assert.equal(await page.locator('a:has-text("Chrome Web Store")').count(), 0);
    assert.equal(await page.content().then((c) => c.includes('{{')), false);
    await page.click('[data-set=de]');
    assert.equal(await page.locator('h1 [lang=de]').isVisible(), true);
    assert.equal(await page.locator('h1 [lang=en]').isVisible(), false);
    await page.reload();
    assert.equal(await page.locator('h1 [lang=de]').isVisible(), true, 'dil tercihi kalıcı');
    for (const p of ['privacy.html', 'imprint.html']) {
      await page.goto(base + p);
      const t = await page.content();
      assert.ok(!t.includes('{{') && t.includes('[Vor- und Nachname]'));
    }
    assert.equal(await page.locator('text=Umsatzsteuer').count(), 0, 'boş USt-ID gizli');
    for (const img of ['vault', 'days', 'lp', 'brochure', 'watch', 'wine', 'legacy']) {
      const r = await page.request.get(base + `img/${img}.png`); assert.equal(r.status(), 200);
    }
    for (const app of ['vault', 'days', 'lp']) {
      const p2 = await browser.newPage();
      const errs = []; p2.on('pageerror', (e) => errs.push(e.message));
      await p2.goto(base + app + '/');
      await p2.waitForFunction(() => document.querySelector('main, #app, body')?.innerText.trim().length > 20);
      await p2.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r));
      assert.deepEqual(errs, [], `${app} hatası`);
      await p2.close();
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});

test('denetim: $ kalıpları ve yer tutucu kontrolü', async () => {
  const { placeholders } = await import('../lib.mjs');
  const r = injectConfig("export const LICENSE = {};\n", { provider: 'gumroad', productId: 'p', storeId: '', checkoutUrl: "https://a.gumroad.com/l/x?q=$&$'" });
  assert.ok(r.includes("q=$&$'") && !r.includes('{};'));
  assert.deepEqual(placeholders({ contactEmail: 'hello@example.com', imprint: { name: '[Vor- und Nachname]', street: 'Hauptstr. 1', city: '' } }), ['contactEmail', 'imprint.name', 'imprint.city']);
  assert.deepEqual(placeholders({ contactEmail: 'a@b.de', imprint: { name: 'A B', street: 'S 1', city: '10115 Berlin' } }), []);
  assert.throws(() => execFileSync('node', [join(root, 'build.mjs'), '--release'], { env: { ...process.env, DIST: mkdtempSync(join(tmpdir(), 'qd-')), OUT: mkdtempSync(join(tmpdir(), 'qo-')) }, stdio: 'pipe' }), /Impressum/);
});
