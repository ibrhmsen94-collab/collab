import { describe, expect, it } from 'vitest';
import { alertSymbols, evaluateAlert, evaluateAlerts, type Alert } from '../../shared/alerts';

const ctx = { now: 10_000_000, prices: { AAPL: { price: 200, changePct: -6 }, BTC: { price: 50_000, changePct: 2 } }, rsi: { AAPL: 25 }, portfolioDrawdownPct: 12 };
const al = (p: Partial<Alert>): Alert => ({ id: 'x', kind: 'price_above', symbol: 'AAPL', threshold: 0, active: true, ...p });

describe('alarm değerlendirici', () => {
  it.each([
    ['price_above', 190, true], ['price_above', 210, false],
    ['price_below', 210, true], ['price_below', 190, false],
    ['change_pct', 5, false], ['change_pct', -5, true], ['change_pct', -7, false],
    ['rsi_below', 30, true], ['rsi_above', 70, false],
    ['stop_loss', 205, true], ['take_profit', 250, false],
  ] as const)('%s eşik %d → %s', (kind, threshold, hit) => {
    expect(!!evaluateAlert(al({ kind, threshold }), ctx)).toBe(hit);
  });
  it('portföy düşüşü', () => {
    expect(evaluateAlert(al({ kind: 'portfolio_drawdown', symbol: undefined, threshold: 10 }), ctx)?.level).toBe('critical');
    expect(evaluateAlert(al({ kind: 'portfolio_drawdown', symbol: undefined, threshold: 15 }), ctx)).toBeNull();
  });
  it('seviyeler: stop-loss kritik, değişim 2× eşikte kritik', () => {
    expect(evaluateAlert(al({ kind: 'stop_loss', threshold: 205 }), ctx)?.level).toBe('critical');
    expect(evaluateAlert(al({ kind: 'change_pct', threshold: -3 }), ctx)?.level).toBe('critical');
    expect(evaluateAlert(al({ kind: 'change_pct', threshold: -5 }), ctx)?.level).toBe('warning');
  });
  it('change_pct işarete göre: pozitif eşik yükseliş, negatif eşik düşüş, 0 tetiklenmez', () => {
    expect(evaluateAlert(al({ kind: 'change_pct', symbol: 'BTC', threshold: 2 }), ctx)).not.toBeNull();
    expect(evaluateAlert(al({ kind: 'change_pct', symbol: 'BTC', threshold: -2 }), ctx)).toBeNull();
    expect(evaluateAlert(al({ kind: 'change_pct', threshold: 6 }), ctx)).toBeNull(); // −%6 düşüş, yükseliş alarmı tetiklenmez
    expect(evaluateAlert(al({ kind: 'change_pct', threshold: 0 }), ctx)).toBeNull();
  });
  it('fiyat yoksa tetiklenmez; pasif alarm tetiklenmez', () => {
    expect(evaluateAlert(al({ symbol: 'NONE', threshold: 1 }), ctx)).toBeNull();
    expect(evaluateAlert(al({ threshold: 1, active: false }), ctx)).toBeNull();
  });
  it('bekleme süresi ve tek seferlik', () => {
    const r = evaluateAlerts([al({ threshold: 1, once: true }), al({ id: 'y', threshold: 1, cooldownMs: 60_000 })], ctx);
    expect(r.triggered).toHaveLength(2);
    expect(r.alerts[0].active).toBe(false);
    expect(r.alerts[1].lastTriggeredAt).toBe(ctx.now);
    const again = evaluateAlerts(r.alerts, { ...ctx, now: ctx.now + 30_000 });
    expect(again.triggered).toHaveLength(0);
    expect(evaluateAlerts(r.alerts, { ...ctx, now: ctx.now + 61_000 }).triggered.map((t) => t.alertId)).toEqual(['y']);
  });
  it('gerekli semboller tekilleştirilir', () => {
    expect(alertSymbols([al({}), al({ id: '2' }), al({ id: '3', symbol: 'BTC', active: false })])).toEqual(['AAPL']);
  });
});
