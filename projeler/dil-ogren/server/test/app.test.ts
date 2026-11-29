import { describe, expect, it, vi } from 'vitest';
import { AiRefusal, type Ai } from '../src/ai.js';
import { createApp } from '../src/app.js';
import { issueSession } from '../src/auth.js';
import { loadConfig } from '../src/config.js';
import { PushStore } from '../src/push.js';
import { Limiter } from '../src/ratelimit.js';

const env = { SESSION_SECRET: 'x'.repeat(40), ADMIN_TOKEN: 'a'.repeat(40), ALLOWED_ORIGINS: 'https://app.example', DAILY_LIMIT_GUEST: '3' };

function setup(over: Partial<Ai> = {}) {
  const config = loadConfig(env);
  const ai: Ai = {
    tutor: vi.fn(async () => ({ reply: 'Hola', translation: 'Merhaba', correction: null, tip: null })),
    explain: vi.fn(async () => ({ explanation: 'çünkü' })),
    unit: vi.fn(async () => ({ items: [{ id: 'water', text: 'agua', romanization: null }, { id: 'evil', text: 'x', romanization: null }] })),
    ...over,
  };
  const push = new PushStore();
  const send = vi.fn(async () => {});
  const verifyGoogle = vi.fn(async (t: string) => {
    if (t !== 'good-google-token-xxxxxxxx') throw new Error('bad');
    return { sub: '123', name: 'Ali' };
  });
  const app = createApp({ config, ai, push, send, verifyGoogle });
  return { app, ai, push, send, config };
}

const post = (path: string, body: unknown, token?: string) =>
  new Request(`http://t${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });

const tutorBody = { target: 'es', ui: 'tr', level: 'beginner', scenario: 'cafe', messages: [{ role: 'user', content: 'Hola' }] };

describe('yapılandırma', () => {
  it('kısa SESSION_SECRET reddedilir', () => {
    expect(() => loadConfig({ SESSION_SECRET: 'kısa' })).toThrow();
  });
});

describe('kimlik', () => {
  it('oturumsuz AI isteği 401', async () => {
    const { app } = setup();
    expect((await app.request(post('/v1/ai/tutor', tutorBody))).status).toBe(401);
  });

  it('sahte / başka anahtarla imzalı jeton 401', async () => {
    const { app } = setup();
    const forged = await issueSession(new TextEncoder().encode('y'.repeat(40)), { sub: 'google:1', kind: 'google' });
    expect((await app.request(post('/v1/ai/tutor', tutorBody, forged))).status).toBe(401);
    expect((await app.request(post('/v1/ai/tutor', tutorBody, 'abc'))).status).toBe(401);
  });

  it('Google girişi doğrulanınca oturum verir, hatalıda 401', async () => {
    const { app } = setup();
    const ok = await app.request(post('/v1/auth/google', { idToken: 'good-google-token-xxxxxxxx' }));
    expect(ok.status).toBe(200);
    const { token } = (await ok.json()) as { token: string };
    expect((await app.request(post('/v1/ai/tutor', tutorBody, token))).status).toBe(200);
    expect((await app.request(post('/v1/auth/google', { idToken: 'bad-google-token-xxxxxxxxx' }))).status).toBe(401);
  });

  it('misafir oturumu IP başına sınırlı', async () => {
    const { app } = setup();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await app.request(post('/v1/auth/guest', {}))).status);
    expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true);
    expect(codes[5]).toBe(429);
  });
});

async function guest(app: ReturnType<typeof setup>['app']) {
  const r = await app.request(post('/v1/auth/guest', {}));
  return ((await r.json()) as { token: string }).token;
}

describe('AI uçları', () => {
  it('geçersiz girdi 400 (bilinmeyen dil, fazla alan, uzun mesaj)', async () => {
    const { app, ai } = setup();
    const t = await guest(app);
    expect((await app.request(post('/v1/ai/tutor', { ...tutorBody, target: 'xx' }, t))).status).toBe(400);
    expect((await app.request(post('/v1/ai/tutor', { ...tutorBody, extra: 1 }, t))).status).toBe(400);
    expect((await app.request(post('/v1/ai/tutor', { ...tutorBody, messages: [{ role: 'user', content: 'a'.repeat(801) }] }, t))).status).toBe(400);
    expect(ai.tutor).not.toHaveBeenCalled();
  });

  it('misafir günlük kotası aşılınca 429', async () => {
    const { app } = setup();
    const t = await guest(app);
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await app.request(post('/v1/ai/explain', { target: 'es', ui: 'tr', prompt: 'su', expected: 'agua', given: 'aqua' }, t))).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });

  it('ünite çıktısı yalnızca istenen kimliklerle döner', async () => {
    const { app } = setup();
    const t = await guest(app);
    const r = await app.request(post('/v1/ai/unit', { target: 'nl', words: [{ id: 'water', en: 'water' }] }, t));
    expect(await r.json()).toEqual({ items: [{ id: 'water', text: 'agua', romanization: null }] });
  });

  it('model reddi 422', async () => {
    const { app } = setup({ tutor: async () => { throw new AiRefusal('x'); } });
    const t = await guest(app);
    expect((await app.request(post('/v1/ai/tutor', tutorBody, t))).status).toBe(422);
  });

  it('beklenmeyen hata ayrıntı sızdırmaz', async () => {
    const { app } = setup({ tutor: async () => { throw new Error('sk-ant-secret'); } });
    const t = await guest(app);
    const r = await app.request(post('/v1/ai/tutor', tutorBody, t));
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain('sk-ant');
  });
});

describe('güvenlik başlıkları ve CORS', () => {
  it('izinli köken yansıtılır, diğeri yansıtılmaz', async () => {
    const { app } = setup();
    const ok = await app.request(new Request('http://t/health', { headers: { origin: 'https://app.example' } }));
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://app.example');
    expect(ok.headers.get('x-content-type-options')).toBe('nosniff');
    const bad = await app.request(new Request('http://t/health', { headers: { origin: 'https://evil.example' } }));
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('büyük gövde 413', async () => {
    const { app } = setup();
    const r = await app.request(post('/v1/auth/google', { idToken: 'a'.repeat(40_000) }));
    expect(r.status).toBe(413);
  });
});

describe('bildirim', () => {
  it('jeton kaydı, yönetici yayını ve hesap silme', async () => {
    const { app, send, push } = setup();
    const t = await guest(app);
    expect((await app.request(post('/v1/push/register', { token: 'bad' }, t))).status).toBe(400);
    expect((await app.request(post('/v1/push/register', { token: 'ExponentPushToken[abcdefghijkl]' }, t))).status).toBe(200);
    expect((await app.request(post('/admin/push', { title: 'Merhaba', body: 'Ders zamanı' }, 'wrong'))).status).toBe(401);
    const r = await app.request(post('/admin/push', { title: 'Merhaba', body: 'Ders zamanı' }, 'a'.repeat(40)));
    expect(await r.json()).toEqual({ sent: 1 });
    expect(send).toHaveBeenCalledOnce();
    await app.request(new Request('http://t/v1/me', { method: 'DELETE', headers: { authorization: `Bearer ${t}` } }));
    expect(push.tokens()).toEqual([]);
  });
});

describe('Limiter', () => {
  it('dakikalık pencere sıfırlanır', () => {
    let now = 0;
    const l = new Limiter(2, () => now);
    expect([l.hit('k', 99).ok, l.hit('k', 99).ok, l.hit('k', 99).ok]).toEqual([true, true, false]);
    now = 61_000;
    expect(l.hit('k', 99).ok).toBe(true);
  });
});
