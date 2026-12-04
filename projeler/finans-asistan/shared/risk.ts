// Risk motoru: işlem öncesi kontrol ve portföy sağlık puanı.
// Hiçbir kontrol zararı önlemeyi garanti etmez; çıktılar karar destek amaçlıdır.
import type { Category, Level, RiskProfile } from './types';

export const RISK_DISCLAIMER =
  'Not investment advice. No check can prevent losses; markets can gap past stop-loss levels and past data does not predict the future.';

export interface ProfileLimits {
  /** İşlem başına hesap riski üst sınırı (oran) */
  maxRiskPerTrade: number;
  /** Tek pozisyonun portföydeki azami ağırlığı */
  maxPositionWeight: number;
  /** Tek kategorinin (ör. kripto) azami ağırlığı */
  maxCategoryWeight: Partial<Record<Category, number>>;
  /** İzin verilen azami kaldıraç; 1 = kaldıraç yok */
  maxLeverage: number;
  /** Uyarı verilen portföy düşüşü */
  drawdownWarn: number;
  drawdownCritical: number;
}

export const PROFILES: Record<RiskProfile, ProfileLimits> = {
  conservative: { maxRiskPerTrade: 0.005, maxPositionWeight: 0.1, maxCategoryWeight: { crypto: 0.05 }, maxLeverage: 1, drawdownWarn: 0.08, drawdownCritical: 0.15 },
  balanced: { maxRiskPerTrade: 0.01, maxPositionWeight: 0.2, maxCategoryWeight: { crypto: 0.15 }, maxLeverage: 1, drawdownWarn: 0.12, drawdownCritical: 0.2 },
  aggressive: { maxRiskPerTrade: 0.02, maxPositionWeight: 0.3, maxCategoryWeight: { crypto: 0.3 }, maxLeverage: 2, drawdownWarn: 0.2, drawdownCritical: 0.3 },
};

export interface Finding {
  code: string;
  level: Level;
  message: string;
  params?: Record<string, number | string>;
}

export interface HoldingValue {
  symbol: string;
  value: number;
  category?: Category;
  hasStop?: boolean;
}

export interface PretradeInput {
  side: 'buy' | 'sell';
  symbol: string;
  category?: Category;
  qty: number;
  price: number;
  /** Toplam hesap değeri (nakit + pozisyonlar), işlem para biriminde */
  accountValue: number;
  cash: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
  /** ATR(14) mutlak değer */
  atr?: number;
  holdings: HoldingValue[];
  /** Mevcut pozisyonlarla getiri korelasyonu: sembol → r */
  correlations?: Record<string, number>;
  /** Satışta eldeki miktar */
  heldQty?: number;
  profile: RiskProfile;
  /** EUR çevrimi yapılamayan semboller (işlem sembolü dahil olabilir): değerleme güvenilmez → kritik */
  fxUnavailable?: string[];
}

const pct = (x: number) => Math.round(x * 1000) / 10;
const rank: Record<Level, number> = { info: 0, warning: 1, critical: 2 };
export const worst = (f: Finding[]): Level => f.reduce<Level>((w, x) => (rank[x.level] > rank[w] ? x.level : w), 'info');

