import { technicalSummary } from '../../../shared/indicators';
import { RANGE_SPEC } from '../../../shared/mock-market';
import type { Range } from '../../../shared/types';
import type { MarketService } from '../providers/market';

export async function analyze(market: MarketService, symbol: string, range: Range = '1y') {
  const h = await market.history(symbol, range);
  if (h.candles.length < 2) throw new Error('not_enough_data');
  return {
    symbol: h.symbol,
    range,
    currency: h.currency,
    source: h.source,
    asOf: new Date(h.candles[h.candles.length - 1].t).toISOString(),
    points: h.candles.length,
    ...technicalSummary(h.candles, RANGE_SPEC[range].periodsPerYear),
    note: 'Indicators describe past prices only; they do not predict future returns.',
  };
}
