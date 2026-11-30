// Portföy değerleme + risk hesapları (saf). Sunucu ve uygulamanın demo modu aynı kodu kullanır.
// Kur alınamazsa 1 VARSAYILMAZ: pozisyon değerlenmez ve kritik 'fx_unavailable' bulgusu üretilir.
import { resolveAsset } from './catalog';
import { fxSymbolsFor, toEurFactor } from './fx';
import { alignByDay, atr, mean, returnCorrelation, volatility } from './indicators';
import { portfolioHealth, pretradeCheck, type HoldingValue } from './risk';
import type { Candle, Position, Quote, RiskProfile } from './types';

export type QuoteMap = Map<string, Quote>;

/** Teklif para birimi önceliklidir; yoksa katalog/sonek çıkarımı. Bilinmiyorsa ''. */
export const currencyOf = (symbol: string, quotes: QuoteMap) => quotes.get(symbol)?.currency || resolveAsset(symbol)?.currency || '';

/** Gereken kur çiftleri (teklif para birimleri bilindikten sonra tekrar çağrılabilir). */
export function neededFx(symbols: string[], quotes: QuoteMap): string[] {
  return fxSymbolsFor(symbols.map((s) => currencyOf(s, quotes))).filter((p) => !quotes.has(p));
}

/** İki aşamalı yükleme: önce semboller + bilinen kurlar, sonra tekliflerden öğrenilen para birimlerinin kurları. */
export async function loadQuotesWithFx(symbols: string[], fetch: (s: string[]) => Promise<Quote[]>): Promise<QuoteMap> {
  const map: QuoteMap = new Map();
  const first = await fetch([...new Set([...symbols, ...fxSymbolsFor(symbols.map((s) => resolveAsset(s)?.currency ?? ''))])]);
  first.forEach((q) => map.set(q.symbol, q));
  const more = neededFx(symbols, map);
  if (more.length) (await fetch(more)).forEach((q) => map.set(q.symbol, q));
  return map;
}

export interface ValuedRow {
  symbol: string;
  category?: string;
  qty: number;
  currency: string;
  price: number;
  priceTime: string | null;
  fxToEur: number | null;
  valueEur: number | null;
  pnlEur: number | null;
  pnlPct: number | null;
  hasStop: boolean;
  stale: boolean;
}

export function valuePositions(positions: Position[], quotes: QuoteMap) {
  const rows: ValuedRow[] = positions.map((p) => {
    const q = quotes.get(p.symbol);
    const currency = currencyOf(p.symbol, quotes);
    const fx = toEurFactor(currency, quotes);
    const price = q?.price ?? p.avgPrice;
    const value = fx != null ? p.qty * price * fx : null;
    const cost = fx != null ? p.qty * p.avgPrice * fx : null;
    return {
      symbol: p.symbol,
      category: resolveAsset(p.symbol)?.category,
      qty: p.qty,
      currency,
      price,
      priceTime: q?.time ?? null,
      fxToEur: fx,
      valueEur: value,
      pnlEur: value != null && cost != null ? value - cost : null,
      pnlPct: p.avgPrice > 0 ? ((price - p.avgPrice) / p.avgPrice) * 100 : null,
      hasStop: p.stopLoss != null,
      stale: !q,
    };
  });
  const holdings: HoldingValue[] = rows.filter((r) => r.valueEur != null).map((r) => ({ symbol: r.symbol, value: r.valueEur as number, category: r.category as HoldingValue['category'], hasStop: r.hasStop }));
  const unpriced = rows.filter((r) => r.fxToEur == null).map((r) => r.symbol);
  return { rows, holdings, unpriced };
}

/**
 * Portföy değer serisi ve ortalama korelasyon; seriler ortak günlere hizalanır.
 * Değer serisi güncel kurla yaklaşık hesaplanır (kur geçmişi ihmal edilir).
 */
