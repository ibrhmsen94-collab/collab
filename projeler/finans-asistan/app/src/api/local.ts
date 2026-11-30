// Sunucuya ulaşılamadığında kullanılan yerleşik demo uygulaması (sunucu yanıt şekilleriyle aynı).
import { resolveAsset, searchCatalog } from '../../../shared/catalog';
import { toEurFactor, fxSymbolsFor } from '../../../shared/fx';
import { atr, mean, returnCorrelation, technicalSummary, volatility } from '../../../shared/indicators';
import { mockHistory, mockNews, mockQuote, RANGE_SPEC } from '../../../shared/mock-market';
import { portfolioHealth, pretradeCheck, type HoldingValue } from '../../../shared/risk';
import type { History, NewsItem, Position, Quote, Range, RiskProfile } from '../../../shared/types';
import type { Analysis, PortfolioRisk, Pretrade, PretradeRequest } from './types';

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
    const qs = new Map(local.quotes([...syms, ...fxSymbolsFor(syms.map((s) => resolveAsset(s)?.currency ?? 'USD'))], now).quotes.map((q) => [q.symbol, q]));
    const holdings: HoldingValue[] = positions.map((p) => {
      const q = qs.get(p.symbol);
      const fx = toEurFactor(q?.currency ?? 'USD', qs) ?? 1;
      return { symbol: p.symbol, value: p.qty * (q?.price ?? p.avgPrice) * fx, category: resolveAsset(p.symbol)?.category, hasStop: p.stopLoss != null };
    });
    const series = positions.map((p) => mockHistory(p.symbol, '1y', now).candles.map((c) => c.c));
    const n = series.length ? Math.min(...series.map((s) => s.length)) : 0;
    const valueSeries = n > 1 ? Array.from({ length: n }, (_, i) => positions.reduce((s, p, k) => s + series[k][series[k].length - n + i] * p.qty * (holdings[k].value / (p.qty * (qs.get(p.symbol)?.price ?? 1))), cash)) : [];
    const pairs: number[] = [];
    for (let a = 0; a < series.length; a++) for (let b = a + 1; b < series.length; b++) pairs.push(returnCorrelation(series[a], series[b]));
    const vol = valueSeries.length > 2 ? volatility(valueSeries) : 0;
    const avgCorrelation = pairs.length ? mean(pairs) : null;
    return { health: portfolioHealth({ holdings, cash, valueSeries, avgCorrelation: avgCorrelation ?? 0, volatility: vol, profile }), volatility: vol, avgCorrelation, valueSeries };
  },
  pretrade(r: PretradeRequest, now = Date.now()): Pretrade {
    const asset = resolveAsset(r.symbol);
    const syms = [r.symbol, ...r.positions.map((p) => p.symbol)];
    const qs = new Map(local.quotes([...syms, ...fxSymbolsFor(syms.map((s) => resolveAsset(s)?.currency ?? 'USD'))], now).quotes.map((q) => [q.symbol, q]));
    const q = qs.get(r.symbol);
    const price = r.price ?? q?.price ?? 0;
    const fx = toEurFactor(q?.currency ?? asset?.currency ?? 'USD', qs) ?? 1;
    const a = atr(mockHistory(r.symbol, '3mo', now).candles, 14);
    const atrV = a[a.length - 1] ?? undefined;
    const target = mockHistory(r.symbol, '1y', now).candles.map((c) => c.c);
    const correlations: Record<string, number> = {};
    for (const p of r.positions) if (p.symbol !== r.symbol) correlations[p.symbol] = returnCorrelation(target, mockHistory(p.symbol, '1y', now).candles.map((c) => c.c));
    const holdings: HoldingValue[] = r.positions.map((p) => {
      const pq = qs.get(p.symbol);
      return { symbol: p.symbol, value: p.qty * (pq?.price ?? p.avgPrice) * (toEurFactor(pq?.currency ?? 'USD', qs) ?? 1), category: resolveAsset(p.symbol)?.category, hasStop: p.stopLoss != null };
    });
    const res = pretradeCheck({
      side: r.side, symbol: r.symbol, category: asset?.category, qty: r.qty, price: price * fx,
      accountValue: holdings.reduce((s, h) => s + h.value, 0) + r.cash, cash: r.cash,
      stopLoss: r.stopLoss != null ? r.stopLoss * fx : undefined, takeProfit: r.takeProfit != null ? r.takeProfit * fx : undefined,
      leverage: r.leverage, atr: atrV != null ? atrV * fx : undefined, holdings, correlations,
      heldQty: r.positions.filter((p) => p.symbol === r.symbol).reduce((s, p) => s + p.qty, 0), profile: r.profile,
    });
    return { ...res, symbol: r.symbol, price, currency: q?.currency ?? 'USD', fxToEur: fx, atr: atrV ?? null, suggestedStop: res.suggestedStop != null ? res.suggestedStop / fx : null, priceTime: q?.time ?? null };
  },
};
