import type { Asset, Candle, History, Quote, Range } from '../../../shared/types';
import { safeFetchJson, UpstreamError, type Fetcher } from '../lib/http';
import type { MarketProvider } from './types';

const DAYS: Record<Range, number> = { '1d': 1, '5d': 5, '1mo': 30, '3mo': 90, '1y': 365, '5y': 1825 };
const ID_RE = /^[a-z0-9-]{1,40}$/;

export class CoinGeckoProvider implements MarketProvider {
  readonly id = 'coingecko';
  constructor(private fetcher?: Fetcher) {}

  async quotes(assets: Asset[]): Promise<Quote[]> {
    const ids = assets.map((a) => a.providerId).filter((x): x is string => !!x && ID_RE.test(x));
    if (!ids.length) return [];
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true`;
    const data = await safeFetchJson<Record<string, { usd?: number; usd_24h_change?: number; last_updated_at?: number }>>(url, { fetcher: this.fetcher });
    return assets.flatMap((a) => {
      const d = a.providerId ? data[a.providerId] : undefined;
      if (!d || d.usd == null) return [];
      const pct = d.usd_24h_change ?? 0;
      const prev = d.usd / (1 + pct / 100);
      return [{
        symbol: a.symbol,
        price: d.usd,
        change: d.usd - prev,
        changePct: pct,
        currency: 'USD',
        time: new Date((d.last_updated_at ?? Date.now() / 1000) * 1000).toISOString(),
        source: 'CoinGecko',
        delayed: false,
      }];
    });
  }

  async history(asset: Asset, range: Range): Promise<History> {
    if (!asset.providerId || !ID_RE.test(asset.providerId)) throw new UpstreamError('unknown coin');
    const url = `https://api.coingecko.com/api/v3/coins/${asset.providerId}/market_chart?vs_currency=usd&days=${DAYS[range]}`;
    const d = await safeFetchJson<{ prices?: [number, number][]; total_volumes?: [number, number][] }>(url, { fetcher: this.fetcher });
    const prices = d.prices ?? [];
    let step = 1;
    if (range === '5y') step = 7; // haftalığa indir
    const candles: Candle[] = [];
    for (let i = 0; i < prices.length; i += step) {
      const [t, c] = prices[i];
      const o = i === 0 ? c : prices[i - step]?.[1] ?? c;
      candles.push({ t, o, h: Math.max(o, c), l: Math.min(o, c), c, v: d.total_volumes?.[i]?.[1] ?? 0 });
    }
    return { symbol: asset.symbol, range, currency: 'USD', candles, source: 'CoinGecko' };
  }
}
