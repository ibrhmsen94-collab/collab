import test from 'node:test';
import assert from 'node:assert/strict';
import { createLicense, verifyKey } from '../license.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const resp = (status, body) => async () => ({ status, json: async () => body });
const DAY = 86400000;

test('yapılandırılmamışsa her şey açık', () => {
  const l = createLicense({ app: 'x', storage: mem() });
  assert.equal(l.configured, false); assert.equal(l.isPro(), true);
});

test('Gumroad: geçerli, iade edilmiş, iptal edilmiş abonelik', async () => {
  const cfg = { provider: 'gumroad', productId: 'p1' };
  let sent;
  const ok = await verifyKey(cfg, ' KEY ', async (url, o) => { sent = { url, body: o.body.toString() }; return { status: 200, json: async () => ({ success: true, purchase: {} }) }; });
  assert.deepEqual(ok, { ok: true });
  assert.match(sent.url, /gumroad\.com\/v2\/licenses\/verify/);
  assert.match(sent.body, /product_id=p1/); assert.match(sent.body, /license_key=KEY/); assert.match(sent.body, /increment_uses_count=false/);
  assert.equal((await verifyKey(cfg, 'k', resp(200, { success: true, purchase: { refunded: true } }))).ok, false);
  assert.equal((await verifyKey(cfg, 'k', resp(200, { success: true, purchase: { subscription_cancelled_at: '2026-01-01' } }))).ok, false);
  assert.deepEqual(await verifyKey(cfg, 'k', resp(404, { success: false })), { ok: false, error: 'invalid' });
});

test('Lemon Squeezy: ürün/mağaza eşleşmesi, süresi dolmuş anahtar', async () => {
  const cfg = { provider: 'lemonsqueezy', productId: '42', storeId: '7' };
  assert.equal((await verifyKey(cfg, 'k', resp(200, { valid: true, license_key: { status: 'active' }, meta: { product_id: 42, store_id: 7 } }))).ok, true);
  assert.equal((await verifyKey(cfg, 'k', resp(200, { valid: true, license_key: { status: 'active' }, meta: { product_id: 99, store_id: 7 } }))).ok, false);
  assert.equal((await verifyKey(cfg, 'k', resp(200, { valid: true, license_key: { status: 'expired' }, meta: { product_id: 42, store_id: 7 } }))).ok, false);
  assert.deepEqual(await verifyKey(cfg, 'k', resp(503, {})), { ok: false, error: 'network' });
  assert.deepEqual(await verifyKey(cfg, 'k', async () => { throw new Error('offline'); }), { ok: false, error: 'network' });
  assert.deepEqual(await verifyKey(cfg, '  ', resp(200, {})), { ok: false, error: 'invalid' });
});

test('etkinleştirme, ek süre, yeniden doğrulama', async () => {
  let t = 1e12, answer = { success: true, purchase: {} }, calls = 0;
  const l = createLicense({ app: 'v', config: { provider: 'gumroad', productId: 'p' }, storage: mem(), now: () => t, fetchFn: async () => { calls++; return { status: 200, json: async () => answer }; } });
  assert.equal(l.isPro(), false);
  assert.equal((await l.activate('ABCD-1234-EFGH')).ok, true);
  assert.equal(l.isPro(), true); assert.equal(l.maskedKey(), 'ABCD…EFGH');
  await l.refresh(); assert.equal(calls, 1, '7 gün dolmadan tekrar sorulmaz');
  t += 8 * DAY; await l.refresh(); assert.equal(calls, 2); assert.equal(l.isPro(), true);
  t += 50 * DAY; assert.equal(l.isPro(), false, 'ek süre dolunca kilitlenir');
  await l.refresh(); assert.equal(l.isPro(), true, 'çevrimiçi doğrulama tekrar açar');
  t += 8 * DAY; answer = { success: false }; await l.refresh(); assert.equal(l.isPro(), false, 'iade/iptal sonrası silinir');
});

test('ağ hatasında kayıtlı lisans silinmez', async () => {
  let t = 1e12, fail = false;
  const l = createLicense({ app: 'v', config: { provider: 'gumroad', productId: 'p' }, storage: mem(), now: () => t, fetchFn: async () => { if (fail) throw new Error('x'); return { status: 200, json: async () => ({ success: true, purchase: {} }) }; } });
  await l.activate('k'); fail = true; t += 10 * DAY; await l.refresh();
  assert.equal(l.isPro(), true);
});

test('belirsiz yanıtlar lisansı silmez (429, HTML, beklenmeyen JSON); productId yoksa reddedilir', async () => {
  const g = { provider: 'gumroad', productId: 'p' };
  assert.deepEqual(await verifyKey(g, 'k', resp(429, { success: false })), { ok: false, error: 'network' });
  assert.deepEqual(await verifyKey(g, 'k', async () => ({ status: 200, json: async () => { throw new Error('html'); } })), { ok: false, error: 'network' });
  assert.deepEqual(await verifyKey(g, 'k', resp(200, { foo: 1 })), { ok: false, error: 'network' });
  assert.deepEqual(await verifyKey(g, 'k', resp(404, { success: false })), { ok: false, error: 'invalid' });
  assert.deepEqual(await verifyKey({ provider: 'lemonsqueezy', productId: '' }, 'k', resp(200, { valid: true, meta: {} })), { ok: false, error: 'invalid' });
  assert.deepEqual(await verifyKey({ provider: 'lemonsqueezy', productId: '1' }, 'k', resp(200, { error: 'x' })), { ok: false, error: 'network' });
  let t = 0; const store = new Map();
  const mem = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  let r = resp(200, { success: true, purchase: {} });
  const l = createLicense({ app: 'z', config: g, storage: mem, now: () => t, fetchFn: (...a) => r(...a) });
  await l.activate('KEY'); t = 8 * 86400000; r = resp(429, {});
  await l.refresh(); assert.equal(l.isPro(), true);
});
