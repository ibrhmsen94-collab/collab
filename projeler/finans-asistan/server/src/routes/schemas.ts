import { z } from 'zod';
import { ALERT_KINDS, type AlertKind } from '../../../shared/alerts';
import { CATEGORIES, normalizeSymbol } from '../../../shared/catalog';
import { RANGES, type Category, type Range } from '../../../shared/types';

/** Beyaz liste düzenine uymayan sembol reddedilir; büyük harfe çevrilir. */
export const SymbolSchema = z
  .string()
  .max(20)
  .transform((s, ctx) => {
    const n = normalizeSymbol(s);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'invalid symbol' });
      return z.NEVER;
    }
    return n;
  });

export const RangeSchema = z.enum(RANGES as [Range, ...Range[]]);
export const ProfileSchema = z.enum(['conservative', 'balanced', 'aggressive']);
const money = z.number().finite().nonnegative().max(1e12);

export const PositionSchema = z.object({
  symbol: SymbolSchema,
  qty: z.number().finite().positive().max(1e12),
  avgPrice: money,
  stopLoss: z.number().finite().positive().max(1e12).optional(),
  takeProfit: z.number().finite().positive().max(1e12).optional(),
});

export const QuotesQuery = z.object({
  symbols: z
    .string()
    .max(500)
    .transform((s) => s.split(',').filter(Boolean))
    .pipe(z.array(SymbolSchema).min(1).max(50)),
});

export const HistoryQuery = z.object({ symbol: SymbolSchema, range: RangeSchema.default('1mo') });
export const SearchQuery = z.object({ q: z.string().max(40).default(''), category: z.enum(CATEGORIES as [Category, ...Category[]]).optional() });
export const NewsQuery = z.object({ symbol: SymbolSchema.optional(), limit: z.coerce.number().int().min(1).max(50).default(20) });

export const PortfolioBody = z.object({ positions: z.array(PositionSchema).max(100), cash: money, profile: ProfileSchema.default('balanced') });

export const PretradeBody = PortfolioBody.extend({
  symbol: SymbolSchema,
  side: z.enum(['buy', 'sell']),
  qty: z.number().finite().positive().max(1e12),
  price: z.number().finite().positive().max(1e12).optional(),
  stopLoss: z.number().finite().positive().max(1e12).optional(),
  takeProfit: z.number().finite().positive().max(1e12).optional(),
  leverage: z.number().finite().min(1).max(100).optional(),
});

export const AlertBody = z.object({
  kind: z.enum(ALERT_KINDS as [AlertKind, ...AlertKind[]]),
  symbol: SymbolSchema.optional(),
  threshold: z.number().finite().min(-1e12).max(1e12),
  once: z.boolean().default(false),
  cooldownMs: z.number().int().min(60_000).max(7 * 86_400_000).optional(),
});

export const PushBody = z.object({ token: z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,100}\]$/) });

const ChatMessage = z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) });

export const ChatBody = z.object({
  messages: z.array(ChatMessage).min(1).max(30).refine((m) => m[m.length - 1]?.role === 'user', 'last message must be from user'),
  lang: z.enum(['en', 'tr', 'de']).default('en'),
  context: z
    .object({
      screen: z.string().max(40).optional(),
      symbol: SymbolSchema.optional(),
      riskProfile: ProfileSchema.optional(),
      currency: z.string().regex(/^[A-Z]{3}$/).optional(),
      portfolio: z.object({ positions: z.array(PositionSchema).max(50), cash: money }).optional(),
    })
    .optional(),
});

export type ChatBodyT = z.infer<typeof ChatBody>;
