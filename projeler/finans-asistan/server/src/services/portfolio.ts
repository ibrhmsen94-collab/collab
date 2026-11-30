import { resolveAsset } from '../../../shared/catalog';
import { atr, mean, returnCorrelation, volatility } from '../../../shared/indicators';
import { portfolioHealth, pretradeCheck, type HoldingValue } from '../../../shared/risk';
import type { Position, Quote, RiskProfile } from '../../../shared/types';
import type { MarketService } from '../providers/market';
import { fxSymbolsFor, toEurFactor } from '../../../shared/fx';

export interface PortfolioInput {
  positions: Position[];
  cash: number;
  profile: RiskProfile;
}

async function loadQuotes(market: MarketService, symbols: string[]) {
  const currencies = symbols.map((s) => resolveAsset(s)?.currency ?? 'USD');
  const batch = await market.quotes([...symbols, ...fxSymbolsFor(currencies)]);
  return { map: new Map<string, Quote>(batch.quotes.map((q) => [q.symbol, q])), errors: batch.errors };
}

async function closes(market: MarketService, symbol: string): Promise<number[]> {
  try {
    return (await market.history(symbol, '1y')).candles.map((c) => c.c);
  } catch {
    return [];
  }
}

/** Portföy değerlemesi (EUR), K/Z, korelasyon, volatilite ve sağlık puanı. */
export async function portfolioRisk(market: MarketService, input: PortfolioInput) {
  const symbols = input.positions.map((p) => p.symbol);
  const { map, errors } = await loadQuotes(market, symbols);
  const rows = input.positions.map((p) => {
    const asset = resolveAsset(p.symbol);
    const q = map.get(p.symbol);
    const ccy = q?.currency ?? asset?.currency ?? 'USD';
    const fx = toEurFactor(ccy, map);
    const price = q?.price ?? p.avgPrice;
    const value = fx != null ? p.qty * price * fx : null;
    const cost = fx != null ? p.qty * p.avgPrice * fx : null;
    return {
      symbol: p.symbol,
      category: asset?.category,
      qty: p.qty,
      currency: ccy,
      price,
      priceTime: q?.time ?? null,
      valueEur: value,
      pnlEur: value != null && cost != null ? value - cost : null,
      pnlPct: p.avgPrice > 0 ? ((price - p.avgPrice) / p.avgPrice) * 100 : null,
      hasStop: p.stopLoss != null,
      stale: !q,
    };
  });
  const holdings: HoldingValue[] = rows.filter((r) => r.valueEur != null).map((r) => ({ symbol: r.symbol, value: r.valueEur as number, category: r.category, hasStop: r.hasStop }));
  const series = await Promise.all(input.positions.map((p) => closes(market, p.symbol)));
  // Portföy değer serisi: güncel kur ile yaklaşık (kur geçmişi ihmal edilir)
  const n = Math.min(...series.map((s) => s.length).filter((x) => x > 0), Infinity);
  let valueSeries: number[] = [];
  if (Number.isFinite(n) && n > 1) {
    valueSeries = Array.from({ length: n }, (_, i) =>
      input.positions.reduce((sum, p, k) => {
        const s = series[k];
        const row = rows[k];
        if (s.length < n || row.valueEur == null) return sum;
        const fx = row.valueEur / (p.qty * row.price || 1);
        return sum + s[s.length - n + i] * p.qty * fx;
      }, input.cash),
    );
  }
  const pairs: number[] = [];
  for (let a = 0; a < series.length; a++) for (let b = a + 1; b < series.length; b++) if (series[a].length > 2 && series[b].length > 2) pairs.push(returnCorrelation(series[a], series[b]));
  const vol = valueSeries.length > 2 ? volatility(valueSeries) : 0;
  const health = portfolioHealth({ holdings, cash: input.cash, valueSeries, avgCorrelation: pairs.length ? mean(pairs) : 0, volatility: vol, profile: input.profile });
  const invested = holdings.reduce((s, h) => s + h.value, 0);
  return {
    baseCurrency: 'EUR',
    totalValue: invested + input.cash,
    invested,
    cash: input.cash,
    pnl: rows.reduce((s, r) => s + (r.pnlEur ?? 0), 0),
    positions: rows,
    volatility: vol,
    avgCorrelation: pairs.length ? mean(pairs) : null,
    health,
    errors,
    asOf: new Date().toISOString(),
  };
}

export interface PretradeRequest extends PortfolioInput {
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price?: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
}

/** İşlem öncesi kontrol: fiyat, ATR ve korelasyonları kendisi toplar; tüm tutarlar EUR'ya çevrilir. */
export async function pretrade(market: MarketService, r: PretradeRequest) {
  const asset = resolveAsset(r.symbol);
  if (!asset) throw new Error('invalid_symbol');
  const { map } = await loadQuotes(market, [r.symbol, ...r.positions.map((p) => p.symbol)]);
  const q = map.get(asset.symbol);
  const price = r.price ?? q?.price;
  if (price == null) throw new Error('price_unavailable');
  const fx = toEurFactor(q?.currency ?? asset.currency, map) ?? 1;
  let atrV: number | undefined;
  try {
    const h = await market.history(asset.symbol, '3mo');
    const s = atr(h.candles, 14);
    atrV = (s[s.length - 1] ?? undefined) as number | undefined;
  } catch {
    atrV = undefined;
  }
  const holdings: HoldingValue[] = r.positions.map((p) => {
    const pq = map.get(p.symbol);
    const pfx = toEurFactor(pq?.currency ?? resolveAsset(p.symbol)?.currency ?? 'USD', map) ?? 1;
    return { symbol: p.symbol, value: p.qty * (pq?.price ?? p.avgPrice) * pfx, category: resolveAsset(p.symbol)?.category, hasStop: p.stopLoss != null };
  });
  const correlations: Record<string, number> = {};
  if (r.side === 'buy') {
    const target = await closes(market, asset.symbol);
    for (const p of r.positions.slice(0, 15)) {
      if (p.symbol === asset.symbol) continue;
      const other = await closes(market, p.symbol);
      if (target.length > 20 && other.length > 20) correlations[p.symbol] = returnCorrelation(target, other);
    }
  }
  const accountValue = holdings.reduce((s, h) => s + h.value, 0) + r.cash;
  const result = pretradeCheck({
    side: r.side,
    symbol: asset.symbol,
    category: asset.category,
    qty: r.qty,
    price: price * fx,
    accountValue,
    cash: r.cash,
    stopLoss: r.stopLoss != null ? r.stopLoss * fx : undefined,
    takeProfit: r.takeProfit != null ? r.takeProfit * fx : undefined,
    leverage: r.leverage,
    atr: atrV != null ? atrV * fx : undefined,
    holdings,
    correlations,
    heldQty: r.positions.filter((p) => p.symbol === asset.symbol).reduce((s, p) => s + p.qty, 0),
    profile: r.profile,
  });
  return {
    ...result,
    symbol: asset.symbol,
    price,
    currency: q?.currency ?? asset.currency,
    fxToEur: fx,
    atr: atrV ?? null,
    suggestedStop: result.suggestedStop != null ? result.suggestedStop / fx : null,
    priceTime: q?.time ?? null,
  };
}

