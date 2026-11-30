import { loadQuotesWithFx, portfolioReport, pretradeReport, type PretradeParams } from '../../../shared/portfolio-risk';
import type { Candle, Position, RiskProfile } from '../../../shared/types';
import type { MarketService } from '../providers/market';

export interface PortfolioInput {
  positions: Position[];
  cash: number;
  profile: RiskProfile;
}

async function candles(market: MarketService, symbol: string, range: '1y' | '3mo'): Promise<Candle[]> {
  try {
    return (await market.history(symbol, range)).candles;
  } catch {
    return [];
  }
}

async function histories(market: MarketService, symbols: string[]) {
  const uniq = [...new Set(symbols)];
  const hs = await Promise.all(uniq.map((s) => candles(market, s, '1y')));
  return Object.fromEntries(uniq.map((s, i) => [s, hs[i]]));
}

const fetchQuotes = (market: MarketService) => async (s: string[]) => (await market.quotes(s)).quotes;

/** Portföy değerlemesi (EUR), K/Z, tarihe hizalı korelasyon/volatilite ve sağlık puanı. Kur yoksa kritik bulgu. */
export async function portfolioRisk(market: MarketService, input: PortfolioInput) {
  const symbols = input.positions.map((p) => p.symbol);
  const quotes = await loadQuotesWithFx(symbols, fetchQuotes(market));
  const errors = symbols.filter((s) => !quotes.has(s)).map((symbol) => ({ symbol, error: 'unavailable' }));
  const report = portfolioReport(input.positions, quotes, await histories(market, symbols), input.cash, input.profile);
  return { ...report, errors, asOf: new Date().toISOString() };
}

export type PretradeRequest = PretradeParams;

/** İşlem öncesi kontrol: fiyat, ATR, korelasyon ve kurları kendisi toplar. */
export async function pretrade(market: MarketService, r: PretradeRequest) {
  const symbols = [r.symbol, ...r.positions.map((p) => p.symbol)];
  const quotes = await loadQuotesWithFx(symbols, fetchQuotes(market));
  const hs = r.side === 'buy' ? await histories(market, symbols.slice(0, 16)) : {};
  return pretradeReport(r, quotes, await candles(market, r.symbol, '3mo'), hs);
}
