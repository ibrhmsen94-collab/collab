import type { Quote } from './types';

/** EUR karşısındaki çift: 1 EUR = x CCY (ECB/Frankfurter'in yayınladığı başlıca para birimleri). */
export const EUR_PAIRS: Record<string, string> = {
  USD: 'EURUSD', TRY: 'EURTRY', GBP: 'EURGBP', CHF: 'EURCHF', JPY: 'EURJPY', HKD: 'EURHKD', CAD: 'EURCAD',
  SEK: 'EURSEK', NOK: 'EURNOK', DKK: 'EURDKK', AUD: 'EURAUD', PLN: 'EURPLN', CNY: 'EURCNY',
};

/** Alt birimle kote edilen para birimleri (ör. Londra'da GBp = peni): ana birim ve bölen. */
export const MINOR_UNITS: Record<string, { major: string; divisor: number }> = {
  GBp: { major: 'GBP', divisor: 100 },
  GBX: { major: 'GBP', divisor: 100 },
  ZAc: { major: 'ZAR', divisor: 100 },
  ILA: { major: 'ILS', divisor: 100 },
};

const major = (ccy: string) => MINOR_UNITS[ccy]?.major ?? ccy;

export function fxSymbolsFor(currencies: string[]): string[] {
  return [...new Set(currencies.map(major).filter((c) => c !== 'EUR' && EUR_PAIRS[c]).map((c) => EUR_PAIRS[c]))];
}

/** CCY → EUR çevrim çarpanı; kur bilinmiyor/alınamadıysa null (çağıran 1 VARSAYMAMALI). */
export function toEurFactor(ccy: string | undefined, quotes: Map<string, Quote>): number | null {
  if (!ccy) return null;
  const minor = MINOR_UNITS[ccy];
  if (minor) {
    const f = toEurFactor(minor.major, quotes);
    return f == null ? null : f / minor.divisor;
  }
  if (ccy === 'EUR') return 1;
  const p = EUR_PAIRS[ccy];
  const q = p ? quotes.get(p) : undefined;
  return q && q.price > 0 ? 1 / q.price : null;
}
