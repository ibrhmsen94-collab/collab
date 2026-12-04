// Deterministik demo piyasa verisi: aynı sembol + aynı zaman dilimi her zaman aynı değeri üretir.
// Gerçek piyasa verisi DEĞİLDİR.
import { resolveAsset } from './catalog';
import type { Candle, History, NewsItem, Quote, Range } from './types';

const BASE: Record<string, number> = {
  '^GSPC': 6100, '^NDX': 21500, '^DJI': 44000, '^GDAXI': 23500, '^STOXX50E': 5400, '^FTSE': 8900, '^N225': 39000, 'XU100.IS': 10500,
  AAPL: 230, MSFT: 470, NVDA: 140, AMZN: 215, GOOGL: 185, TSLA: 330, META: 640, 'SAP.DE': 260, 'SIE.DE': 215, 'ASML.AS': 690,
  'THYAO.IS': 310, 'GARAN.IS': 130, 'ASELS.IS': 150, 'BIMAS.IS': 520, 'KCHOL.IS': 175, 'AKBNK.IS': 68,
  'BTC-USD': 98000, 'ETH-USD': 3400, 'SOL-USD': 190, 'XRP-USD': 2.3, 'BNB-USD': 690, 'ADA-USD': 0.95,
  EURUSD: 1.08, EURTRY: 38.5, USDTRY: 35.6, EURGBP: 0.84, EURCHF: 0.94, EURJPY: 165, EURHKD: 8.4, EURCAD: 1.5, EURSEK: 11.4, EURNOK: 11.7, EURDKK: 7.46, EURAUD: 1.65, EURPLN: 4.27, EURCNY: 7.8,
  'GC=F': 2650, 'SI=F': 31, 'CL=F': 71, 'BZ=F': 75, 'NG=F': 3.3, 'HG=F': 4.3,
  SPY: 610, QQQ: 525, 'VWCE.DE': 135, 'EUNL.DE': 105,
};

const VOL: Record<string, number> = { crypto: 0.035, bist: 0.02, stock: 0.017, commodity: 0.016, index: 0.01, etf: 0.01, fx: 0.004 };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORIGIN_DAY = 19000; // 2022-01
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

export const RANGE_SPEC: Record<Range, { points: number; stepMs: number; periodsPerYear: number }> = {
  '1d': { points: 78, stepMs: 5 * 60_000, periodsPerYear: 252 * 78 },
  '5d': { points: 130, stepMs: 30 * 60_000, periodsPerYear: 252 * 13 },
  '1mo': { points: 22, stepMs: 86_400_000, periodsPerYear: 252 },
  '3mo': { points: 64, stepMs: 86_400_000, periodsPerYear: 252 },
  '1y': { points: 252, stepMs: 86_400_000, periodsPerYear: 252 },
  '5y': { points: 260, stepMs: 7 * 86_400_000, periodsPerYear: 52 },
};

/**
 * Günlük kapanış dizisi: sembole özgü tohumla üretilen, 'now' gününde biten rastgele yürüyüş.
 * Gün indeksi mutlak olduğu için gün içinde tutarlıdır.
 */
function dailyCloses(symbol: string, endDay: number, days: number): number[] {
  const asset = resolveAsset(symbol);
  const vol = VOL[asset?.category ?? 'stock'] ?? 0.017;
  const base = (BASE[symbol] ?? 50 + (hash(symbol) % 400)) * (0.9 + (hash(symbol + 's') % 20) / 100);
  // Sabit başlangıç gününden itibaren ortalamaya dönen log-yürüyüş: gün indeksi mutlak olduğundan tutarlıdır.
  const origin = Math.min(ORIGIN_DAY, endDay - days + 1);
  const r = rng(hash(symbol));
  const logBase = Math.log(base);
  let lp = logBase;
  const out: number[] = [];
  for (let d = origin; d <= endDay; d++) {
    lp += -0.015 * (lp - logBase) + vol * gauss(r) * 0.9;
    if (d > endDay - days) out.push(Math.exp(lp));
  }
  return out;
}

