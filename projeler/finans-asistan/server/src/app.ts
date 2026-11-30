import { randomUUID } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { z, type ZodType } from 'zod';
import { alertSymbols, evaluateAlerts, type Alert } from '../../shared/alerts';
import { CATALOG, searchCatalog } from '../../shared/catalog';
import { rsi } from '../../shared/indicators';
import { runAssistant, type AssistantDeps, type AssistantEvent } from './ai/assistant';
import { DailyBudget } from './security/budget';
import type { Config } from './config';
import type { Fetcher } from './lib/http';
import { NewsService } from './news/rss';
import { MarketService } from './providers/market';
import * as S from './routes/schemas';
import { issueDeviceToken, verifyDeviceToken } from './security/auth';
import { analyze } from './services/analysis';
import { portfolioRisk, pretrade } from './services/portfolio';

export interface AppDeps {
  config: Config;
  fetcher?: Fetcher;
  now?: () => number;
  /** Testlerde sahte SDK istemcisi verilir */
  anthropic?: AssistantDeps['client'] | null;
}

class HttpError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

function parse<T extends ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw Object.assign(new HttpError(400, 'invalid_input'), { issues: r.error.issues.slice(0, 5).map((i) => ({ path: i.path.join('.'), message: i.message })) });
  return r.data;
}