export function pretradeCheck(i: PretradeInput) {
  const L = PROFILES[i.profile];
  const f: Finding[] = [];
  const add = (code: string, level: Level, message: string, params?: Finding['params']) => f.push({ code, level, message, params });
  // Tek kaldıraç modeli: teminat (nakitten çıkan) = qty·price; maruziyet (piyasa riski) = teminat·kaldıraç.
  // Nakit kontrolü teminata; risk, ağırlık ve kategori payı maruziyete göre yapılır.
  const leverage = i.leverage ?? 1;
  const margin = i.qty * i.price;
  const exposure = margin * leverage;

  if (i.fxUnavailable?.length) {
    add('fx_unavailable', 'critical', `No EUR exchange rate for ${i.fxUnavailable.join(', ')}; the order cannot be valued safely.`, { symbols: i.fxUnavailable.join(', ') });
    return { level: 'critical' as Level, allowed: false, findings: f, margin, exposure, notional: exposure, riskAmount: null, riskPct: null, suggestedStop: null, maxQtyByRisk: null, disclaimer: RISK_DISCLAIMER };
  }
  if (!(i.qty > 0) || !(i.price > 0) || !(i.accountValue > 0) || !(leverage >= 1)) {
    add('invalid_input', 'critical', 'Quantity, price and account value must be positive.');
    return { level: 'critical' as Level, allowed: false, findings: f, margin, exposure, notional: exposure, riskAmount: null, riskPct: null, suggestedStop: null, maxQtyByRisk: null, disclaimer: RISK_DISCLAIMER };
  }

  if (leverage > 1) {
    if (leverage > L.maxLeverage) add('leverage_blocked', 'critical', `Leverage ${leverage}x exceeds the ${L.maxLeverage}x limit of your risk profile. Leveraged products can lose more than the stake.`, { leverage, max: L.maxLeverage });
    else add('leverage_warning', 'warning', `Leverage ${leverage}x multiplies losses as well as gains.`, { leverage });
  }

  if (i.side === 'sell') {
    const held = i.heldQty ?? 0;
    if (i.qty > held) add('sell_exceeds_holding', 'critical', 'Selling more than you hold (short selling) is not supported.', { held });
    else add('sell_ok', 'info', 'Selling reduces exposure. Consider tax and fee effects.');
    return finalize(f, margin, exposure, null, null, null, null);
  }

  if (margin > i.cash + 1e-9) add('insufficient_cash', 'critical', 'Not enough cash for this order.', { needed: margin, cash: i.cash });

  // Stop-loss
  const atrV = i.atr && i.atr > 0 ? i.atr : null;
  const suggestedStop = atrV ? Math.max(0, i.price - 2 * atrV) : i.price * 0.92;
  let riskAmount: number | null = null;
  let riskPct: number | null = null;
  if (i.stopLoss == null) {
    add('no_stop', 'warning', `No stop-loss set. A stop around ${suggestedStop.toFixed(2)} (2×ATR) would cap the planned loss; gaps can still exceed it.`, { suggestedStop });
  } else if (i.stopLoss >= i.price) {
    add('stop_above_price', 'critical', 'For a buy, the stop-loss must be below the entry price.');
  } else {
    const dist = i.price - i.stopLoss;
    riskAmount = dist * i.qty * leverage;
    riskPct = riskAmount / i.accountValue;
    if (atrV && dist < atrV) add('stop_too_tight', 'warning', `Stop is closer than 1×ATR (${atrV.toFixed(2)}); normal daily noise may trigger it.`, { atr: atrV });
    if (riskPct > L.maxRiskPerTrade * 2) add('risk_too_high', 'critical', `This trade risks ${pct(riskPct)}% of the account; profile limit is ${pct(L.maxRiskPerTrade)}%.`, { riskPct: pct(riskPct), max: pct(L.maxRiskPerTrade) });
    else if (riskPct > L.maxRiskPerTrade) add('risk_high', 'warning', `This trade risks ${pct(riskPct)}% of the account; profile limit is ${pct(L.maxRiskPerTrade)}%.`, { riskPct: pct(riskPct), max: pct(L.maxRiskPerTrade) });
    else add('risk_ok', 'info', `Planned risk ${pct(riskPct)}% of account if the stop fills at its level.`, { riskPct: pct(riskPct) });
  }
  if (i.takeProfit != null && i.stopLoss != null && i.takeProfit > i.price && i.stopLoss < i.price) {
    const rr = (i.takeProfit - i.price) / (i.price - i.stopLoss);
    if (rr < 1) add('poor_reward_risk', 'warning', `Reward/risk ratio is ${rr.toFixed(2)} (below 1).`, { rr: Math.round(rr * 100) / 100 });
  }
  const stopForSizing = i.stopLoss != null && i.stopLoss < i.price ? i.stopLoss : suggestedStop;
  const perUnit = (i.price - stopForSizing) * leverage;
  const maxQtyByRisk = perUnit > 0 ? Math.floor(((L.maxRiskPerTrade * i.accountValue) / perUnit) * 1e6) / 1e6 : null;

  // Yoğunlaşma
  const existing = i.holdings.find((h) => h.symbol === i.symbol)?.value ?? 0;
  const weight = (existing + exposure) / i.accountValue;
  if (weight > L.maxPositionWeight * 1.5) add('concentration_critical', 'critical', `${i.symbol} would be ${pct(weight)}% of the portfolio (limit ${pct(L.maxPositionWeight)}%).`, { weight: pct(weight), max: pct(L.maxPositionWeight) });
  else if (weight > L.maxPositionWeight) add('concentration', 'warning', `${i.symbol} would be ${pct(weight)}% of the portfolio (limit ${pct(L.maxPositionWeight)}%).`, { weight: pct(weight), max: pct(L.maxPositionWeight) });

  if (i.category) {
    const cap = L.maxCategoryWeight[i.category];
    if (cap != null) {
      const catValue = i.holdings.filter((h) => h.category === i.category).reduce((s, h) => s + h.value, 0) + exposure;
      const cw = catValue / i.accountValue;
      if (cw > cap) add('category_concentration', 'warning', `${i.category} exposure would be ${pct(cw)}% (profile limit ${pct(cap)}%). This asset class is highly volatile.`, { weight: pct(cw), max: pct(cap) });
    }
  }

  // Korelasyon
  for (const [sym, r] of Object.entries(i.correlations ?? {})) {
    if (sym !== i.symbol && r >= 0.8) add('high_correlation', 'warning', `Returns are highly correlated with ${sym} (r=${r.toFixed(2)}); diversification benefit is small.`, { symbol: sym, r: Math.round(r * 100) / 100 });
  }

  return finalize(f, margin, exposure, riskAmount, riskPct, suggestedStop, maxQtyByRisk);
}

