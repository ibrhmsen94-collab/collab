import { translator } from '../i18n';
import { demoReply } from '../core/demo';
import { ApiClient, streamDemo } from './client';
import { local } from './local';

const NOW = Date.UTC(2026, 10, 27, 15);

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: string[] = [];
  (globalThis as any).fetch = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push(url);
    return handler(url, init);
  });
  return calls;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

describe('ApiClient', () => {
  it('sunucuya ulaşılamazsa demo moduna geçer ve yerel veri döner', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const api = new ApiClient('http://localhost:1', { now: () => NOW });
    const qs = await api.quotes(['AAPL', 'BTC-USD']);
    expect(api.mode).toBe('demo');
    expect(qs.map((q) => q.source)).toEqual(['demo', 'demo']);
  });
  it('sunucu modunda toplu tek istek, önbellek ve birleştirme', async () => {
    const calls = mockFetch((url) => (url.endsWith('/api/health') ? json({ ok: true, assistant: false, authRequired: false }) : json({ quotes: local.quotes(['AAPL', 'MSFT'], NOW).quotes })));
    const api = new ApiClient('http://srv', { now: () => NOW });
    await api.probe(true);
    expect(api.mode).toBe('server');
    const [a, b] = await Promise.all([api.quotes(['MSFT', 'AAPL']), api.quotes(['AAPL', 'MSFT'])]);
    expect(a).toBe(b);
    await api.quotes(['AAPL', 'MSFT']);
    expect(calls.filter((u) => u.includes('/api/quotes'))).toEqual(['http://srv/api/quotes?symbols=AAPL%2CMSFT']);
  });
  it('sunucu 5xx → demo; 4xx → hata fırlatır', async () => {
    mockFetch((url) => (url.endsWith('/api/health') ? json({ ok: true }) : url.includes('history') ? json({}, 502) : json({ error: 'invalid_input' }, 400)));
    const api = new ApiClient('http://srv', { now: () => NOW });
    await api.probe(true);
    await expect(api.news('AAPL')).rejects.toThrow('http_400');
    const h = await api.history('AAPL', '1d');
    expect(h.source).toBe('demo');
    expect(api.mode).toBe('demo');
  });
  it('kimlik doğrulama gerekiyorsa cihaz jetonu alır ve saklar', async () => {
    const saved: string[] = [];
    const seen: (string | undefined)[] = [];
    mockFetch((url, init) => {
      seen.push((init?.headers as Record<string, string>)?.authorization);
      if (url.endsWith('/api/health')) return json({ ok: true, authRequired: true });
      if (url.endsWith('/api/device/register')) return json({ token: 'tok' });
      return json({ quotes: [] });
    });
    const api = new ApiClient('http://srv', { now: () => NOW, loadToken: async () => null, saveToken: async (t) => void saved.push(t) });
    await api.probe(true);
    await api.quotes(['AAPL']);
    expect(saved).toEqual(['tok']);
    expect(seen[seen.length - 1]).toBe('Bearer tok');
  });
  it('geçersiz sunucu adresi ağ isteği yapmaz', async () => {
    const calls = mockFetch(() => json({}));
    const api = new ApiClient('javascript:alert(1)', { now: () => NOW });
    await api.probe(true);
    expect(calls).toHaveLength(0);
    expect(api.mode).toBe('demo');
  });
  it('demo modunda pretrade ve portföy riski yerel hesaplanır', async () => {
    mockFetch(() => Promise.reject(new Error('x')));
    const api = new ApiClient('http://x', { now: () => NOW });
    const r = await api.pretrade({ symbol: 'AAPL', side: 'buy', qty: 1, positions: [], cash: 10_000, profile: 'balanced' });
    expect(r.findings.map((f) => f.code)).toContain('no_stop');
    expect(r.disclaimer).toMatch(/Not investment advice/);
    const p = await api.portfolioRisk([{ symbol: 'AAPL', qty: 10, avgPrice: 200 }], 1000, 'balanced');
    expect(p.health.score).toBeGreaterThanOrEqual(0);
  });
  it('demo modu: bilinmeyen para birimli sembolde kur yok → işlem engellenir', async () => {
    mockFetch(() => Promise.reject(new Error('x')));
    const api = new ApiClient('http://x', { now: () => NOW });
    // mock veri bilinmeyen soneki USD sayar; kuru olmayan para birimi için doğrudan rapor fonksiyonu sınanır
    const r = await api.pretrade({ symbol: 'AAPL', side: 'buy', qty: 1, positions: [{ symbol: 'ABC.XX', qty: 1, avgPrice: 1 }], cash: 10_000, profile: 'balanced' });
    expect(r.fxToEur).not.toBeNull();
    const { pretradeReport } = await import('../../../shared/portfolio-risk');
    const quotes = new Map([['X.HK', { symbol: 'X.HK', price: 10, change: 0, changePct: 0, currency: 'HKD', time: '', source: 'demo', delayed: true }]]);
    const blocked = pretradeReport({ symbol: 'X.HK', side: 'buy', qty: 1, positions: [], cash: 100, profile: 'balanced' }, quotes, [], {});
    expect(blocked.allowed).toBe(false);
    expect(blocked.findings[0].code).toBe('fx_unavailable');
  });
  it('demo sohbet akışı bildirim + metin + bitiş', async () => {
    const ev: string[] = [];
    await new Promise<void>((res) => streamDemo('a b c d e f g h', (e) => { ev.push(e.type); if (e.type === 'done') res(); }, 1));
    expect(ev[0]).toBe('notice');
    expect(ev[ev.length - 1]).toBe('done');
    expect(ev.filter((x) => x === 'text').length).toBeGreaterThan(0);
  });
  it('demo yanıtı risk notu içerir ve sembol verisini kullanır', () => {
    const s = demoReply(translator('tr'), 'tr', { symbol: 'AAPL' }, NOW);
    expect(s).toMatch(/Apple \(AAPL\)/);
    expect(s).toMatch(/Risk notu/);
    expect(demoReply(translator('en'), 'en', undefined)).toMatch(/Risk note/);
  });
});
