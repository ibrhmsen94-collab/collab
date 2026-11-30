import type { Asset, Candle, History, Quote, Range } from '../../../shared/types';
import { safeFetchJson, UpstreamError, type Fetcher } from '../lib/http';
import type { MarketProvider } from './types';

const CCY = /^[A-Z]{3}$/;
const DAYS: Record<Range, number> = { '1d': 7, '5d': 10, '1mo': 31, '3mo': 92, '1y': 366, '5y': 1827 };

function pair(a: Asset): [string, string] {
  const [b, q] = (a.providerId ?? '').split('/');
  if (!CCY.test(b ?? '') || !CCY.test(q ?? '')) throw new UpstreamError('invalid currency pair');
  return [b, q];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** ECB referans kurları (günlük, iş günleri). */
export class FrankfurterProvider implements MarketProvider {
  readonly id = 'frankfurter';
  constructor(private fetcher?: Fetcher, private now: () => number = Date.now) {}

  private async series(base: string, quotes: string[], days: number) {
    const start = iso(new Date(this.now() - days * 86_400_000));
    const url = `https://api.frankfurter.dev/v1/${start}..?base=${base}&symbols=${quotes.join(',')}`;
    const d = await safeFetchJson<{ rates?: Record<string, Record<string, number>> }>(url, { fetcher: this.fetcher });
    return Object.entries(d.rates ?? {}).sort(([x], [y]) => x.localeCompare(y));
  }

  async quotes(assets: Asset[]): Promise<Quote[]> {
    const byBase = new Map<string, Asset[]>();
    for (const a of assets) {
      const [b] = pair(a);
      byBase.set(b, [...(byBase.get(b) ?? []), a]);
    }
    const out: Quote[] = [];
    for (const [base, list] of byBase) {
      const rows = await this.series(base, list.map((a) => pair(a)[1]), 10);
      for (const a of list) {
        const q = pair(a)[1];
        const vals = rows.filter(([, r]) => r[q] != null).map(([date, r]) => ({ date, v: r[q] }));
        if (vals.length < 1) continue;
        const lastV = vals[vals.length - 1];
        const prev = vals.length > 1 ? vals[vals.length - 2].v : lastV.v;
        out.push({ symbol: a.symbol, price: lastV.v, change: lastV.v - prev, changePct: ((lastV.v - prev) / prev) * 100, currency: q, time: `${lastV.date}T16:00:00.000Z`, source: 'ECB via Frankfurter', delayed: true });
      }
    }
    return out;
  }

  async history(asset: Asset, range: Range): Promise<History> {
    const [b, q] = pair(asset);
    const rows = await this.series(b, [q], DAYS[range]);
    const step = range === '5y' ? 5 : 1;
    const closes = rows.filter(([, r]) => r[q] != null).map(([date, r]) => ({ t: Date.parse(`${date}T16:00:00Z`), c: r[q] }));
    const candles: Candle[] = [];
    for (let i = 0; i < closes.length; i += step) {
      const o = i === 0 ? closes[i].c : closes[i - step].c;
      const c = closes[i].c;
      candles.push({ t: closes[i].t, o, h: Math.max(o, c), l: Math.min(o, c), c, v: 0 });
    }
    return { symbol: asset.symbol, range, currency: q, candles, source: 'ECB via Frankfurter' };
  }
}
