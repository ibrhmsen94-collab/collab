import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { mapError, runAssistant } from '../src/ai/assistant';
import { contextLine, SYSTEM_PROMPT } from '../src/ai/prompt';
import { buildTools } from '../src/ai/tools';
import { NewsService } from '../src/news/rss';
import { MarketService } from '../src/providers/market';
import { ChatBody } from '../src/routes/schemas';
import { fakeAnthropic, text, toolStart } from './fake-anthropic';
import { NOW } from './helpers';

const market = new MarketService('mock', { now: () => NOW });
const news = new NewsService('mock', undefined, () => NOW);
const body = ChatBody.parse({ messages: [{ role: 'user', content: 'AAPL nasıl?' }], lang: 'tr', context: { screen: 'asset', symbol: 'aapl' } });

async function collect(client: any) {
  const out = [];
  for await (const e of runAssistant({ client, market, news, model: 'claude-opus-5-5', now: () => new Date(NOW) }, body)) out.push(e);
  return out;
}

describe('asistan isteği', () => {
  it('istenen parametrelerle toolRunner çağrılır', async () => {
    const f = fakeAnthropic([{ events: [text('Merhaba')], message: { stop_reason: 'end_turn' } }]);
    await collect(f.client);
    const p = f.calls[0].params;
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.stream).toBe(true);
    expect(p.max_tokens).toBe(16000);
    expect(p.thinking).toEqual({ type: 'adaptive' });
    expect(p.output_config).toEqual({ effort: 'medium' });
    expect(p.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(p.fallbacks).toBe('default');
    expect(p.system[0]).toEqual({ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } });
    expect(p.tools.map((t: any) => t.name)).toEqual(['get_quotes', 'get_history', 'technical_analysis', 'get_news', 'portfolio_risk', 'pretrade_check', 'compare_assets']);
    // Bağlam sistem isteminde değil, son kullanıcı mesajında (önbellek öneki sabit kalır)
    expect(p.messages[0].content).toMatch(/^\[app context: lang=tr; now=2026-11-27T15:00:00.000Z; currency=EUR; screen=asset; symbol=AAPL\]/);
    expect(f.calls[0].options.signal).toBeUndefined();
  });
  it('sistem istemi sabit ve risk ilkelerini içerir', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(SYSTEM_PROMPT).toMatch(/not personalised investment advice/);
    expect(SYSTEM_PROMPT).toMatch(/Never promise or imply guaranteed returns/);
    expect(SYSTEM_PROMPT).toMatch(/data source and the timestamp/);
    expect(SYSTEM_PROMPT).toMatch(/Default currency is EUR/);
    expect(SYSTEM_PROMPT).toMatch(/English, Turkish or German/);
  });
  it('metin ve araç olaylarını akıtır', async () => {
    const f = fakeAnthropic([
      { events: [toolStart('get_quotes')], message: { stop_reason: 'tool_use', usage: { input_tokens: 7, output_tokens: 2, cache_creation_input_tokens: 4 } } },
      { events: [text('Fiyat '), text('200 USD')], message: { stop_reason: 'end_turn', model: 'claude-opus-5-5', usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 3 } } },
    ]);
    const ev = await collect(f.client);
    expect(ev).toEqual([
      { type: 'tool', name: 'get_quotes' },
      { type: 'text', text: 'Fiyat ' },
      { type: 'text', text: '200 USD' },
      // kullanım tüm araç döngüsü turları boyunca toplanır
      { type: 'done', stopReason: 'end_turn', model: 'claude-opus-5-5', usage: { input: 17, output: 7, cacheRead: 3, cacheWrite: 4 } },
    ]);
  });
  it('refusal ve max_tokens bildirimi', async () => {
    const r = await collect(fakeAnthropic([{ events: [], message: { stop_reason: 'refusal', stop_details: { category: 'cyber' } } }]).client);
    expect(r[0]).toEqual({ type: 'notice', code: 'refusal', detail: 'cyber' });
    const m = await collect(fakeAnthropic([{ events: [text('...')], message: { stop_reason: 'max_tokens' } }]).client);
    expect(m.map((e) => e.type)).toEqual(['text', 'notice', 'done']);
  });
  it('sunucu tarafı yedek model bildirimi', async () => {
    const r = await collect(fakeAnthropic([{ events: [{ type: 'content_block_start', index: 0, content_block: { type: 'fallback', to: { model: 'x' } } }], message: { stop_reason: 'end_turn' } }]).client);
    expect(r[0]).toEqual({ type: 'notice', code: 'fallback', detail: 'x' });
  });
  it('SDK hataları tipli sınıflarla eşlenir', async () => {
    const h = new Headers();
    const cases: [unknown, string, boolean][] = [
      [new Anthropic.AuthenticationError(401, undefined, 'x', h), 'assistant_auth', false],
      [new Anthropic.RateLimitError(429, undefined, 'x', h), 'assistant_rate_limited', true],
      [new Anthropic.BadRequestError(400, undefined, 'x', h), 'assistant_bad_request', false],
      [new Anthropic.NotFoundError(404, undefined, 'x', h), 'assistant_model_not_found', false],
      [new Anthropic.InternalServerError(500, undefined, 'x', h), 'assistant_upstream', true],
      [new Anthropic.APIConnectionTimeoutError(), 'assistant_timeout', true],
      [new Anthropic.APIConnectionError({ message: 'x' }), 'assistant_unreachable', true],
      [new Anthropic.APIUserAbortError(), 'aborted', false], // APIError alt sınıfı: önce yakalanmalı
      [new Error('?'), 'assistant_failed', false],
    ];
    for (const [e, code, retryable] of cases) expect(mapError(e)).toEqual({ code, retryable });
    const ev = await collect(fakeAnthropic(() => { throw new Anthropic.RateLimitError(429, undefined, 'x', h); }).client);
    expect(ev).toEqual([{ type: 'error', code: 'assistant_rate_limited', retryable: true, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }]);
  });
});