export function mockHistory(symbol: string, range: Range, now = Date.now()): History {
  const asset = resolveAsset(symbol);
  const spec = RANGE_SPEC[range];
  const day = Math.floor(now / 86_400_000);
  const vol = VOL[asset?.category ?? 'stock'] ?? 0.017;
  let closes: number[];
  let times: number[];
  if (spec.stepMs >= 86_400_000) {
    const per = spec.stepMs / 86_400_000;
    const daily = dailyCloses(symbol, day, spec.points * per);
    closes = daily.filter((_, i) => (daily.length - 1 - i) % per === 0);
    times = closes.map((_, i) => (day - (closes.length - 1 - i) * per) * 86_400_000);
    // Son kapanış = gün içi son fiyat (teklif ile tutarlı)
    const intra = mockHistory(symbol, '1d', now).candles;
    closes[closes.length - 1] = intra[intra.length - 1].c;
  } else {
    const prevClose = dailyCloses(symbol, day - 1, 2)[1];
    const r = rng(hash(symbol + range + day));
    const end = Math.floor(now / spec.stepMs) * spec.stepMs;
    const stepVol = vol / Math.sqrt(spec.points / (range === '5d' ? 5 : 1)) * 0.8;
    let p = range === '5d' ? dailyCloses(symbol, day - 5, 2)[1] : prevClose;
    closes = [];
    for (let i = 0; i < spec.points; i++) {
      p *= Math.exp(stepVol * gauss(r));
      closes.push(p);
    }
    times = closes.map((_, i) => end - (spec.points - 1 - i) * spec.stepMs);
  }
  const r2 = rng(hash(symbol + 'c' + range));
  const candles: Candle[] = closes.map((c, i) => {
    const o = i === 0 ? c * (1 - vol * 0.3 * gauss(r2) * 0.1) : closes[i - 1];
    const spread = Math.abs(gauss(r2)) * vol * 0.4 * c;
    return { t: times[i], o, h: Math.max(o, c) + spread, l: Math.max(0, Math.min(o, c) - spread), c, v: Math.round(1e5 + r2() * 1e6) };
  });
  return { symbol, range, currency: asset?.currency || 'USD', candles, source: 'demo' };
}

export function mockQuote(symbol: string, now = Date.now()): Quote {
  const asset = resolveAsset(symbol);
  const day = Math.floor(now / 86_400_000);
  const prev = dailyCloses(symbol, day - 1, 2)[1];
  const intraday = mockHistory(symbol, '1d', now).candles;
  const price = intraday[intraday.length - 1].c;
  const change = price - prev;
  return {
    symbol,
    price,
    change,
    changePct: (change / prev) * 100,
    currency: asset?.currency || 'USD',
    time: new Date(intraday[intraday.length - 1].t).toISOString(),
    source: 'demo',
    delayed: true,
  };
}

const HEADLINES = [
  ['Central bank holds rates steady, signals data-dependent path', 'Policy makers kept the benchmark rate unchanged and said further moves depend on inflation data.'],
  ['Tech shares mixed as investors weigh earnings outlook', 'Large-cap technology stocks traded unevenly ahead of quarterly results.'],
  ['Oil prices edge higher on supply concerns', 'Crude futures rose after reports of lower inventories.'],
  ['Euro steady against dollar ahead of inflation figures', 'Currency markets were calm before the release of euro-area price data.'],
  ['Bitcoin volatility rises as traders reposition', 'The largest cryptocurrency swung in a wide range during the session.'],
  ['Borsa Istanbul closes higher led by banks', 'Banking shares supported the BIST 100 index.'],
  ['Gold holds near record as investors seek safety', 'Precious metals stayed firm amid geopolitical uncertainty.'],
  ['European stocks open lower after weak factory data', 'Manufacturing surveys pointed to softer activity in the region.'],
];

export function mockNews(symbol?: string, now = Date.now()): NewsItem[] {
  const hour = Math.floor(now / 3_600_000);
  return HEADLINES.map(([title, summary], i) => ({
    id: `demo-${hash((symbol ?? '') + i)}`,
    title: symbol ? `${symbol}: ${title}` : title,
    summary,
    url: 'https://example.com/demo-news',
    source: 'Demo',
    publishedAt: new Date((hour - i * 2) * 3_600_000).toISOString(),
    symbols: symbol ? [symbol] : [],
  }));
}
