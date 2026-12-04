import { mockHistory, mockQuote } from '../../../shared/mock-market';
import { translator } from '../i18n';
import { checkAlerts, toInbox } from './alerts';

const NOW = Date.UTC(2026, 10, 27, 15);
const deps = { quotes: async (s: string[]) => s.map((x) => mockQuote(x, NOW)), history: async (s: string) => mockHistory(s, '3mo', NOW) };

describe('uygulama alarm kontrolü', () => {
  it('fiyat, RSI ve portföy düşüşü', async () => {
    const p = mockQuote('AAPL', NOW).price;
    const res = await checkAlerts([
      { id: '1', kind: 'price_above', symbol: 'AAPL', threshold: p - 1, active: true },
      { id: '2', kind: 'price_below', symbol: 'AAPL', threshold: p - 1, active: true },
      { id: '3', kind: 'rsi_above', symbol: 'AAPL', threshold: 0, active: true },
      { id: '4', kind: 'portfolio_drawdown', threshold: 10, active: true },
    ], [{ t: 0, v: 100 }, { t: 1, v: 85 }], deps, NOW);
    expect(res.triggered.map((x) => x.alertId).sort()).toEqual(['1', '3', '4']);
    expect(res.currency.AAPL).toBe('USD');
  });
  it('gelen kutusu metni dile göre', () => {
    const tr = toInbox([{ alertId: 'a', kind: 'price_above', symbol: 'AAPL', level: 'info', value: 201, threshold: 200 }], translator('tr'), 'tr', NOW, { AAPL: 'USD' });
    expect(tr[0].body).toMatch(/^AAPL: Fiyat üstünde .*200,00.*\(şu an .*201,00/);
    expect(tr[0].title).toBe('Alarm');
    const de = toInbox([{ alertId: 'b', kind: 'portfolio_drawdown', level: 'critical', value: 12, threshold: 10 }], translator('de'), 'de', NOW);
    expect(de[0].body).toBe('Portfolio liegt 12,00 % unter dem Höchststand (Alarm bei 10,00 %)');
    expect(de[0].title).toBe('Kritischer Alarm');
  });
});

describe('işaretli günlük değişim alarmı (uygulama)', () => {
  it('negatif eşik yalnız düşüşte tetiklenir', async () => {
    const pct = mockQuote('AAPL', NOW).changePct;
    const down = { id: 'd', kind: 'change_pct' as const, symbol: 'AAPL', threshold: -0.0001, active: true };
    const up = { id: 'u', kind: 'change_pct' as const, symbol: 'AAPL', threshold: 0.0001, active: true };
    const res = await checkAlerts([down, up], [], deps, NOW);
    expect(res.triggered.map((x) => x.alertId)).toEqual([pct < 0 ? 'd' : 'u']);
  });
});
