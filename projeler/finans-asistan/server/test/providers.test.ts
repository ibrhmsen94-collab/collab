import { describe, expect, it } from 'vitest';
import { findAsset, normalizeSymbol, resolveAsset, searchCatalog } from '../../shared/catalog';
import { mockHistory, mockQuote } from '../../shared/mock-market';
import { assertAllowedUrl, safeFetchText } from '../src/lib/http';
import { CoinGeckoProvider } from '../src/providers/coingecko';
import { FrankfurterProvider } from '../src/providers/frankfurter';
import { MarketService } from '../src/providers/market';
import { YahooProvider } from '../src/providers/yahoo';
import { fakeFetch, NOW } from './helpers';

const yahooChart = {
  chart: {
    result: [{
      meta: { currency: 'USD', regularMarketPrice: 105, chartPreviousClose: 100, regularMarketTime: 1_800_000_000 },
      timestamp: [1, 2, 3],
      indicators: { quote: [{ open: [100, 101, null], high: [102, 103, null], low: [99, 100, null], close: [101, 104, null], volume: [10, 20, null] }] },
    }],
    error: null,
  },
};

describe('sembol doğrulama ve katalog', () => {
  it('beyaz liste düzeni', () => {
    expect(normalizeSymbol(' thyao.is ')).toBe('THYAO.IS');
    expect(normalizeSymbol('^GSPC')).toBe('^GSPC');
    expect(normalizeSymbol('GC=F')).toBe('GC=F');
    for (const bad of ['', 'A/B', '../etc', 'AAPL;rm', 'A'.repeat(21), '<script>', 'a b', '.HIDDEN']) expect(normalizeSymbol(bad)).toBeNull();
  });
  it('bilinmeyen semboller için kategori çıkarımı', () => {
    expect(resolveAsset('ISCTR.IS')).toMatchObject({ category: 'bist', currency: 'TRY', provider: 'yahoo' });
    expect(resolveAsset('BMW.DE')?.currency).toBe('EUR');
    expect(resolveAsset('ZC=F')?.category).toBe('commodity');
    expect(findAsset('BTC-USD')?.provider).toBe('coingecko');
    expect(findAsset('EURUSD')?.provider).toBe('frankfurter');
  });
  it('arama ad ve sembolde çalışır', () => {
    expect(searchCatalog('garanti').map((a) => a.symbol)).toEqual(['GARAN.IS']);
    expect(searchCatalog('')).toEqual([]);
  });
});

describe('mock sağlayıcı', () => {
  it('deterministik', () => {
    expect(mockQuote('AAPL', NOW)).toEqual(mockQuote('AAPL', NOW));
    expect(mockHistory('BTC-USD', '1y', NOW)).toEqual(mockHistory('BTC-USD', '1y', NOW));
    expect(mockQuote('AAPL', NOW).price).not.toBe(mockQuote('MSFT', NOW).price);
  });
  it('aralık başına nokta sayısı ve tutarlılık', () => {
    const counts = (['1d', '5d', '1mo', '3mo', '1y', '5y'] as const).map((r) => mockHistory('AAPL', r, NOW).candles.length);
    expect(counts).toEqual([78, 130, 22, 64, 252, 260]);
    const q = mockQuote('AAPL', NOW);
    const y = mockHistory('AAPL', '1y', NOW).candles;
    expect(y[y.length - 1].c).toBeCloseTo(q.price, 8);
    for (const c of y) expect(c.h).toBeGreaterThanOrEqual(Math.max(c.o, c.c)), expect(c.l).toBeLessThanOrEqual(Math.min(c.o, c.c));
  });
  it('fiyatlar makul aralıkta (ortalamaya dönüş)', () => {
    expect(mockQuote('EURUSD', NOW).price).toBeGreaterThan(0.8);
    expect(mockQuote('EURUSD', NOW).price).toBeLessThan(1.4);
  });
});

describe('SSRF koruması', () => {
  it('yalnız allowlist host ve https', () => {
    expect(() => assertAllowedUrl('https://api.coingecko.com/api/v3/ping')).not.toThrow();
    for (const u of ['http://api.coingecko.com/', 'https://169.254.169.254/latest', 'https://localhost/', 'https://evil.com/', 'https://api.coingecko.com.evil.com/', 'https://user:pw@api.coingecko.com/', 'https://api.coingecko.com:8080/', 'file:///etc/passwd', 'nonsense'])
      expect(() => assertAllowedUrl(u), u).toThrow();
  });
  it('yönlendirme izlenmez, boyut sınırı uygulanır', async () => {
    let opts: RequestInit | undefined;
    const f = (async (_u: URL, o: RequestInit) => { opts = o; return new Response('x'.repeat(50)); }) as unknown as typeof fetch;
    await expect(safeFetchText('https://api.coingecko.com/x', { fetcher: f, maxBytes: 10 })).rejects.toThrow('too large');
    expect(opts?.redirect).toBe('error');
  });
  it('upstream hata kodu', async () => {
    const f = (async () => new Response('', { status: 500 })) as unknown as typeof fetch;
    await expect(safeFetchText('https://api.coingecko.com/x', { fetcher: f })).rejects.toThrow('upstream 500');
  });
});

