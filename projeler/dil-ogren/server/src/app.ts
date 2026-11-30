import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { timingSafeEqual } from 'node:crypto';
import type { z } from 'zod';
import { AiRefusal, type Ai } from './ai.js';
import { guestId, issueSession, readSession, signTurn, verifyTurn, type GoogleVerifier, type Session } from './auth.js';
import type { Config } from './config.js';
import { broadcast, type PushStore, type Sender } from './push.js';
import { Limiter } from './ratelimit.js';
import { BroadcastIn, ExplainIn, GoogleIn, PushIn, TutorIn, UnitIn } from './schemas.js';

export interface Deps {
  config: Config;
  ai: Ai;
  verifyGoogle: GoogleVerifier;
  push: PushStore;
  send: Sender;
  limiter?: Limiter;
  authLimiter?: Limiter;
}

type Env = { Variables: { session: Session } };

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

async function body<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T> | null> {
  const raw = await c.req.json().catch(() => undefined);
  const r = schema.safeParse(raw);
  return r.success ? r.data : null;
}

export function createApp(d: Deps) {
  const { config } = d;
  const limiter = d.limiter ?? new Limiter(15);
  const authLimiter = d.authLimiter ?? new Limiter(10);
  const globalLimiter = new Limiter(Number.MAX_SAFE_INTEGER);
  const app = new Hono<Env>();

  app.use('*', secureHeaders());
  app.use('*', cors({
    origin: (o) => (config.allowedOrigins.includes(o) ? o : null),
    allowMethods: ['GET', 'POST', 'DELETE'],
    allowHeaders: ['content-type', 'authorization'],
    maxAge: 600,
  }));
  app.use('*', bodyLimit({ maxSize: 32 * 1024, onError: (c) => c.json({ error: 'too_large' }, 413) }));
  app.onError((err, c) => {
    console.error('[hata]', err.name); // içerik/kişisel veri loglanmaz
    return c.json({ error: 'server' }, 500);
  });

  app.get('/health', (c) => c.json({ ok: true }));

  // Vekil arkasındaysa (TRUST_PROXY=true) X-Forwarded-For'un SON değeri (vekilin eklediği gerçek IP;
  // baştaki değerler istemci tarafından uydurulabilir). Değilse soket adresi.
  const ip = (c: Context) => {
    if (config.trustProxy) return c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    try { return getConnInfo(c).remote.address ?? 'unknown'; } catch { return 'unknown'; }
  };

  app.post('/v1/auth/google', async (c) => {
    if (!authLimiter.hit(`ip:${ip(c)}`, 200).ok) return c.json({ error: 'rate' }, 429);
    const b = await body(c, GoogleIn);
    if (!b) return c.json({ error: 'invalid' }, 400);
    try {
      const p = await d.verifyGoogle(b.idToken);
      const s: Session = { sub: `google:${p.sub}`, kind: 'google', name: p.name };
      return c.json({ token: await issueSession(config.sessionSecret, s), name: p.name ?? null });
    } catch {
      return c.json({ error: 'unauthorized' }, 401);
    }
  });

  app.post('/v1/auth/guest', async (c) => {
    if (!config.allowGuest) return c.json({ error: 'disabled' }, 403);
    const lim = authLimiter.hit(`guest:${ip(c)}`, config.guestTokensPerIp);
    if (!lim.ok) return c.json({ error: lim.reason }, 429);
    return c.json({ token: await issueSession(config.sessionSecret, { sub: guestId(), kind: 'guest' }) });
  });

  // Buradan sonrası oturum ister
  const authed = new Hono<Env>();
  authed.use('*', async (c, next) => {
    const h = c.req.header('authorization') ?? '';
    const s = h.startsWith('Bearer ') ? await readSession(config.sessionSecret, h.slice(7)) : null;
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    c.set('session', s);
    await next();
  });

  const aiRoute = <T extends z.ZodType>(schema: T, run: (b: z.infer<T>, s: Session) => Promise<unknown>, valid: (b: z.infer<T>, s: Session) => boolean = () => true) =>
    async (c: Context<Env>) => {
      const s = c.get('session');
      // Sıra: önce doğrulama (geçersiz istek kota yemez), sonra kullanıcı sınırı, en son sistem tavanı
      // (reddedilen istekler sistem tavanını tüketmez)
      const b = await body(c, schema);
      if (!b || !valid(b, s)) return c.json({ error: 'invalid' }, 400);
      const lim = limiter.hit(s.sub, s.kind === 'google' ? config.dailyLimitUser : config.dailyLimitGuest);
      if (!lim.ok) return c.json({ error: lim.reason }, 429);
      if (!globalLimiter.hit('global', config.globalDailyLimit).ok) return c.json({ error: 'quota' }, 429);
      try {
        return c.json(await run(b, s));
      } catch (e) {
        if (e instanceof AiRefusal) return c.json({ error: 'refused' }, 422);
        throw e;
      }
    };

  // Asistan turları sunucu imzası taşımalı: istemci modelin ağzına sahte söz koyamaz
  authed.post('/ai/tutor', aiRoute(TutorIn, async (b, s) => {
    const r = await d.ai.tutor({ ...b, messages: b.messages.map(({ role, content }) => ({ role, content })) });
    const reply = r.reply.trim().slice(0, 800);
    if (!reply) throw new AiRefusal('empty');
    return { ...r, reply, sig: signTurn(config.sessionSecret, s.sub, reply) };
  }, (b, s) => b.messages.every((m) => m.role === 'user' || verifyTurn(config.sessionSecret, s.sub, m.content, m.sig))));
  authed.post('/ai/explain', aiRoute(ExplainIn, (b) => d.ai.explain(b)));
  authed.post('/ai/unit', aiRoute(UnitIn, async (b) => {
    const out = await d.ai.unit(b);
    const ids = new Set(b.words.map((w) => w.id));
    // Model çıktısını sadece istenen kimliklerle ve makul uzunlukla sınırla
    return {
      items: out.items
        .filter((i) => ids.has(i.id) && i.text.length > 0 && i.text.length <= 60)
        .map((i) => ({ id: i.id, text: i.text, romanization: i.romanization?.slice(0, 60) ?? null })),
    };
  }));

  authed.post('/push/register', async (c) => {
    const s = c.get('session');
    if (!authLimiter.hit(`push:${s.sub}`, 10).ok) return c.json({ error: 'rate' }, 429);
    const b = await body(c, PushIn);
    if (!b) return c.json({ error: 'invalid' }, 400);
    d.push.set(s.sub, b.token, s.kind === 'guest' ? Date.now() + 86_400_000 : Date.now() + 7 * 86_400_000);
    return c.json({ ok: true });
  });

  authed.delete('/push', (c) => {
    d.push.delete(c.get('session').sub);
    return c.json({ ok: true });
  });

  // Hesap verisini siler. Kota sayaçları bilerek SİLİNMEZ (aksi halde aynı jetonla kota sıfırlanabilir).
  authed.delete('/me', (c) => {
    d.push.delete(c.get('session').sub);
    return c.json({ ok: true });
  });

  app.route('/v1', authed);

  app.post('/admin/push', async (c) => {
    const h = c.req.header('authorization') ?? '';
    if (!config.adminToken || !safeEq(h, `Bearer ${config.adminToken}`)) return c.json({ error: 'unauthorized' }, 401);
    const b = await body(c, BroadcastIn);
    if (!b) return c.json({ error: 'invalid' }, 400);
    return c.json({ sent: await broadcast(d.push, d.send, b.title, b.body) });
  });

  return app;
}
