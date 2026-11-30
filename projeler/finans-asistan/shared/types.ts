// Sunucu ve uygulamanın ortak kullandığı saf tipler (bağımlılık yok).

export type Category = 'index' | 'stock' | 'bist' | 'crypto' | 'fx' | 'commodity' | 'etf';
export type ProviderId = 'yahoo' | 'coingecko' | 'frankfurter';
export type Range = '1d' | '5d' | '1mo' | '3mo' | '1y' | '5y';
export const RANGES: readonly Range[] = ['1d', '5d', '1mo', '3mo', '1y', '5y'];

export interface Asset {
  symbol: string;
  name: string;
  category: Category;
  currency: string;
  provider: ProviderId;
  /** Sağlayıcıya özgü kimlik (CoinGecko id, döviz çifti "EUR/USD" vb.) */
  providerId?: string;
}

export interface Quote {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  currency: string;
  /** Verinin zamanı (ISO 8601) */
  time: string;
  source: string;
  /** Gecikmeli veya demo veri mi */
  delayed: boolean;
}

export interface Candle {
  /** Unix ms */
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface History {
  symbol: string;
  range: Range;
  currency: string;
  candles: Candle[];
  source: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  symbols: string[];
}

export type Level = 'info' | 'warning' | 'critical';
export type RiskProfile = 'conservative' | 'balanced' | 'aggressive';

export interface Position {
  symbol: string;
  qty: number;
  avgPrice: number;
  category?: Category;
  stopLoss?: number;
  takeProfit?: number;
}
