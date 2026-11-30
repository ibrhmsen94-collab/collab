import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { alignByDay, dayKey, maxDrawdown, returnCorrelation, returns, volatility } from '../../../shared/indicators';
import { RANGE_SPEC } from '../../../shared/mock-market';
import { RANGES } from '../../../shared/types';
import type { MarketService } from '../providers/market';
import type { NewsService } from '../news/rss';
import { analyze } from '../services/analysis';
import { portfolioRisk, pretrade } from '../services/portfolio';
import { ProfileSchema, RangeSchema } from '../routes/schemas';

// Araç şemaları JSON Schema'ya çevrilir: dönüşüm (transform) yerine düz regex, normalizasyon run içinde.
const SymbolSchema = z.string().regex(/^[A-Za-z0-9^][A-Za-z0-9^=.\-]{0,19}$/).describe('Ticker, e.g. AAPL, THYAO.IS, ^GSPC, BTC-USD, EURUSD');
const PositionSchema = z.object({
  symbol: SymbolSchema,
  qty: z.number().positive(),
  avgPrice: z.number().nonnegative(),
  stopLoss: z.number().positive().optional(),
  takeProfit: z.number().positive().optional(),
});
const up = (s: string) => s.toUpperCase();
const normPortfolio = <T extends { positions: { symbol: string }[] }>(x: T): T => ({ ...x, positions: x.positions.map((p) => ({ ...p, symbol: up(p.symbol) })) });

/** Araç hatası modele düz metin olarak döner; iç ayrıntı sızdırılmaz. */
const safe = <T>(fn: (x: T) => Promise<unknown>) => async (x: T) => {
  try {
    return JSON.stringify(await fn(x));
  } catch (e) {
    return JSON.stringify({ error: (e as Error).message?.slice(0, 100) ?? 'tool_failed' });
  }
};

export function buildTools(market: MarketService, news: NewsService) {
  const portfolioArgs = {
    positions: z.array(PositionSchema).max(50).describe('Open paper positions'),
    cash: z.number().min(0).describe('Cash in EUR'),
    profile: ProfileSchema.describe('Risk profile'),
  };
  return [
    betaZodTool({
      name: 'get_quotes',
      description: 'Latest price, change and change % for up to 20 symbols. Returns source and timestamp per quote.',
      inputSchema: z.object({ symbols: z.array(SymbolSchema).min(1).max(20) }),
      eager_input_streaming: true,
      run: safe(async ({ symbols }: { symbols: string[] }) => market.quotes(symbols)),
    }),
    betaZodTool({
      name: 'get_history',
      description: 'OHLC candles for a symbol. Long ranges are downsampled to at most 120 points.',
      inputSchema: z.object({ symbol: SymbolSchema, range: RangeSchema }),
      eager_input_streaming: true,
      run: safe(async ({ symbol, range }: { symbol: string; range: (typeof RANGES)[number] }) => {
        const h = await market.history(symbol, range);
        const step = Math.max(1, Math.ceil(h.candles.length / 120));
        return { ...h, candles: h.candles.filter((_, i) => i % step === 0 || i === h.candles.length - 1) };
      }),
    }),
    betaZodTool({
      name: 'technical_analysis',
      description: 'Indicator summary for a symbol: SMA20/50, RSI14, MACD, Bollinger, ATR14, stochastic, VWAP, support/resistance, volatility, Sharpe, max drawdown, 95% historical VaR.',
      inputSchema: z.object({ symbol: SymbolSchema, range: RangeSchema.default('1y') }),
      eager_input_streaming: true,
      run: safe(async ({ symbol, range }: { symbol: string; range: (typeof RANGES)[number] }) => analyze(market, symbol, range)),
    }),
    betaZodTool({
      name: 'get_news',
      description: 'Recent market headlines with outlet and publication time. Omit symbol for general market news.',
      inputSchema: z.object({ symbol: SymbolSchema.optional(), limit: z.number().int().min(1).max(15).default(8) }),
      eager_input_streaming: true,
      run: safe(async ({ symbol, limit }: { symbol?: string; limit: number }) => (symbol ? news.forSymbol(up(symbol), limit) : news.general(limit))),
    }),
    betaZodTool({
      name: 'portfolio_risk',
      description: 'Values the paper portfolio in EUR and returns P/L, diversification, correlation, volatility, drawdown findings and a 0-100 health score.',
      inputSchema: z.object(portfolioArgs),
      eager_input_streaming: true,
      run: safe(async (x: any) => portfolioRisk(market, normPortfolio(x))),
    }),
    betaZodTool({
      name: 'pretrade_check',
      description: 'Risk check for a hypothetical order: risk % of account, ATR-based stop suggestion, max size by risk, concentration, correlation and leverage findings with levels info/warning/critical.',
      inputSchema: z.object({
        symbol: SymbolSchema,
        side: z.enum(['buy', 'sell']),
        qty: z.number().positive(),
        stopLoss: z.number().positive().optional(),
        takeProfit: z.number().positive().optional(),
        leverage: z.number().min(1).max(100).optional(),
        ...portfolioArgs,
      }),
      eager_input_streaming: true,
      run: safe(async (x: any) => pretrade(market, { ...normPortfolio(x), symbol: up(x.symbol) })),
    }),
    betaZodTool({
      name: 'compare_assets',
      description: 'Compares 2-5 symbols over a range: total return, annualised volatility, max drawdown and pairwise return correlation.',
      inputSchema: z.object({ symbols: z.array(SymbolSchema).min(2).max(5), range: RangeSchema.default('1y') }),
      eager_input_streaming: true,
      run: safe(async ({ symbols, range }: { symbols: string[]; range: (typeof RANGES)[number] }) => {
        const hs = await Promise.all(symbols.map((s) => market.history(s, range)));
        const closes = hs.map((h) => h.candles.map((c) => c.c));
        const ppy = RANGE_SPEC[range].periodsPerYear;
        const correlations: Record<string, number | null> = {};
        // Korelasyon ortak zaman dilimlerine hizalanarak hesaplanır (farklı tatil/işlem saatleri)
        const step = RANGE_SPEC[range].stepMs;
        const key = step < 86_400_000 || step > 86_400_000 ? (t: number) => String(Math.floor(t / step)) : dayKey;
        for (let a = 0; a < hs.length; a++)
          for (let b = a + 1; b < hs.length; b++) {
            const al = alignByDay([hs[a].candles, hs[b].candles], key);
            correlations[`${hs[a].symbol}|${hs[b].symbol}`] = al.keys.length > 2 ? Math.round(returnCorrelation(al.closes[0], al.closes[1]) * 100) / 100 : null;
          }
        return {
          range,
          assets: hs.map((h, i) => ({
            symbol: h.symbol,
            currency: h.currency,
            source: h.source,
            asOf: new Date(h.candles[h.candles.length - 1]?.t ?? 0).toISOString(),
            totalReturnPct: closes[i].length > 1 ? (closes[i][closes[i].length - 1] / closes[i][0] - 1) * 100 : null,
            volatility: volatility(closes[i], ppy),
            maxDrawdown: maxDrawdown(closes[i]).maxDrawdown,
            periods: returns(closes[i]).length,
          })),
          correlations,
        };
      }),
    }),
  ];
}
