import type { Asset, Candle, History, Quote, Range } from '../../../shared/types';
import { safeFetchJson, UpstreamError, type Fetcher } from '../lib/http';
import { mapLimit, type MarketProvider } from './types';

const INTERVAL: Record<Range, string> = { '1d': '5m', '5d': '30m', '1mo': '1d', '3mo': '1d', '1y': '1d', '5y': '1wk' };

interface ChartResponse {
  chart: {
    result?: {
      meta: { currency?: string; regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number; regularMarketTime?: number };
      timestamp?: number[];
      indicators: { quote: { open: (number | null)[]; high: (number | null)[]; low: (number | null)[]; close: (number | null)[]; volume: (number | null)[] }[] };
    }[];
    error?: { description?: string } | null;
  };
}

export function parseChart(json: ChartResponse, symbol: string, range: Range): History & { meta: { price?: number; prevClose?: number; time?: number } } {
  const r = json.chart?.result?.[0];
  if (!r) throw new UpstreamError(json.chart?.error?.description ? 'symbol not found' : 'empty chart');
  const q = r.indicators.quote[0];
  const candles: Candle[] = [];
  (r.timestamp ?? []).forEach((ts, i) => {
    const c = q.close[i];
    if (c == null) return;
    candles.push({ t: ts * 1000, o: q.open[i] ?? c, h: q.high[i] ?? c, l: q.low[i] ?? c, c, v: q.volume[i] ?? 0 });
  });
  return {
    symbol,
    range,
    currency: r.meta.currency ?? 'USD',
    candles,
    source: 'Yahoo Finance',
    meta: { price: r.meta.regularMarketPrice, prevClose: r.meta.previousClose ?? r.meta.chartPreviousClose, time: r.meta.regularMarketTime },
  };
}

export class YahooProvider implements MarketProvider {
  readonly id = 'yahoo';
  constructor(private fetcher?: Fetcher) {}

  private async chart(symbol: string, range: Range) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${INTERVAL[range]}&includePrePost=false`;
    return parseChart(await safeFetchJson<ChartResponse>(url, { fetcher: this.fetcher }), symbol, range);
  }

  async history(asset: Asset, range: Range): Promise<History> {
    const { meta: _m, ...h } = await this.chart(asset.symbol, range);
    return h;
  }

  async quotes(assets: Asset[]): Promise<Quote[]> {
    const res = await mapLimit(assets, 5, async (a) => {
      const h = await this.chart(a.symbol, '1d');
      const price = h.meta.price ?? h.candles[h.candles.length - 1]?.c;
      const prev = h.meta.prevClose ?? h.candles[0]?.o;
      if (price == null || prev == null) throw new UpstreamError('no price');
      const quote: Quote = {
        symbol: a.symbol,
        price,
        change: price - prev,
        changePct: prev ? ((price - prev) / prev) * 100 : 0,
        currency: h.currency,
        time: new Date((h.meta.time ?? Date.now() / 1000) * 1000).toISOString(),
        source: 'Yahoo Finance',
        delayed: true,
      };
      return quote;
    });
    return res.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  }
}