describe('canlı sağlayıcı ayrıştırıcıları (sahte fetch)', () => {
  it('Yahoo chart', async () => {
    const f = fakeFetch({ '/v8/finance/chart/': yahooChart });
    const y = new YahooProvider(f);
    const [q] = await y.quotes([resolveAsset('THYAO.IS')!]);
    expect(q).toMatchObject({ symbol: 'THYAO.IS', price: 105, change: 5, changePct: 5, source: 'Yahoo Finance' });
    expect(f.calls[0]).toContain('/chart/THYAO.IS?range=1d&interval=5m');
    const h = await y.history(resolveAsset('^GSPC')!, '1y');
    expect(h.candles).toHaveLength(2); // null kapanış atlanır
    expect(f.calls[1]).toContain('%5EGSPC?range=1y&interval=1d');
  });
  it('Yahoo bilinmeyen sembol', async () => {
    const f = fakeFetch({ chart: { chart: { result: null, error: { description: 'No data' } } } });
    await expect(new YahooProvider(f).history(resolveAsset('ZZZZ')!, '1d')).rejects.toThrow('symbol not found');
  });
  it('CoinGecko toplu fiyat tek istek', async () => {
    const f = fakeFetch({ 'simple/price': { bitcoin: { usd: 100, usd_24h_change: 25, last_updated_at: 1_800_000_000 }, ethereum: { usd: 10, usd_24h_change: -50 } } });
    const qs = await new CoinGeckoProvider(f).quotes([findAsset('BTC-USD')!, findAsset('ETH-USD')!]);
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0]).toContain('ids=bitcoin,ethereum');
    expect(qs[0].change).toBeCloseTo(20);
    expect(qs[1].changePct).toBe(-50);
  });
  it('CoinGecko geçmiş', async () => {
    const f = fakeFetch({ market_chart: { prices: [[1, 10], [2, 12], [3, 11]], total_volumes: [[1, 5], [2, 6], [3, 7]] } });
    const h = await new CoinGeckoProvider(f).history(findAsset('BTC-USD')!, '1mo');
    expect(h.candles.map((c) => [c.o, c.c, c.v])).toEqual([[10, 10, 5], [10, 12, 6], [12, 11, 7]]);
    expect(f.calls[0]).toContain('days=30');
  });
  it('Frankfurter: tabana göre gruplanır, değişim önceki iş gününe göre', async () => {
    const f = fakeFetch({ 'base=EUR': { rates: { '2026-11-26': { USD: 1.0, TRY: 40 }, '2026-11-27': { USD: 1.1, TRY: 40 } } }, 'base=USD': { rates: { '2026-11-27': { TRY: 36 } } } });
    const qs = await new FrankfurterProvider(f, () => NOW).quotes([findAsset('EURUSD')!, findAsset('EURTRY')!, findAsset('USDTRY')!]);
    expect(f.calls).toHaveLength(2);
    expect(qs.find((q) => q.symbol === 'EURUSD')?.changePct).toBeCloseTo(10);
    expect(qs.find((q) => q.symbol === 'USDTRY')?.price).toBe(36);
    expect(qs[0].source).toBe('ECB via Frankfurter');
  });
  it('MarketService: önbellek ve kısmi hata', async () => {
    const f = fakeFetch({ 'simple/price': { bitcoin: { usd: 100 } }, '/v8/finance/chart/': yahooChart });
    const m = new MarketService('live', { fetcher: f, now: () => NOW });
    const r = await m.quotes(['BTC-USD', 'AAPL', 'ETH-USD']);
    expect(r.quotes.map((q) => q.symbol).sort()).toEqual(['AAPL', 'BTC-USD']);
    expect(r.errors).toEqual([{ symbol: 'ETH-USD', error: 'unavailable' }]);
    const n = f.calls.length;
    await m.quotes(['BTC-USD', 'AAPL']);
    expect(f.calls.length).toBe(n); // önbellekten
  });
  it('MarketService: aynı geçmiş isteği birleştirilir', async () => {
    const f = fakeFetch({ '/v8/finance/chart/': yahooChart });
    const m = new MarketService('live', { fetcher: f });
    await Promise.all([m.history('AAPL', '1y'), m.history('AAPL', '1y'), m.history('AAPL', '1y')]);
    expect(f.calls).toHaveLength(1);
  });
});
