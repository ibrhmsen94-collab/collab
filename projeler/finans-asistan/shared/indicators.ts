// Teknik analiz: saf fonksiyonlar. Isınma dönemindeki değerler `null` döner.
import type { Candle } from './types';

export type Series = (number | null)[];

const assertPeriod = (p: number) => {
  if (!Number.isInteger(p) || p < 1) throw new RangeError('period must be a positive integer');
};

export function sma(values: number[], period: number): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** Üssel hareketli ortalama; ilk değer SMA ile tohumlanır. */
export function ema(values: number[], period: number): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((s, v) => s + v, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder RSI. */
export function rsi(values: number[], period = 14): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  gain /= period;
  loss /= period;
  const val = () => (loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss));
  out[period] = val();
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = val();
  }
  return out;
}

export function macd(values: number[], fast = 12, slow = 26, signal = 9) {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line: Series = values.map((_, i) => (f[i] != null && s[i] != null ? (f[i] as number) - (s[i] as number) : null));
  const start = line.findIndex((x) => x != null);
  const sig: Series = new Array(values.length).fill(null);
  if (start >= 0) {
    const e = ema(line.slice(start) as number[], signal);
    e.forEach((v, j) => (sig[start + j] = v));
  }
  const histogram: Series = line.map((m, i) => (m != null && sig[i] != null ? m - (sig[i] as number) : null));
  return { macd: line, signal: sig, histogram };
}

export function bollinger(values: number[], period = 20, mult = 2) {
  const middle = sma(values, period);
  const upper: Series = new Array(values.length).fill(null);
  const lower: Series = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const m = middle[i] as number;
    let v = 0;
    for (let j = i - period + 1; j <= i; j++) v += (values[j] - m) ** 2;
    const sd = Math.sqrt(v / period);
    upper[i] = m + mult * sd;
    lower[i] = m - mult * sd;
  }
  return { middle, upper, lower };
}

export function trueRange(c: Candle[]): number[] {
  return c.map((x, i) => (i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c))));
}

/** Wilder ATR. */
export function atr(c: Candle[], period = 14): Series {
  assertPeriod(period);
  const tr = trueRange(c);
  const out: Series = new Array(c.length).fill(null);
  if (c.length < period) return out;
  let prev = tr.slice(0, period).reduce((s, v) => s + v, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < c.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

export function stochastic(c: Candle[], kPeriod = 14, dPeriod = 3) {
  assertPeriod(kPeriod);
  const k: Series = new Array(c.length).fill(null);
  for (let i = kPeriod - 1; i < c.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      hi = Math.max(hi, c[j].h);
      lo = Math.min(lo, c[j].l);
    }
    k[i] = hi === lo ? 50 : ((c[i].c - lo) / (hi - lo)) * 100;
  }
  const start = kPeriod - 1;
  const d: Series = new Array(c.length).fill(null);
  if (c.length > start) sma(k.slice(start) as number[], dPeriod).forEach((v, j) => (d[start + j] = v));
  return { k, d };
}

/** Kümülatif VWAP (tipik fiyat × hacim). Hacim yoksa tipik fiyat ortalaması. */
export function vwap(c: Candle[]): number[] {
  let pv = 0;
  let vol = 0;
  let tp = 0;
  return c.map((x, i) => {
    const typical = (x.h + x.l + x.c) / 3;
    pv += typical * x.v;
    vol += x.v;
    tp += typical;
    return vol > 0 ? pv / vol : tp / (i + 1);
  });
}

/** Pivot tepe/diplerden destek-direnç seviyeleri; yakın seviyeler (tolerans %) birleştirilir. */
export function supportResistance(c: Candle[], window = 3, tolerance = 0.01) {
  const pivots: { price: number; kind: 'high' | 'low' }[] = [];
  for (let i = window; i < c.length - window; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - window; j <= i + window; j++) {
      if (j === i) continue;
      if (c[j].h >= c[i].h) isHigh = false;
      if (c[j].l <= c[i].l) isLow = false;
    }
    if (isHigh) pivots.push({ price: c[i].h, kind: 'high' });
    if (isLow) pivots.push({ price: c[i].l, kind: 'low' });
  }
  const levels: { price: number; touches: number }[] = [];
  for (const p of pivots.sort((x, y) => x.price - y.price)) {
    const last = levels[levels.length - 1];
    if (last && Math.abs(p.price - last.price) / last.price <= tolerance) {
      last.price = (last.price * last.touches + p.price) / (last.touches + 1);
      last.touches++;
    } else levels.push({ price: p.price, touches: 1 });
  }
  const close = c.length ? c[c.length - 1].c : 0;
  return {
    support: levels.filter((l) => l.price < close).sort((x, y) => y.price - x.price).slice(0, 3),
    resistance: levels.filter((l) => l.price > close).sort((x, y) => x.price - y.price).slice(0, 3),
  };
}

