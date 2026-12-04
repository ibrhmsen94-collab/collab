import type { Asset, Category } from './types';

/** Sembol beyaz liste düzeni: harf/rakam ve ^ = . - karakterleri, en fazla 20. */
export const SYMBOL_RE = /^[A-Z0-9^][A-Z0-9^=.\-]{0,19}$/;

export function normalizeSymbol(s: string): string | null {
  const u = s.trim().toUpperCase();
  return SYMBOL_RE.test(u) ? u : null;
}

const a = (symbol: string, name: string, category: Category, currency: string, provider: Asset['provider'] = 'yahoo', providerId?: string): Asset =>
  ({ symbol, name, category, currency, provider, providerId });

export const CATALOG: readonly Asset[] = [
  // Endeksler
  a('^GSPC', 'S&P 500', 'index', 'USD'),
  a('^NDX', 'Nasdaq 100', 'index', 'USD'),
  a('^DJI', 'Dow Jones', 'index', 'USD'),
  a('^GDAXI', 'DAX', 'index', 'EUR'),
  a('^STOXX50E', 'Euro Stoxx 50', 'index', 'EUR'),
  a('^FTSE', 'FTSE 100', 'index', 'GBP'),
  a('^N225', 'Nikkei 225', 'index', 'JPY'),
  a('XU100.IS', 'BIST 100', 'index', 'TRY'),
  // Hisseler
  a('AAPL', 'Apple', 'stock', 'USD'),
  a('MSFT', 'Microsoft', 'stock', 'USD'),
  a('NVDA', 'NVIDIA', 'stock', 'USD'),
  a('AMZN', 'Amazon', 'stock', 'USD'),
  a('GOOGL', 'Alphabet', 'stock', 'USD'),
  a('TSLA', 'Tesla', 'stock', 'USD'),
  a('META', 'Meta Platforms', 'stock', 'USD'),
  a('SAP.DE', 'SAP', 'stock', 'EUR'),
  a('SIE.DE', 'Siemens', 'stock', 'EUR'),
  a('ASML.AS', 'ASML', 'stock', 'EUR'),
  // BIST
  a('THYAO.IS', 'Türk Hava Yolları', 'bist', 'TRY'),
  a('GARAN.IS', 'Garanti BBVA', 'bist', 'TRY'),
  a('ASELS.IS', 'Aselsan', 'bist', 'TRY'),
  a('BIMAS.IS', 'BİM', 'bist', 'TRY'),
  a('KCHOL.IS', 'Koç Holding', 'bist', 'TRY'),
  a('AKBNK.IS', 'Akbank', 'bist', 'TRY'),
  // Kripto (CoinGecko)
  a('BTC-USD', 'Bitcoin', 'crypto', 'USD', 'coingecko', 'bitcoin'),
  a('ETH-USD', 'Ethereum', 'crypto', 'USD', 'coingecko', 'ethereum'),
  a('SOL-USD', 'Solana', 'crypto', 'USD', 'coingecko', 'solana'),
  a('XRP-USD', 'XRP', 'crypto', 'USD', 'coingecko', 'ripple'),
  a('BNB-USD', 'BNB', 'crypto', 'USD', 'coingecko', 'binancecoin'),
  a('ADA-USD', 'Cardano', 'crypto', 'USD', 'coingecko', 'cardano'),
  // Döviz (Frankfurter / ECB)
  a('EURUSD', 'EUR/USD', 'fx', 'USD', 'frankfurter', 'EUR/USD'),
  a('EURTRY', 'EUR/TRY', 'fx', 'TRY', 'frankfurter', 'EUR/TRY'),
  a('USDTRY', 'USD/TRY', 'fx', 'TRY', 'frankfurter', 'USD/TRY'),
  a('EURGBP', 'EUR/GBP', 'fx', 'GBP', 'frankfurter', 'EUR/GBP'),
  a('EURCHF', 'EUR/CHF', 'fx', 'CHF', 'frankfurter', 'EUR/CHF'),
  a('EURJPY', 'EUR/JPY', 'fx', 'JPY', 'frankfurter', 'EUR/JPY'),
  a('EURHKD', 'EUR/HKD', 'fx', 'HKD', 'frankfurter', 'EUR/HKD'),
  a('EURCAD', 'EUR/CAD', 'fx', 'CAD', 'frankfurter', 'EUR/CAD'),
  a('EURSEK', 'EUR/SEK', 'fx', 'SEK', 'frankfurter', 'EUR/SEK'),
  a('EURNOK', 'EUR/NOK', 'fx', 'NOK', 'frankfurter', 'EUR/NOK'),
  a('EURDKK', 'EUR/DKK', 'fx', 'DKK', 'frankfurter', 'EUR/DKK'),
  a('EURAUD', 'EUR/AUD', 'fx', 'AUD', 'frankfurter', 'EUR/AUD'),
  a('EURPLN', 'EUR/PLN', 'fx', 'PLN', 'frankfurter', 'EUR/PLN'),
  a('EURCNY', 'EUR/CNY', 'fx', 'CNY', 'frankfurter', 'EUR/CNY'),
  // Emtia vadelileri
  a('GC=F', 'Altın', 'commodity', 'USD'),
  a('SI=F', 'Gümüş', 'commodity', 'USD'),
  a('CL=F', 'Ham Petrol (WTI)', 'commodity', 'USD'),
  a('BZ=F', 'Brent Petrol', 'commodity', 'USD'),
  a('NG=F', 'Doğal Gaz', 'commodity', 'USD'),
  a('HG=F', 'Bakır', 'commodity', 'USD'),
  // ETF
  a('SPY', 'SPDR S&P 500 ETF', 'etf', 'USD'),
  a('QQQ', 'Invesco QQQ', 'etf', 'USD'),
  a('VWCE.DE', 'Vanguard FTSE All-World', 'etf', 'EUR'),
  a('EUNL.DE', 'iShares Core MSCI World', 'etf', 'EUR'),
];