describe('asistan araçları', () => {
  const tools = Object.fromEntries(buildTools(market, news).map((t) => [t.name, t]));
  const run = async (name: string, input: unknown) => JSON.parse((await (tools[name] as any).run((tools[name] as any).parse(input))) as string);
  it('get_quotes', async () => {
    const r = await run('get_quotes', { symbols: ['AAPL', 'BTC-USD'] });
    expect(r.quotes).toHaveLength(2);
    expect(r.quotes[0].source).toBe('demo');
  });
  it('technical_analysis kaynak ve zaman döndürür', async () => {
    const r = await run('technical_analysis', { symbol: 'SAP.DE', range: '1y' });
    expect(r).toMatchObject({ symbol: 'SAP.DE', source: 'demo' });
    expect(r.asOf).toMatch(/^2026-11-27/);
    expect(r.rsi14).toBeGreaterThan(0);
  });
  it('get_history 120 noktaya indirger', async () => {
    const r = await run('get_history', { symbol: 'AAPL', range: '1y' });
    expect(r.candles.length).toBeLessThanOrEqual(127);
  });
  it('compare_assets ve pretrade_check', async () => {
    const c = await run('compare_assets', { symbols: ['AAPL', 'MSFT'], range: '1y' });
    expect(Object.keys(c.correlations)).toEqual(['AAPL|MSFT']);
    const p = await run('pretrade_check', { symbol: 'AAPL', side: 'buy', qty: 1, positions: [], cash: 1000, profile: 'balanced' });
    expect(p.disclaimer).toMatch(/Not investment advice/);
  });
  it('geçersiz araç girdisi şema doğrulamasında reddedilir', async () => {
    await expect(run('get_history', { symbol: 'ZZZ', range: 'bad' })).rejects.toThrow();
    await expect(run('get_quotes', { symbols: ['../x'] })).rejects.toThrow();
  });
  it('küçük harf sembol normalize edilir', async () => {
    const r = await run('pretrade_check', { symbol: 'aapl', side: 'sell', qty: 1, positions: [{ symbol: 'aapl', qty: 2, avgPrice: 100 }], cash: 0, profile: 'balanced' });
    expect(r.symbol).toBe('AAPL');
    expect(r.allowed).toBe(true);
  });
  it('bağlam satırı portföyü kısaltır', () => {
    const l = contextLine('de', { portfolio: { big: 'x'.repeat(5000) } }, new Date(NOW));
    expect(l.length).toBeLessThan(3200);
    expect(l).toMatch(/lang=de/);
  });
});
