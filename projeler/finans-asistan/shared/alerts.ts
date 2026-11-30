// Alarm değerlendirici (saf). Sunucu ve uygulamanın arka plan görevi kullanır.
import type { Level } from './types';

export type AlertKind =
  | 'price_above'
  | 'price_below'
  | 'change_pct'
  | 'rsi_above'
  | 'rsi_below'
  | 'stop_loss'
  | 'take_profit'
  | 'portfolio_drawdown';

export const ALERT_KINDS: readonly AlertKind[] = ['price_above', 'price_below', 'change_pct', 'rsi_above', 'rsi_below', 'stop_loss', 'take_profit', 'portfolio_drawdown'];

export interface Alert {
  id: string;
  kind: AlertKind;
  /** portfolio_drawdown için boş */
  symbol?: string;
  /** Eşik: fiyat, yüzde (drawdown: 5 = %5; change_pct işaretli: −5 = %5 düşüş) veya RSI değeri */
  threshold: number;
  /** Tetiklendikten sonra tekrar tetiklenmesi için gereken süre (ms) */
  cooldownMs?: number;
  /** Tek seferlik mi */
  once?: boolean;
  active: boolean;
  lastTriggeredAt?: number;
}

export interface AlertContext {
  now: number;
  prices: Record<string, { price: number; changePct: number }>;
  rsi?: Record<string, number>;
  /** Portföyün zirveden düşüşü, yüzde */
  portfolioDrawdownPct?: number;
}

export interface Triggered {
  alertId: string;
  kind: AlertKind;
  symbol?: string;
  level: Level;
  value: number;
  threshold: number;
}

const LEVEL: Record<AlertKind, Level> = {
  price_above: 'info',
  price_below: 'warning',
  change_pct: 'warning',
  rsi_above: 'info',
  rsi_below: 'info',
  stop_loss: 'critical',
  take_profit: 'info',
  portfolio_drawdown: 'critical',
};

export function evaluateAlert(a: Alert, ctx: AlertContext): Triggered | null {
  if (!a.active) return null;
  if (a.lastTriggeredAt != null && ctx.now - a.lastTriggeredAt < (a.cooldownMs ?? 3_600_000)) return null;
  let value: number | undefined;
  let hit = false;
  const q = a.symbol ? ctx.prices[a.symbol] : undefined;
  switch (a.kind) {
    case 'price_above':
    case 'take_profit':
      if (q) { value = q.price; hit = q.price >= a.threshold; }
      break;
    case 'price_below':
    case 'stop_loss':
      if (q) { value = q.price; hit = q.price <= a.threshold; }
      break;
    case 'change_pct':
      // İşarete göre: +5 → %5 ve üzeri yükseliş, −5 → %5 ve üzeri düşüş. 0 anlamsız → tetiklenmez.
      if (q && a.threshold !== 0) { value = q.changePct; hit = a.threshold > 0 ? q.changePct >= a.threshold : q.changePct <= a.threshold; }
      break;
    case 'rsi_above':
    case 'rsi_below': {
      const r = a.symbol ? ctx.rsi?.[a.symbol] : undefined;
      if (r != null) { value = r; hit = a.kind === 'rsi_above' ? r >= a.threshold : r <= a.threshold; }
      break;
    }
    case 'portfolio_drawdown':
      if (ctx.portfolioDrawdownPct != null) { value = ctx.portfolioDrawdownPct; hit = ctx.portfolioDrawdownPct >= a.threshold; }
      break;
  }
  if (!hit || value == null) return null;
  let level = LEVEL[a.kind];
  if (a.kind === 'change_pct' && Math.abs(value) >= 2 * Math.abs(a.threshold)) level = 'critical';
  return { alertId: a.id, kind: a.kind, symbol: a.symbol, level, value, threshold: a.threshold };
}

/** Tüm alarmları değerlendirir; tetiklenenler için güncellenmiş alarm listesini de döner. */
export function evaluateAlerts(alerts: Alert[], ctx: AlertContext): { triggered: Triggered[]; alerts: Alert[] } {
  const triggered: Triggered[] = [];
  const next = alerts.map((a) => {
    const t = evaluateAlert(a, ctx);
    if (!t) return a;
    triggered.push(t);
    return { ...a, lastTriggeredAt: ctx.now, active: a.once ? false : a.active };
  });
  return { triggered, alerts: next };
}

/** Alarmın gerektirdiği semboller (toplu fiyat sorgusu için). */
export function alertSymbols(alerts: Alert[]): string[] {
  return [...new Set(alerts.filter((a) => a.active && a.symbol).map((a) => a.symbol as string))];
}