const BY_SYMBOL = new Map(CATALOG.map((x) => [x.symbol, x]));

export function findAsset(symbol: string): Asset | undefined {
  return BY_SYMBOL.get(symbol);
}

/** Yahoo borsa soneki → işlem para birimi. Londra (.L) peni (GBp) ile kote edilir. */
export const SUFFIX_CURRENCY: Record<string, string> = {
  IS: 'TRY', DE: 'EUR', F: 'EUR', PA: 'EUR', AS: 'EUR', MI: 'EUR', MC: 'EUR', BR: 'EUR', LS: 'EUR', VI: 'EUR', HE: 'EUR', IR: 'EUR',
  L: 'GBp', SW: 'CHF', T: 'JPY', HK: 'HKD', TO: 'CAD', V: 'CAD', ST: 'SEK', OL: 'NOK', CO: 'DKK', AX: 'AUD', WA: 'PLN', SS: 'CNY', SZ: 'CNY',
};

/**
 * Katalogda olmayan ama geçerli bir sembol için çıkarım (Yahoo üzerinden).
 * Para birimi bilinmiyorsa '' döner: çağıran teklifteki (quote) para birimini kullanmalı, USD uydurulmaz.
 */
export function resolveAsset(symbol: string): Asset | null {
  const s = normalizeSymbol(symbol);
  if (!s) return null;
  const known = BY_SYMBOL.get(s);
  if (known) return known;
  let category: Category = 'stock';
  let currency = '';
  const suffix = /\.([A-Z]{1,3})$/.exec(s)?.[1];
  if (s.startsWith('^')) category = 'index';
  else if (s.endsWith('=F')) { category = 'commodity'; currency = 'USD'; }
  else if (s.endsWith('-USD')) { category = 'crypto'; currency = 'USD'; }
  else if (s.endsWith('-EUR')) { category = 'crypto'; currency = 'EUR'; }
  else if (suffix) currency = SUFFIX_CURRENCY[suffix] ?? '';
  else if (/^[A-Z]{1,5}$/.test(s)) currency = 'USD'; // soneksiz: ABD borsası
  if (suffix === 'IS') category = 'bist';
  return { symbol: s, name: s, category, currency, provider: 'yahoo' };
}

/** Dil bağımsız karşılaştırma: küçük harf, aksan ve Türkçe ı/İ farkı yok sayılır. */
export const fold = (s: string) => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function searchCatalog(q: string, limit = 20): Asset[] {
  const n = fold(q.trim());
  if (!n) return [];
  return CATALOG.filter((x) => fold(x.symbol).includes(n) || fold(x.name).includes(n)).slice(0, limit);
}

export const CATEGORIES: readonly Category[] = ['index', 'stock', 'bist', 'crypto', 'fx', 'commodity', 'etf'];
