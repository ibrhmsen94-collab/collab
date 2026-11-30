import { describe, expect, it } from 'vitest';
import { loadConfig, parseTrustProxy } from '../src/config';
import { signDeviceToken, verifyDeviceToken } from '../src/security/auth';
import { fakeAnthropic, text } from './fake-anthropic';
import { app, NOW } from './helpers';

const SECRET = 'x'.repeat(40);

describe('yapılandırma', () => {
  it('varsayılanlar ve boş değerler', () => {
    const c = loadConfig({ ANTHROPIC_API_KEY: '', AUTH_SECRET: '' });
    expect(c.DATA_MODE).toBe('mock');
    expect(c.ANTHROPIC_API_KEY).toBeUndefined();
    expect(c.ASSISTANT_MODEL).toBe('claude-opus-5-5');
  });
  it('hatada gizli değer mesaja yazılmaz', () => {
    expect(() => loadConfig({ DATA_MODE: 'sk-ant-secret' })).toThrow(/DATA_MODE/);
    try { loadConfig({ DATA_MODE: 'sk-ant-secret' }); } catch (e) { expect(String(e)).not.toContain('sk-ant-secret'); }
    expect(() => loadConfig({ REQUIRE_AUTH: 'true' })).toThrow(/AUTH_SECRET/);
    expect(() => loadConfig({ AUTH_SECRET: 'short' })).toThrow();
  });
});

describe('piyasa uç noktaları', () => {
  it('health', async () => {
    const a = await app();
    const r = await a.inject('/api/health');
    expect(r.json()).toEqual({ ok: true, mode: 'mock', assistant: false, authRequired: false });
  });
  it('toplu fiyat, sembol normalizasyonu', async () => {
    const a = await app();
    const r = await a.inject('/api/quotes?symbols=aapl,BTC-USD,EURUSD,THYAO.IS,GC=F,%5EGSPC');
    expect(r.statusCode).toBe(200);
    expect(r.json().quotes.map((q: any) => q.symbol)).toEqual(['AAPL', 'BTC-USD', 'EURUSD', 'THYAO.IS', 'GC=F', '^GSPC']);
    expect(r.headers['cache-control']).toBe('private, max-age=5');
  });
  it.each(['symbols=', 'symbols=AAPL;DROP', 'symbols=' + 'A,'.repeat(60), 'symbols=%3Cscript%3E', ''])('geçersiz girdi 400: %s', async (q) => {
    const a = await app();
    const r = await a.inject(`/api/quotes?${q}`);
    expect(r.statusCode).toBe(400);
    expect(r.json().error).toBe('invalid_input');
  });
  it('geçmiş ve analiz', async () => {
    const a = await app();
    expect((await a.inject('/api/history?symbol=AAPL&range=5y')).json().candles).toHaveLength(260);
    expect((await a.inject('/api/history?symbol=AAPL&range=10y')).statusCode).toBe(400);
    const an = (await a.inject('/api/analysis?symbol=BTC-USD')).json();
    expect(an.note).toMatch(/do not predict/);
    expect(an.range).toBe('1y');
  });
  it('katalog, arama, haberler', async () => {
    const a = await app();
    expect((await a.inject('/api/catalog')).json().assets.length).toBeGreaterThan(40);
    expect((await a.inject('/api/search?q=bist')).json().assets[0].symbol).toBe('XU100.IS');
    expect((await a.inject('/api/search?q=a&category=crypto')).json().assets.every((x: any) => x.category === 'crypto')).toBe(true);
    expect((await a.inject('/api/news?symbol=AAPL&limit=2')).json().items).toHaveLength(2);
    expect((await a.inject('/api/news?limit=500')).statusCode).toBe(400);
  });
  it('sıkıştırma', async () => {
    const a = await app();
    const r = await a.inject({ url: '/api/history?symbol=AAPL&range=1y', headers: { 'accept-encoding': 'gzip' } });
    expect(r.headers['content-encoding']).toBe('gzip');
  });
  it('bilinmeyen yol 404', async () => {
    expect((await (await app()).inject('/api/nope')).statusCode).toBe(404);
  });
});