export function portfolioMetrics(positions: Position[], rows: ValuedRow[], histories: Record<string, Candle[]>, cash: number) {
  const priced = positions.map((p, k) => ({ p, row: rows[k], h: histories[p.symbol] ?? [] })).filter((x) => x.row.fxToEur != null && x.h.length > 1);
  const aligned = alignByDay(priced.map((x) => x.h));
  const valueSeries = aligned.keys.length > 1 ? aligned.keys.map((_, i) => priced.reduce((s, x, k) => s + aligned.closes[k][i] * x.p.qty * (x.row.fxToEur as number), cash)) : [];
  const pairs: number[] = [];
  for (let a = 0; a < priced.length; a++)
    for (let b = a + 1; b < priced.length; b++) {
      const al = alignByDay([priced[a].h, priced[b].h]);
      if (al.keys.length > 2) pairs.push(returnCorrelation(al.closes[0], al.closes[1]));
    }
  const avgCorrelation = pairs.length ? mean(pairs) : null;
  const vol = valueSeries.length > 2 ? volatility(valueSeries) : 0;
  return { valueSeries, avgCorrelation, volatility: vol, alignedDays: aligned.keys.length };
}

export function portfolioReport(positions: Position[], quotes: QuoteMap, histories: Record<string, Candle[]>, cash: number, profile: RiskProfile) {
  const { rows, holdings, unpriced } = valuePositions(positions, quotes);
  const m = portfolioMetrics(positions, rows, histories, cash);
  const health = portfolioHealth({ holdings, cash, valueSeries: m.valueSeries, avgCorrelation: m.avgCorrelation ?? 0, volatility: m.volatility, profile, unpriced });
  const invested = holdings.reduce((s, h) => s + h.value, 0);
  return {
    baseCurrency: 'EUR' as const,
    totalValue: invested + cash,
    invested,
    cash,
    pnl: rows.reduce((s, r) => s + (r.pnlEur ?? 0), 0),
    positions: rows,
    unpriced,
    volatility: m.volatility,
    avgCorrelation: m.avgCorrelation,
    valueSeries: m.valueSeries,
    health,
  };
}

export interface PretradeParams {
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price?: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
  positions: Position[];
  cash: number;
  profile: RiskProfile;
}

/** İşlem öncesi kontrol; tüm tutarlar EUR'ya çevrilir. histories: 1 yıllık mumlar (korelasyon), atrCandles: 3 aylık. */
export function pretradeReport(r: PretradeParams, quotes: QuoteMap, atrCandles: Candle[], histories: Record<string, Candle[]>) {
  const asset = resolveAsset(r.symbol);
  if (!asset) throw new Error('invalid_symbol');
  const q = quotes.get(asset.symbol);
  const price = r.price ?? q?.price;
  if (price == null) throw new Error('price_unavailable');
  const currency = currencyOf(asset.symbol, quotes);
  const fx = toEurFactor(currency, quotes);
  const a = atr(atrCandles, 14);
  const atrV = a.length ? a[a.length - 1] ?? undefined : undefined;
  const { holdings, unpriced } = valuePositions(r.positions, quotes);
  const fxUnavailable = [...(fx == null ? [asset.symbol] : []), ...unpriced.filter((s) => s !== asset.symbol)];
  const correlations: Record<string, number> = {};
  if (r.side === 'buy') {
    const target = histories[asset.symbol] ?? [];
    for (const p of r.positions.slice(0, 15)) {
      if (p.symbol === asset.symbol) continue;
      const al = alignByDay([target, histories[p.symbol] ?? []]);
      if (al.keys.length > 20) correlations[p.symbol] = returnCorrelation(al.closes[0], al.closes[1]);
    }
  }
  const f = fx ?? 0;
  const res = pretradeCheck({
    side: r.side,
    symbol: asset.symbol,
    category: asset.category,
    qty: r.qty,
    price: price * f,
    accountValue: holdings.reduce((s, h) => s + h.value, 0) + r.cash,
    cash: r.cash,
    stopLoss: r.stopLoss != null ? r.stopLoss * f : undefined,
    takeProfit: r.takeProfit != null ? r.takeProfit * f : undefined,
    leverage: r.leverage,
    atr: atrV != null ? atrV * f : undefined,
    holdings,
    correlations,
    heldQty: r.positions.filter((p) => p.symbol === asset.symbol).reduce((s, p) => s + p.qty, 0),
    profile: r.profile,
    fxUnavailable,
  });
  return {
    ...res,
    symbol: asset.symbol,
    price,
    currency,
    fxToEur: fx,
    atr: atrV ?? null,
    suggestedStop: res.suggestedStop != null && fx ? res.suggestedStop / fx : null,
    priceTime: q?.time ?? null,
  };
}
