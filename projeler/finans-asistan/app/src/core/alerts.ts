// Uygulama tarafı alarm kontrolü: toplu fiyat + RSI + portföy düşüşü → tetiklenenler ve gelen kutusu.
import { evaluateAlerts, type Alert, type Triggered } from '../../../shared/alerts';
import { currentDrawdown, rsi } from '../../../shared/indicators';
import type { History, Quote } from '../../../shared/types';
import { fmtNum, fmtPct, fmtPrice } from './format';
import type { InboxItem } from './storage';
import type { Lang, T } from '../i18n';

export interface AlertDeps {
  quotes: (symbols: string[]) => Promise<Quote[]>;
  history: (symbol: string, range: '3mo') => Promise<History>;
}

export async function checkAlerts(alerts: Alert[], valueHistory: { t: number; v: number }[], deps: AlertDeps, now: number) {
  const active = alerts.filter((a) => a.active);
  const syms = [...new Set(active.filter((a) => a.symbol).map((a) => a.symbol as string))];
  const qs = syms.length ? await deps.quotes(syms) : [];
  const prices = Object.fromEntries(qs.map((q) => [q.symbol, { price: q.price, changePct: q.changePct }]));
  const rsiMap: Record<string, number> = {};
  for (const s of new Set(active.filter((a) => a.kind.startsWith('rsi') && a.symbol).map((a) => a.symbol as string))) {
    try {
      const r = rsi((await deps.history(s, '3mo')).candles.map((c) => c.c), 14);
      const v = r[r.length - 1];
      if (v != null) rsiMap[s] = v;
    } catch {
      /* atla */
    }
  }
  const dd = valueHistory.length > 1 ? currentDrawdown(valueHistory.map((x) => x.v)) * 100 : undefined;
  const currency = Object.fromEntries(qs.map((q) => [q.symbol, q.currency]));
  return { ...evaluateAlerts(alerts, { now, prices, rsi: rsiMap, portfolioDrawdownPct: dd }), currency };
}

export function toInbox(tr: Triggered[], t: T, lang: Lang, now: number, currency: Record<string, string> = {}): InboxItem[] {
  return tr.map((x, i) => {
    const pctKind = x.kind === 'change_pct' || x.kind === 'portfolio_drawdown';
    const rsiKind = x.kind === 'rsi_above' || x.kind === 'rsi_below';
    const f = (v: number) => (pctKind ? fmtPct(lang, v, x.kind === 'change_pct') : rsiKind ? fmtNum(lang, v, 1) : fmtPrice(lang, v, x.symbol ? currency[x.symbol] : undefined));
    const body = x.kind === 'portfolio_drawdown'
      ? t('alert.msgPortfolio', { value: f(x.value), threshold: f(x.threshold) })
      : t('alert.msg', { symbol: x.symbol ?? '', kind: t(`alert.kind.${x.kind}`), threshold: f(x.threshold), value: f(x.value) });
    return { id: `${x.alertId}-${now}-${i}`, time: now, level: x.level, title: t(`notif.title.${x.level}`), body, symbol: x.symbol, read: false };
  });
}
