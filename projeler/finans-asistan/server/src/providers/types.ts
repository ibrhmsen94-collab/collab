import type { Asset, History, Quote, Range } from '../../../shared/types';

export interface MarketProvider {
  readonly id: string;
  quotes(assets: Asset[]): Promise<Quote[]>;
  history(asset: Asset, range: Range): Promise<History>;
}

/** Sınırlı eşzamanlılıkla eşleme */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      try {
        out[i] = { status: 'fulfilled', value: await fn(items[i]) };
      } catch (reason) {
        out[i] = { status: 'rejected', reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