export async function buildApp(deps: AppDeps) {
  const { config } = deps;
  const app = Fastify({
    bodyLimit: 64 * 1024,
    // Vekil arkasında doğru istemci IP'si için (TRUST_PROXY); varsayılan kapalı → X-Forwarded-For yok sayılır
    trustProxy: config.trustProxy as boolean,
    logger: config.LOG_LEVEL === 'silent' ? false : { level: config.LOG_LEVEL, redact: ['req.headers.authorization', 'req.headers["x-api-key"]', 'req.headers.cookie'] },
    genReqId: () => randomUUID(),
  });
  const market = new MarketService(config.DATA_MODE, { fetcher: deps.fetcher, now: deps.now });
  const news = new NewsService(config.DATA_MODE, deps.fetcher, deps.now);
  const anthropic = deps.anthropic !== undefined ? deps.anthropic : config.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: config.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 10 * 60_000 }) : null;

  // Cihaz başına bellek içi durum (alarmlar, push token)
  const budget = new DailyBudget(config.ASSISTANT_DAILY_REQUESTS, config.ASSISTANT_DAILY_TOKENS, deps.now);
  const devices = new Map<string, { alerts: Alert[]; pushToken?: string }>();
  const deviceState = (id: string) => {
    let d = devices.get(id);
    if (!d) {
      if (devices.size > 10_000) devices.delete(devices.keys().next().value as string);
      d = { alerts: [] };
      devices.set(id, d);
    }
    return d;
  };

  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
    hsts: { maxAge: 31536000, includeSubDomains: true },
  });
  await app.register(cors, {
    origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['content-type', 'authorization'],
    maxAge: 600,
  });
  await app.register(compress, { global: true, threshold: 1024, encodings: ['br', 'gzip'] });
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_MAX,
    timeWindow: 60_000,
    // Geçerli cihaz jetonu varsa cihaz, yoksa istemci IP'si (uç noktadan bağımsız: tüm API tek kova)
    keyGenerator: (req) => rateKey(req),
    errorResponseBuilder: (_req, ctx) => ({ statusCode: 429, error: 'rate_limited', retryAfterMs: ctx.ttl }),
  });

  /**
   * Kimlik: Authorization başlığı varsa GEÇERLİ olmalı (geçersiz jeton anonime düşmez → 401).
   * Başlık yoksa: REQUIRE_AUTH ise 401, değilse anonim (null).
   */
  const identify = (req: FastifyRequest): string | null => {
    const auth = req.headers.authorization;
    if (auth !== undefined) {
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : undefined;
      const v = config.AUTH_SECRET ? verifyDeviceToken(config.AUTH_SECRET, token, (deps.now ?? Date.now)()) : null;
      if (!v) throw new HttpError(401, 'invalid_token');
      return v.deviceId;
    }
    if (config.REQUIRE_AUTH) throw new HttpError(401, 'unauthorized');
    return null;
  };
  /** Cihaza bağlı durum (alarmlar, push) için geçerli jeton zorunlu. */
  const requireDevice = (req: FastifyRequest): string => {
    if (!config.AUTH_SECRET) throw new HttpError(503, 'device_auth_disabled');
    const id = identify(req);
    if (!id) throw new HttpError(401, 'unauthorized');
    return id;
  };
  function rateKey(req: FastifyRequest): string {
    const auth = req.headers.authorization;
    if (config.AUTH_SECRET && auth?.startsWith('Bearer ')) {
      const v = verifyDeviceToken(config.AUTH_SECRET, auth.slice(7), (deps.now ?? Date.now)());
      if (v) return `d:${v.deviceId}`;
    }
    return `ip:${req.ip}`;
  }

  app.addHook('onRequest', async (req) => {
    if (req.url.startsWith('/api/') && !req.url.startsWith('/api/health') && !req.url.startsWith('/api/device/register')) identify(req);
  });

  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof HttpError) return reply.status(err.status).send({ error: err.code, issues: (err as any).issues });
    if (err.statusCode === 429) return reply.status(429).send(err);
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ error: err.code === 'FST_ERR_CTP_BODY_TOO_LARGE' ? 'payload_too_large' : 'bad_request' });
    if (err.message === 'invalid_symbol') return reply.status(400).send({ error: 'invalid_symbol' });
    req.log.error({ err: { name: err.name, message: err.message } }, 'request failed');
    return reply.status(502).send({ error: 'upstream_unavailable' });
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: 'not_found' }));

  app.get('/api/health', async () => ({ ok: true, mode: config.DATA_MODE, assistant: !!anthropic, authRequired: config.REQUIRE_AUTH }));

  app.post('/api/device/register', { config: { rateLimit: { max: 3, timeWindow: 3_600_000, keyGenerator: (req: FastifyRequest) => `reg:${req.ip}` } } }, async (_req, reply) => {
    if (!config.AUTH_SECRET) return reply.status(404).send({ error: 'auth_disabled' });
    return issueDeviceToken(config.AUTH_SECRET, (deps.now ?? Date.now)());
  });

  app.get('/api/catalog', async (_req, reply) => {
    reply.header('cache-control', 'public, max-age=3600');
    return { assets: CATALOG };
  });

  app.get('/api/search', async (req) => {
    const q = parse(S.SearchQuery, req.query);
    return { assets: searchCatalog(q.q).filter((a) => !q.category || a.category === q.category) };
  });

  app.get('/api/quotes', async (req, reply) => {
    const { symbols } = parse(S.QuotesQuery, req.query);
    reply.header('cache-control', 'private, max-age=5');
    return market.quotes(symbols);
  });

  app.get('/api/history', async (req, reply) => {
    const q = parse(S.HistoryQuery, req.query);
    reply.header('cache-control', 'private, max-age=30');
    return market.history(q.symbol, q.range);
  });

  app.get('/api/analysis', async (req) => {
    const q = parse(S.HistoryQuery.extend({ range: S.RangeSchema.default('1y') }), req.query);
    return analyze(market, q.symbol, q.range);
  });

  app.get('/api/news', async (req) => {
    const q = parse(S.NewsQuery, req.query);
    return { items: q.symbol ? await news.forSymbol(q.symbol, q.limit) : await news.general(q.limit) };
  });

  app.post('/api/risk/portfolio', async (req) => portfolioRisk(market, parse(S.PortfolioBody, req.body)));

  app.post('/api/risk/pretrade', async (req) => {
    const b = parse(S.PretradeBody, req.body);
    try {
      return await pretrade(market, b);
    } catch (e) {
      if ((e as Error).message === 'price_unavailable') throw new HttpError(502, 'price_unavailable');
      throw e;
    }
  });

  // Alarmlar
  app.get('/api/alerts', async (req) => ({ alerts: deviceState(requireDevice(req)).alerts }));
  app.post('/api/alerts', async (req, reply) => {
    const b = parse(S.AlertBody, req.body);
    if (b.kind !== 'portfolio_drawdown' && !b.symbol) throw new HttpError(400, 'symbol_required');
    const d = deviceState(requireDevice(req));
    if (d.alerts.length >= 100) throw new HttpError(400, 'too_many_alerts');
    const alert: Alert = { id: randomUUID(), kind: b.kind, symbol: b.symbol, threshold: b.threshold, once: b.once, cooldownMs: b.cooldownMs, active: true };
    d.alerts.push(alert);
    return reply.status(201).send(alert);
  });
  app.delete('/api/alerts/:id', async (req, reply) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const d = deviceState(requireDevice(req));
    const before = d.alerts.length;
    d.alerts = d.alerts.filter((a) => a.id !== id);
    return reply.status(d.alerts.length < before ? 204 : 404).send();
  });
  app.post('/api/alerts/evaluate', async (req) => {
    const b = parse(z.object({ portfolioDrawdownPct: z.number().min(0).max(100).optional() }), req.body ?? {});
    const d = deviceState(requireDevice(req));
    const syms = alertSymbols(d.alerts);
    const batch = syms.length ? await market.quotes(syms) : { quotes: [], errors: [] };
    const prices = Object.fromEntries(batch.quotes.map((q) => [q.symbol, { price: q.price, changePct: q.changePct }]));
    const rsiMap: Record<string, number> = {};
    for (const s of new Set(d.alerts.filter((a) => a.kind.startsWith('rsi') && a.symbol).map((a) => a.symbol as string))) {
      const h = await market.history(s, '3mo');
      const r = rsi(h.candles.map((c) => c.c), 14);
      const v = r[r.length - 1];
      if (v != null) rsiMap[s] = v;
    }
    const res = evaluateAlerts(d.alerts, { now: (deps.now ?? Date.now)(), prices, rsi: rsiMap, portfolioDrawdownPct: b.portfolioDrawdownPct });
    d.alerts = res.alerts;
    return { triggered: res.triggered, pushSent: false };
  });

  app.post('/api/push/register', async (req, reply) => {
    const b = parse(S.PushBody, req.body);
    deviceState(requireDevice(req)).pushToken = b.token;
    // Gerçek gönderim Expo push servisi gerektirir (ENGEL, bkz. RAPOR.md)
    return reply.status(202).send({ registered: true, delivery: 'not_configured' });
  });

  // AI asistan (SSE)
  app.post('/api/assistant/chat', { config: { rateLimit: { max: config.ASSISTANT_RATE_LIMIT_MAX, timeWindow: 60_000 } } }, async (req: FastifyRequest, reply: FastifyReply) => {
    const body = parse(S.ChatBody, req.body);
    if (!anthropic) return reply.status(503).send({ error: 'assistant_unavailable', message: 'AI assistant is not configured on this server (ANTHROPIC_API_KEY missing).' });
    const budgetKey = rateKey(req);
    const allowed = budget.tryStart(budgetKey);
    if (!allowed.ok) return reply.status(429).send({ error: 'assistant_budget_exceeded', reason: allowed.reason });
    const ctrl = new AbortController();
    // İstemci bağlantıyı yanıt bitmeden kapatırsa iptal et. (req 'close' gövde okununca tetiklenir → kullanılmaz.)
    reply.raw.on('close', () => {
      if (!reply.raw.writableFinished) ctrl.abort();
    });
    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      ...Object.fromEntries(Object.entries(reply.getHeaders()).map(([k, v]) => [k, String(v)])),
    });
    for await (const ev of runAssistant({ client: anthropic, market, news, model: config.ASSISTANT_MODEL }, body, ctrl.signal)) {
      if (ev.type === 'done' || ev.type === 'error') {
        const u = ev.usage;
        if (u) budget.addTokens(budgetKey, u.input + u.output + u.cacheWrite);
      }
      if (ev.type === 'error') req.log.warn({ code: ev.code }, 'assistant error');
      if (ctrl.signal.aborted) continue;
      const { usage: _u, ...pub } = ev as AssistantEvent & { usage?: unknown };
      reply.raw.write(`data: ${JSON.stringify(pub)}\n\n`);
    }
    reply.raw.end();
    return reply;
  });

  return app;
}
