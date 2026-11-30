// Sunucuya ulaşılamadığında kullanılan yerleşik demo uygulaması.
// Değerleme/risk hesapları sunucuyla AYNI ortak koddan (shared/portfolio-risk) gelir.
import { resolveAsset, searchCatalog } from '../../../shared/catalog';
import { technicalSummary } from '../../../shared/indicators';
import { mockHistory, mockNews, mockQuote, RANGE_SPEC } from '../../../shared/mock-market';
import { fxSymbolsFor } from '../../../shared/fx';
import { portfolioReport, pretradeReport } from '../../../shared/portfolio-risk';
import type { History, NewsItem, Position, Quote, Range, RiskProfile } from '../../../shared/types';
import type { Analysis, PortfolioRisk, Pretrade, PretradeRequest } from './types';

function quoteMap(symbols: string[], now: number): Map<string, Quote> {
  const base = local.quotes(symbols, now).quotes;
  const fx = fxSymbolsFor(base.map((q) => q.currency));
  return new Map([...base, ...local.quotes(fx, now).quotes].map((q) => [q.symbol, q]));
}

export const local = {
  quotes(symbols: string[], now = Date.now()): { quotes: Quote[]; errors: { symbol: string; error: string }[] } {
    const quotes: Quote[] = [];
    const errors: { symbol: string; error: string }[] = [];
    for (const s of symbols) {
      const a = resolveAsset(s);
      if (a) quotes.push(mockQuote(a.symbol, now));
      else errors.push({ symbol: s, error: 'invalid_symbol' });
    }
    return { quotes, errors };
  },
  history(symbol: string, range: Range, now = Date.now()): History {
    return mockHistory(symbol, range, now);
  },
  analysis(symbol: string, range: Range = '1y', now = Date.now()): Analysis {
    const h = mockHistory(symbol, range, now);
    return { symbol, range, currency: h.currency, source: h.source, asOf: new Date(h.candles[h.candles.length - 1].t).toISOString(), points: h.candles.length, ...technicalSummary(h.candles, RANGE_SPEC[range].periodsPerYear), note: 'Indicators describe past prices only; they do not predict future returns.' };
  },
  news(symbol?: string, now = Date.now()): NewsItem[] {
    return mockNews(symbol, now);
  },
  search(q: string) {
    return searchCatalog(q);
  },
  portfolio(positions: Position[], cash: number, profile: RiskProfile, now = Date.now()): PortfolioRisk {
    const syms = positions.map((p) => p.symbol);
    const hs = Object.fromEntries(syms.map((s) => [s, mockHistory(s, '1y', now).candles]));
    return portfolioReport(positions, quoteMap(syms, now), hs, cash, profile);
  },
  pretrade(r: PretradeRequest, now = Date.now()): Pretrade {
    const syms = [r.symbol, ...r.positions.map((p) => p.symbol)];
    const hs = r.side === 'buy' ? Object.fromEntries(syms.map((s) => [s, mockHistory(s, '1y', now).candles])) : {};
    return pretradeReport(r, quoteMap(syms, now), mockHistory(r.symbol, '3mo', now).candles, hs);
  },
};
