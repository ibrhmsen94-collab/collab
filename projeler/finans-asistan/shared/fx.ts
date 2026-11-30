import type { Quote } from './types';

/** EUR karşısındaki çift: 1 EUR = x CCY */
export const EUR_PAIRS: Record<string, string> = { USD: 'EURUSD', TRY: 'EURTRY', GBP: 'EURGBP', CHF: 'EURCHF', JPY: 'EURJPY' };

export function fxSymbolsFor(currencies: string[]): string[] {
  return [...new Set(currencies.filter((c) => c !== 'EUR' && EUR_PAIRS[c]).map((c) => EUR_PAIRS[c]))];
}

/** CCY → EUR çevrim çarpanı; bilinmiyorsa null. */
export function toEurFactor(ccy: string, quotes: Map<string, Quote>): number | null {
  if (ccy === 'EUR') return 1;
  const p = EUR_PAIRS[ccy];
  const q = p ? quotes.get(p) : undefined;
  return q && q.price > 0 ? 1 / q.price : null;
}