export function returns(values: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < values.length; i++) r.push(values[i - 1] === 0 ? 0 : values[i] / values[i - 1] - 1);
  return r;
}

export function logReturns(values: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < values.length; i++) r.push(Math.log(values[i] / values[i - 1]));
  return r;
}

export function mean(x: number[]): number {
  return x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0;
}

/** Örneklem standart sapması (n-1). */
export function stdev(x: number[]): number {
  if (x.length < 2) return 0;
  const m = mean(x);
  return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1));
}

/** Yıllıklandırılmış volatilite (log getirilerin standart sapması). */
export function volatility(values: number[], periodsPerYear = 252): number {
  return stdev(logReturns(values)) * Math.sqrt(periodsPerYear);
}

/** Yıllıklandırılmış Sharpe oranı. rf: yıllık risksiz getiri. */
export function sharpe(values: number[], rf = 0, periodsPerYear = 252): number {
  const r = returns(values).map((x) => x - rf / periodsPerYear);
  const sd = stdev(r);
  return sd === 0 ? 0 : (mean(r) / sd) * Math.sqrt(periodsPerYear);
}

/** Maksimum düşüş (pozitif oran, ör. 0.25 = %25). */
export function maxDrawdown(values: number[]) {
  let peak = -Infinity;
  let peakIdx = 0;
  let best = { maxDrawdown: 0, peakIndex: 0, troughIndex: 0 };
  values.forEach((v, i) => {
    if (v > peak) { peak = v; peakIdx = i; }
    const dd = peak > 0 ? (peak - v) / peak : 0;
    if (dd > best.maxDrawdown) best = { maxDrawdown: dd, peakIndex: peakIdx, troughIndex: i };
  });
  return best;
}

/** Mevcut zirveden düşüş oranı. */
export function currentDrawdown(values: number[]): number {
  if (!values.length) return 0;
  const peak = Math.max(...values);
  return peak > 0 ? (peak - values[values.length - 1]) / peak : 0;
}

/** Pearson korelasyonu. Uzunluklar farklıysa sondan hizalanır. */
export function correlation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const x = a.slice(a.length - n);
  const y = b.slice(b.length - n);
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sx += (x[i] - mx) ** 2;
    sy += (y[i] - my) ** 2;
  }
  return sx === 0 || sy === 0 ? 0 : sxy / Math.sqrt(sx * sy);
}

/** Fiyat serilerinin getiri korelasyonu. Girdiler AYNI tarihlere hizalanmış olmalı (bkz. alignByDay). */
export function returnCorrelation(pricesA: number[], pricesB: number[]): number {
  return correlation(returns(pricesA), returns(pricesB));
}

/** UTC gün anahtarı (ör. 2026-11-27). */
export const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Birden çok mum serisini ortak günlerin kesişimine hizalar (tatil/farklı borsa takvimleri).
 * Aynı gün içinde birden çok mum varsa sonuncu (kapanış) alınır. Sonuç: tarih sırasıyla kapanışlar.
 */