describe('risk uç noktaları', () => {
  const positions = [{ symbol: 'AAPL', qty: 10, avgPrice: 200 }, { symbol: 'SAP.DE', qty: 5, avgPrice: 240, stopLoss: 220 }, { symbol: 'BTC-USD', qty: 0.05, avgPrice: 90000 }];
  it('portföy: EUR değerleme ve sağlık puanı', async () => {
    const r = (await (await app()).inject({ method: 'POST', url: '/api/risk/portfolio', payload: { positions, cash: 2000, profile: 'balanced' } })).json();
    expect(r.baseCurrency).toBe('EUR');
    expect(r.positions).toHaveLength(3);
    expect(r.positions[1].currency).toBe('EUR');
    expect(r.totalValue).toBeGreaterThan(2000);
    expect(r.health.score).toBeGreaterThanOrEqual(0);
    expect(r.health.disclaimer).toMatch(/Not investment advice/);
  });
  it('işlem öncesi kontrol', async () => {
    const r = (await (await app()).inject({ method: 'POST', url: '/api/risk/pretrade', payload: { positions, cash: 2000, profile: 'conservative', symbol: 'TSLA', side: 'buy', qty: 3, leverage: 5 } })).json();
    expect(r.allowed).toBe(false);
    expect(r.findings.map((f: any) => f.code)).toEqual(expect.arrayContaining(['leverage_blocked', 'no_stop']));
    expect(r.atr).toBeGreaterThan(0);
    expect(r.fxToEur).toBeLessThan(1.5);
  });
  it('negatif / aşırı değerler reddedilir', async () => {
    const a = await app();
    for (const payload of [{ positions: [{ symbol: 'AAPL', qty: -1, avgPrice: 1 }], cash: 0 }, { positions: [], cash: 1e15 }, { positions: [], cash: 'x' }, { positions: 'x', cash: 1 }]) {
      expect((await a.inject({ method: 'POST', url: '/api/risk/portfolio', payload })).statusCode).toBe(400);
    }
  });
});

describe('alarmlar ve push', () => {
  /** Cihaz jetonlu uygulama + yetkili başlık */
  async function authed() {
    const a = await app({ AUTH_SECRET: SECRET });
    const { token } = (await a.inject({ method: 'POST', url: '/api/device/register' })).json();
    return { a, h: { authorization: `Bearer ${token}` } };
  }
  it('oluştur, listele, değerlendir, sil', async () => {
    const { a, h } = await authed();
    const c = await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'price_above', symbol: 'aapl', threshold: 1 } });
    expect(c.statusCode).toBe(201);
    const id = c.json().id;
    await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'rsi_below', symbol: 'AAPL', threshold: 100 } });
    await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'portfolio_drawdown', threshold: 5 } });
    expect((await a.inject({ url: '/api/alerts', headers: h })).json().alerts).toHaveLength(3);
    const ev = (await a.inject({ method: 'POST', url: '/api/alerts/evaluate', headers: h, payload: { portfolioDrawdownPct: 6 } })).json();
    expect(ev.triggered.map((t: any) => t.kind).sort()).toEqual(['portfolio_drawdown', 'price_above', 'rsi_below']);
    expect(ev.pushSent).toBe(false);
    expect((await a.inject({ method: 'POST', url: '/api/alerts/evaluate', headers: h, payload: {} })).json().triggered).toHaveLength(0); // bekleme süresi
    expect((await a.inject({ method: 'DELETE', url: `/api/alerts/${id}`, headers: h })).statusCode).toBe(204);
    expect((await a.inject({ method: 'DELETE', url: `/api/alerts/${id}`, headers: h })).statusCode).toBe(404);
    expect((await a.inject({ method: 'DELETE', url: '/api/alerts/not-a-uuid', headers: h })).statusCode).toBe(400);
  });
  it('alarm/push uçları geçerli cihaz jetonu ister (anonime düşme yok)', async () => {
    const { a } = await authed();
    expect((await a.inject('/api/alerts')).statusCode).toBe(401);
    expect((await a.inject({ url: '/api/alerts', headers: { authorization: 'Bearer v1.x.1.y' } })).statusCode).toBe(401);
    expect((await a.inject({ method: 'POST', url: '/api/push/register', payload: { token: 'ExponentPushToken[abcdefghij1234]' } })).statusCode).toBe(401);
    // kimlik doğrulama yapılandırılmamışsa cihaz durumu tutulmaz
    const plain = await app();
    expect((await plain.inject('/api/alerts')).json().error).toBe('device_auth_disabled');
    expect((await plain.inject('/api/alerts')).statusCode).toBe(503);
  });
  it('geçersiz jeton herhangi bir uçta 401 (REQUIRE_AUTH kapalı olsa da)', async () => {
    const { a } = await authed();
    const r = await a.inject({ url: '/api/quotes?symbols=AAPL', headers: { authorization: 'Bearer forged' } });
    expect(r.statusCode).toBe(401);
    expect(r.json().error).toBe('invalid_token');
    expect((await a.inject('/api/quotes?symbols=AAPL')).statusCode).toBe(200); // jetonsuz anonim okuma serbest
  });
  it('sembolsüz fiyat alarmı ve bilinmeyen tür reddedilir', async () => {
    const { a, h } = await authed();
    expect((await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'price_above', threshold: 1 } })).json().error).toBe('symbol_required');
    expect((await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'magic', symbol: 'AAPL', threshold: 1 } })).statusCode).toBe(400);
  });
  it('Expo push token kaydı (gönderim yapılandırılmamış)', async () => {
    const { a, h } = await authed();
    const ok = await a.inject({ method: 'POST', url: '/api/push/register', headers: h, payload: { token: 'ExponentPushToken[abcdefghij1234]' } });
    expect(ok.statusCode).toBe(202);
    expect(ok.json().delivery).toBe('not_configured');
    expect((await a.inject({ method: 'POST', url: '/api/push/register', headers: h, payload: { token: 'http://evil' } })).statusCode).toBe(400);
  });
  it('cihaz kaydı IP başına saatte 3 ile sınırlı', async () => {
    const a = await app({ AUTH_SECRET: SECRET });
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await a.inject({ method: 'POST', url: '/api/device/register' })).statusCode);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
});