function finalize(f: Finding[], margin: number, exposure: number, riskAmount: number | null, riskPct: number | null, suggestedStop: number | null, maxQtyByRisk: number | null) {
  const level = worst(f);
  return { level, allowed: level !== 'critical', findings: f, margin, exposure, notional: exposure, riskAmount, riskPct, suggestedStop, maxQtyByRisk, disclaimer: RISK_DISCLAIMER };
}

export interface HealthInput {
  holdings: HoldingValue[];
  cash: number;
  /** Portföy değer serisi (düşüş ve volatilite için) */
  valueSeries?: number[];
  /** Ortalama ikili getiri korelasyonu */
  avgCorrelation?: number;
  /** Yıllıklandırılmış portföy volatilitesi */
  volatility?: number;
  profile: RiskProfile;
  /** EUR'ya çevrilemeyen (değerlenemeyen) pozisyonlar → kritik bulgu */
  unpriced?: string[];
}

/** 0–100 sağlık puanı ve bulgular. Yüksek puan riskin olmadığı anlamına gelmez. */
export function portfolioHealth(i: HealthInput) {
  const L = PROFILES[i.profile];
  const f: Finding[] = [];
  const invested = i.holdings.reduce((s, h) => s + h.value, 0);
  const total = invested + i.cash;
  const components: Record<string, number> = {};
  if (i.unpriced?.length) f.push({ code: 'fx_unavailable', level: 'critical', message: `No EUR exchange rate for ${i.unpriced.join(', ')}; these positions are excluded from all figures.`, params: { symbols: i.unpriced.join(', ') } });
  if (total <= 0 || invested <= 0) {
    if (f.length) return { score: 0, components, findings: f, level: worst(f), disclaimer: RISK_DISCLAIMER };
    return { score: 100, components, findings: [{ code: 'empty', level: 'info' as Level, message: 'No open positions.' }], level: 'info' as Level, disclaimer: RISK_DISCLAIMER };
  }
  const weights = i.holdings.map((h) => h.value / total);
  const hhi = i.holdings.reduce((s, h) => s + (h.value / invested) ** 2, 0);
  const effN = 1 / hhi;
  components.diversification = Math.min(1, (effN - 1) / 7); // ~8 eşit pozisyon = tam puan
  if (effN < 3) f.push({ code: 'low_diversification', level: 'warning', message: `Effective number of positions is ${effN.toFixed(1)}; losses in one asset weigh heavily.`, params: { effN: Math.round(effN * 10) / 10 } });

  const maxW = Math.max(...weights);
  components.concentration = maxW <= L.maxPositionWeight ? 1 : Math.max(0, 1 - (maxW - L.maxPositionWeight) / L.maxPositionWeight);
  i.holdings.forEach((h, k) => {
    if (weights[k] > L.maxPositionWeight) f.push({ code: 'position_overweight', level: weights[k] > L.maxPositionWeight * 1.5 ? 'critical' : 'warning', message: `${h.symbol} is ${pct(weights[k])}% of the portfolio (limit ${pct(L.maxPositionWeight)}%).`, params: { symbol: h.symbol, weight: pct(weights[k]) } });
  });

  for (const [cat, cap] of Object.entries(L.maxCategoryWeight)) {
    const w = i.holdings.filter((h) => h.category === cat).reduce((s, h) => s + h.value, 0) / total;
    if (w > (cap as number)) f.push({ code: 'category_overweight', level: 'warning', message: `${cat} is ${pct(w)}% of the portfolio (limit ${pct(cap as number)}%).`, params: { category: cat, weight: pct(w) } });
  }

  const corr = i.avgCorrelation ?? 0;
  components.correlation = Math.max(0, Math.min(1, 1 - Math.max(0, corr - 0.3) / 0.6));
  if (corr > 0.7) f.push({ code: 'high_avg_correlation', level: 'warning', message: `Average correlation between positions is ${corr.toFixed(2)}; they tend to fall together.` });

  const vol = i.volatility ?? 0;
  const volCap = i.profile === 'conservative' ? 0.12 : i.profile === 'balanced' ? 0.2 : 0.35;
  components.volatility = vol <= volCap ? 1 : Math.max(0, 1 - (vol - volCap) / volCap);
  if (vol > volCap) f.push({ code: 'high_volatility', level: 'warning', message: `Annualised volatility ${pct(vol)}% is above ${pct(volCap)}% for your profile.` });

  let dd = 0;
  if (i.valueSeries && i.valueSeries.length > 1) {
    const peak = Math.max(...i.valueSeries);
    dd = peak > 0 ? (peak - i.valueSeries[i.valueSeries.length - 1]) / peak : 0;
  }
  components.drawdown = dd <= L.drawdownWarn / 2 ? 1 : Math.max(0, 1 - dd / L.drawdownCritical);
  if (dd >= L.drawdownCritical) f.push({ code: 'drawdown_critical', level: 'critical', message: `Portfolio is ${pct(dd)}% below its peak (critical level ${pct(L.drawdownCritical)}%). Review position sizes.`, params: { dd: pct(dd) } });
  else if (dd >= L.drawdownWarn) f.push({ code: 'drawdown_warning', level: 'warning', message: `Portfolio is ${pct(dd)}% below its peak.`, params: { dd: pct(dd) } });

  const stopCover = i.holdings.filter((h) => h.hasStop).reduce((s, h) => s + h.value, 0) / invested;
  components.stops = stopCover;
  if (stopCover < 0.5) f.push({ code: 'few_stops', level: 'info', message: `${pct(1 - stopCover)}% of invested value has no stop-loss or exit plan.` });

  const cashW = i.cash / total;
  components.cash = Math.min(1, cashW / 0.05);
  if (cashW < 0.02) f.push({ code: 'low_cash', level: 'info', message: 'Cash buffer is below 2%.' });

  const W = { diversification: 0.2, concentration: 0.2, correlation: 0.15, volatility: 0.15, drawdown: 0.15, stops: 0.1, cash: 0.05 };
  const score = Math.round(Object.entries(W).reduce((s, [k, w]) => s + w * (components[k] ?? 0), 0) * 100);
  return { score, components, findings: f, level: worst(f), disclaimer: RISK_DISCLAIMER };
}
