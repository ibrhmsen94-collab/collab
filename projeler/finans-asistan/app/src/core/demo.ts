import { findAsset } from '../../../shared/catalog';
import { local } from '../api/local';
import type { ChatContext } from '../api/types';
import type { Lang, T } from '../i18n';
import { fmtPct, fmtPrice } from './format';

/** Demo modu yanıtı: yerel demo veriden hesaplanan özet + risk notu. */
export function demoReply(t: T, lang: Lang, ctx: ChatContext | undefined, now = Date.now()): string {
  if (!ctx?.symbol) return t('demo.general');
  const a = local.analysis(ctx.symbol, '1y', now);
  const q = local.quotes([ctx.symbol], now).quotes[0];
  return t('demo.asset', {
    name: findAsset(ctx.symbol)?.name ?? ctx.symbol,
    symbol: ctx.symbol,
    price: fmtPrice(lang, q?.price, q?.currency),
    change: fmtPct(lang, q?.changePct),
    rsi: a.rsi14 != null ? a.rsi14.toFixed(1) : '–',
    trend: t(`signal.${a.overall}`),
    atr: fmtPct(lang, a.atrPct != null ? a.atrPct * 100 : null, false),
    stop: fmtPct(lang, a.atrPct != null ? a.atrPct * 200 : null, false),
  });
}

export function errorText(t: T, code: string): string {
  if (code === 'assistant_unavailable') return t('ai.err.assistant_unavailable');
  if (code === 'assistant_rate_limited' || code === 'rate_limited' || code === 'http_429') return t('ai.err.rate_limited');
  if (code === 'network') return t('ai.err.network');
  return t('ai.err.generic', { code });
}