export function alignByDay(series: Pick<Candle, 't' | 'c'>[][], key: (t: number) => string = dayKey): { keys: string[]; closes: number[][] } {
  if (!series.length) return { keys: [], closes: [] };
  const maps = series.map((s) => {
    const m = new Map<string, number>();
    for (const x of s) if (Number.isFinite(x.c)) m.set(key(x.t), x.c);
    return m;
  });
  const keys = [...maps[0].keys()].filter((k) => maps.every((m) => m.has(k))).sort();
  return { keys, closes: maps.map((m) => keys.map((k) => m.get(k) as number)) };
}

/** Tarihe göre hizalanmış getiri korelasyonu. */
export function alignedReturnCorrelation(a: Pick<Candle, 't' | 'c'>[], b: Pick<Candle, 't' | 'c'>[]): number {
  const { closes } = alignByDay([a, b]);
  return closes[0].length > 2 ? returnCorrelation(closes[0], closes[1]) : 0;
}

/** Tarihsel VaR: verilen güvende tek dönemlik kayıp oranı (pozitif). */
export function historicalVaR(values: number[], confidence = 0.95): number {
  const r = returns(values).sort((x, y) => x - y);
  if (!r.length) return 0;
  const idx = Math.min(r.length - 1, Math.max(0, Math.floor((1 - confidence) * r.length)));
  return Math.max(0, -r[idx]);
}

const last = (s: Series): number | null => {
  for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return s[i];
  return null;
};

export type Signal = 'bullish' | 'bearish' | 'neutral';

/** Gösterge özeti. Sinyaller yalnızca betimleyicidir, tahmin değildir. */
export function technicalSummary(c: Candle[], periodsPerYear = 252) {
  const closes = c.map((x) => x.c);
  const price = closes[closes.length - 1] ?? 0;
  const s20 = last(sma(closes, 20));
  const s50 = last(sma(closes, 50));
  const r = last(rsi(closes, 14));
  const m = macd(closes);
  const bb = bollinger(closes, 20, 2);
  const a = last(atr(c, 14));
  const st = stochastic(c);
  const sr = supportResistance(c);
  const signals: { name: string; signal: Signal }[] = [];
  if (s20 != null && s50 != null) signals.push({ name: 'sma20_vs_sma50', signal: s20 > s50 ? 'bullish' : s20 < s50 ? 'bearish' : 'neutral' });
  if (r != null) signals.push({ name: 'rsi14', signal: r >= 70 ? 'bearish' : r <= 30 ? 'bullish' : 'neutral' });
  const mh = last(m.histogram);
  if (mh != null) signals.push({ name: 'macd_hist', signal: mh > 0 ? 'bullish' : mh < 0 ? 'bearish' : 'neutral' });
  const score = signals.reduce((s, x) => s + (x.signal === 'bullish' ? 1 : x.signal === 'bearish' ? -1 : 0), 0);
  return {
    price,
    sma20: s20,
    sma50: s50,
    rsi14: r,
    macd: { macd: last(m.macd), signal: last(m.signal), histogram: mh },
    bollinger: { upper: last(bb.upper), middle: last(bb.middle), lower: last(bb.lower) },
    atr14: a,
    atrPct: a != null && price ? a / price : null,
    stochastic: { k: last(st.k), d: last(st.d) },
    vwap: c.length ? vwap(c)[c.length - 1] : null,
    support: sr.support,
    resistance: sr.resistance,
    volatility: volatility(closes, periodsPerYear),
    maxDrawdown: maxDrawdown(closes).maxDrawdown,
    var95: historicalVaR(closes, 0.95),
    sharpe: sharpe(closes, 0, periodsPerYear),
    signals,
    overall: (score > 0 ? 'bullish' : score < 0 ? 'bearish' : 'neutral') as Signal,
  };
}