describe('güvenlik', () => {
  it('güvenlik başlıkları', async () => {
    const r = await (await app()).inject('/api/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['strict-transport-security']).toMatch(/max-age=31536000/);
    expect(r.headers['content-security-policy']).toMatch(/default-src 'none'/);
    expect(r.headers['x-frame-options']).toBeTruthy();
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
  it('CORS allowlist', async () => {
    const a = await app({ CORS_ORIGINS: 'https://app.example.com' });
    const ok = await a.inject({ url: '/api/health', headers: { origin: 'https://app.example.com' } });
    expect(ok.headers['access-control-allow-origin']).toBe('https://app.example.com');
    const bad = await a.inject({ url: '/api/health', headers: { origin: 'https://evil.com' } });
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('hız sınırı IP başına (uç noktadan bağımsız tek kova)', async () => {
    const a = await app({ RATE_LIMIT_MAX: '3' });
    const codes = [];
    for (const u of ['/api/health', '/api/catalog', '/api/health', '/api/catalog']) codes.push((await a.inject(u)).statusCode);
    expect(codes).toEqual([200, 200, 200, 429]);
    // farklı IP ayrı sayaç
    expect((await a.inject({ url: '/api/health', remoteAddress: '10.0.0.9' })).statusCode).toBe(200);
    expect((await a.inject('/api/health')).json().error).toBe('rate_limited');
  });
  it('geçerli cihaz jetonu kendi kovasını kullanır', async () => {
    const a = await app({ RATE_LIMIT_MAX: '3', AUTH_SECRET: SECRET });
    const { token } = (await a.inject({ method: 'POST', url: '/api/device/register' })).json();
    for (let i = 0; i < 3; i++) await a.inject('/api/health');
    expect((await a.inject('/api/health')).statusCode).toBe(429);
    expect((await a.inject({ url: '/api/health', headers: { authorization: `Bearer ${token}` } })).statusCode).toBe(200);
  });
  it('TRUST_PROXY: kapalıyken X-Forwarded-For yok sayılır, açıkken istemci IP olarak kullanılır', async () => {
    const off = await app({ RATE_LIMIT_MAX: '1' });
    await off.inject({ url: '/api/health', headers: { 'x-forwarded-for': '1.1.1.1' } });
    expect((await off.inject({ url: '/api/health', headers: { 'x-forwarded-for': '2.2.2.2' } })).statusCode).toBe(429);
    const on = await app({ RATE_LIMIT_MAX: '1', TRUST_PROXY: '127.0.0.1' });
    await on.inject({ url: '/api/health', headers: { 'x-forwarded-for': '1.1.1.1' } });
    expect((await on.inject({ url: '/api/health', headers: { 'x-forwarded-for': '2.2.2.2' } })).statusCode).toBe(200);
    expect((await on.inject({ url: '/api/health', headers: { 'x-forwarded-for': '1.1.1.1' } })).statusCode).toBe(429);
  });
  it('TRUST_PROXY ayrıştırma', () => {
    expect(parseTrustProxy('false')).toBe(false);
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('10.0.0.0/8, 127.0.0.1')).toEqual(['10.0.0.0/8', '127.0.0.1']);
    expect(() => parseTrustProxy('evil host')).toThrow();
  });
  it('istek boyutu sınırı', async () => {
    const r = await (await app()).inject({ method: 'POST', url: '/api/risk/portfolio', payload: JSON.stringify({ positions: [], cash: 1, pad: 'x'.repeat(70_000) }), headers: { 'content-type': 'application/json' } });
    expect(r.statusCode).toBe(413);
    expect(r.json().error).toBe('payload_too_large');
  });
  it('bozuk JSON 400', async () => {
    const r = await (await app()).inject({ method: 'POST', url: '/api/risk/portfolio', payload: '{bad', headers: { 'content-type': 'application/json' } });
    expect(r.statusCode).toBe(400);
  });
  it('HMAC cihaz jetonu', () => {
    const t = signDeviceToken(SECRET, '123e4567-e89b-12d3-a456-426614174000', NOW + 1000);
    expect(verifyDeviceToken(SECRET, t, NOW)?.deviceId).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(verifyDeviceToken(SECRET, t, NOW + 2000)).toBeNull(); // süresi dolmuş
    expect(verifyDeviceToken('y'.repeat(40), t, NOW)).toBeNull(); // farklı anahtar
    expect(verifyDeviceToken(SECRET, t.slice(0, -2) + 'AA', NOW)).toBeNull(); // kurcalanmış
    expect(verifyDeviceToken(SECRET, 'v1.x.y.z', NOW)).toBeNull();
    expect(verifyDeviceToken(SECRET, undefined, NOW)).toBeNull();
  });
  it('REQUIRE_AUTH: jetonsuz 401, kayıt sonrası erişim, cihazlar arası izolasyon', async () => {
    const a = await app({ REQUIRE_AUTH: 'true', AUTH_SECRET: SECRET });
    expect((await a.inject('/api/quotes?symbols=AAPL')).statusCode).toBe(401);
    expect((await a.inject('/api/health')).statusCode).toBe(200);
    const reg = (await a.inject({ method: 'POST', url: '/api/device/register' })).json();
    const h = { authorization: `Bearer ${reg.token}` };
    expect((await a.inject({ url: '/api/quotes?symbols=AAPL', headers: h })).statusCode).toBe(200);
    await a.inject({ method: 'POST', url: '/api/alerts', headers: h, payload: { kind: 'price_above', symbol: 'AAPL', threshold: 1 } });
    const reg2 = (await a.inject({ method: 'POST', url: '/api/device/register' })).json();
    expect((await a.inject({ url: '/api/alerts', headers: { authorization: `Bearer ${reg2.token}` } })).json().alerts).toHaveLength(0);
    expect((await a.inject({ url: '/api/alerts', headers: { authorization: 'Bearer forged' } })).statusCode).toBe(401);
  });
  it('kimlik doğrulama kapalıyken kayıt 404', async () => {
    expect((await (await app()).inject({ method: 'POST', url: '/api/device/register' })).statusCode).toBe(404);
  });
});

describe('asistan uç noktası', () => {
  const payload = { messages: [{ role: 'user', content: 'Hallo' }], lang: 'de' };
  it('anahtar yoksa 503', async () => {
    const r = await (await app()).inject({ method: 'POST', url: '/api/assistant/chat', payload });
    expect(r.statusCode).toBe(503);
    expect(r.json().error).toBe('assistant_unavailable');
  });
  it('SSE akışı (SDK sahte)', async () => {
    const f = fakeAnthropic([{ events: [text('Guten '), text('Tag')], message: { stop_reason: 'end_turn' } }]);
    const r = await (await app({}, { anthropic: f.client })).inject({ method: 'POST', url: '/api/assistant/chat', payload });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/event-stream/);
    const events = r.body.trim().split('\n\n').map((l) => JSON.parse(l.replace(/^data: /, '')));
    expect(events.map((e) => e.type)).toEqual(['text', 'text', 'done']);
    expect(f.calls[0].params.messages[0].content).toMatch(/lang=de/);
  });
  it('girdi doğrulama: son mesaj kullanıcıdan, uzunluk sınırı', async () => {
    const f = fakeAnthropic([]);
    const a = await app({}, { anthropic: f.client });
    for (const p of [{ messages: [] }, { messages: [{ role: 'assistant', content: 'x' }] }, { messages: [{ role: 'user', content: 'x'.repeat(4001) }] }, { messages: [{ role: 'system', content: 'x' }] }, { ...payload, lang: 'fr' }]) {
      expect((await a.inject({ method: 'POST', url: '/api/assistant/chat', payload: p })).statusCode).toBe(400);
    }
    expect(f.calls).toHaveLength(0);
  });
  it('asistan için ayrı, sıkı hız sınırı', async () => {
    const f = fakeAnthropic([{ events: [], message: { stop_reason: 'end_turn' } }]);
    const a = await app({ ASSISTANT_RATE_LIMIT_MAX: '2' }, { anthropic: f.client });
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await a.inject({ method: 'POST', url: '/api/assistant/chat', payload })).statusCode);
    expect(codes).toEqual([200, 200, 429]);
  });
});
