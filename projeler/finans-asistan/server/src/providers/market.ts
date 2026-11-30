import { resolveAsset } from '../../../shared/catalog';
import type { Asset, History, Quote, Range } from '../../../shared/types';
import { TtlLruCache } from '../lib/cache';
import type { Fetcher } from '../lib/http';
import { CoinGeckoProvider } from './coingecko';
import { FrankfurterProvider } from './frankfurter';
import { MockProvider } from './mock';
import type { MarketProvider } from './types';
import { YahooProvider } from './yahoo';

const HISTORY_TTL: Record<Range, number> = { '1d': 60_000, '5d': 120_000, '1mo': 600_000, '3mo': 900_000, '1y': 1_800_000, '5y': 3_600_000 };

export interface QuoteBatch {
  quotes: Quote[];
  errors: { symbol: string; error: string }[];
}

export class MarketService {
  readonly quoteCache = new TtlLruCache<Quote>(1000);
  readonly historyCache = new TtlLruCache<History>(400);
  private providers: Record<Asset['provider'], MarketProvider>;
  private mock: MockProvider;
  private batchInflight = new TtlLruCache<Quote[]>(50);

  constructor(readonly mode: 'mock' | 'live', opts: { fetcher?: Fetcher; now?: () => number } = {}) {
    this.mock = new MockProvider(opts.now);
    this.providers =
      mode === 'live'
        ? { yahoo: new YahooProvider(opts.fetcher), coingecko: new CoinGeckoProvider(opts.fetcher), frankfurter: new FrankfurterProvider(opts.fetcher, opts.now) }
        : { yahoo: this.mock, coingecko: this.mock, frankfurter: this.mock };
  }

  private quoteTtl() {
    return this.mode === 'live' ? 20_000 : 5_000;
  }

  /** Toplu fiyat: önbellekte olmayanlar sağlayıcı başına tek istekle alınır. */
  async quotes(symbols: string[]): Promise<QuoteBatch> {
    const errors: QuoteBatch['errors'] = [];
    const assets: Asset[] = [];
    for (const s of [...new Set(symbols)]) {
      const a = resolveAsset(s);
      if (a) assets.push(a);
      else errors.push({ symbol: s, error: 'invalid_symbol' });
    }
    const found = new Map<string, Quote>();
    const missing: Asset[] = [];
    for (const a of assets) {
      const q = this.quoteCache.get(`q:${a.symbol}`);
      if (q) found.set(a.symbol, q);
      else missing.push(a);
    }
    const groups = new Map<Asset['provider'], Asset[]>();
    for (const a of missing) groups.set(a.provider, [...(groups.get(a.provider) ?? []), a]);
    await Promise.all(
      [...groups].map(async ([pid, list]) => {
        const key = `batch:${pid}:${list.map((a) => a.symbol).sort().join(',')}`;
        try {
          // Aynı toplu istek eşzamanlı gelirse birleştirilir
          const qs = await this.batchInflight.getOrLoad(key, 1000, () => this.providers[pid].quotes(list));
          for (const q of qs) {
            found.set(q.symbol, q);
            this.quoteCache.set(`q:${q.symbol}`, q, this.quoteTtl());
          }
        } catch {
          // sessizce aşağıda hata listesine düşer
        }
      }),
    );
    for (const a of assets) if (!found.has(a.symbol)) errors.push({ symbol: a.symbol, error: 'unavailable' });
    return { quotes: assets.map((a) => found.get(a.symbol)).filter((q): q is Quote => !!q), errors };
  }

  async history(symbol: string, range: Range): Promise<History> {
    const a = resolveAsset(symbol);
    if (!a) throw new Error('invalid_symbol');
    return this.historyCache.getOrLoad(`h:${a.symbol}:${range}`, HISTORY_TTL[range], () => this.providers[a.provider].history(a, range));
  }
}
