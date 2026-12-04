import type { Quote } from '../../../shared/types';
import { applyTrade, newAccount, pushValueHistory, setStops, valuate, type Order } from './portfolio';

const o = (p: Partial<Order>): Order => ({ id: 'x', symbol: 'AAPL', side: 'buy', qty: 10, price: 100, currency: 'USD', fxToEur: 0.9, time: 0, ...p });
const q = (symbol: string, price: number, currency = 'USD', changePct = 0): Quote => ({ symbol, price, change: 0, changePct, currency, time: '', source: 'demo', delayed: true });

describe('kağıt işlem', () => {
  it('alış nakitten EUR olarak düşer, pozisyon açılır', () => {
    const r = applyTrade(newAccount(10_000), o({}));
    if (!r.ok) throw new Error();
    expect(r.account.cash).toBeCloseTo(9100);
    expect(r.account.positions).toEqual([expect.objectContaining({ symbol: 'AAPL', qty: 10, avgPrice: 100, category: 'stock' })]);
  });
  it('ek alım ortalama maliyeti günceller', () => {
    let acc = newAccount(10_000);
    acc = (applyTrade(acc, o({})) as any).account;
    acc = (applyTrade(acc, o({ qty: 10, price: 200 })) as any).account;
    expect(acc.positions[0].qty).toBe(20);
    expect(acc.positions[0].avgPrice).toBe(150);
  });
  it('kısmi ve tam satış, gerçekleşen K/Z', () => {
    let acc = (applyTrade(newAccount(10_000), o({ fxToEur: 1 })) as any).account;
    const r1 = applyTrade(acc, o({ side: 'sell', qty: 4, price: 110, fxToEur: 1 }));
    if (!r1.ok) throw new Error();
    expect(r1.account.positions[0].qty).toBe(6);
    expect(r1.account.trades[1].realizedEur).toBeCloseTo(40);
    const r2 = applyTrade(r1.account, o({ side: 'sell', qty: 6, price: 90, fxToEur: 1 }));
    if (!r2.ok) throw new Error();
    expect(r2.account.positions).toHaveLength(0);
    expect(r2.account.cash).toBeCloseTo(10_000 - 1000 + 440 + 540);
  });
  it('hatalar', () => {
    expect(applyTrade(newAccount(100), o({}))).toEqual({ ok: false, error: 'insufficient_cash' });
    expect(applyTrade(newAccount(), o({ side: 'sell' }))).toEqual({ ok: false, error: 'insufficient_qty' });
    expect(applyTrade(newAccount(), o({ qty: 0 }))).toEqual({ ok: false, error: 'invalid' });
    expect(applyTrade(newAccount(), o({ price: Number.NaN }))).toEqual({ ok: false, error: 'invalid' });
  });
  it('stop güncelleme', () => {
    const acc = (applyTrade(newAccount(), o({})) as any).account;
    expect(setStops(acc, 'AAPL', 90).positions[0].stopLoss).toBe(90);
  });
});

describe('değerleme', () => {
  it('EUR çevirisi, ağırlık, dağılım, K/Z', () => {
    let acc = (applyTrade(newAccount(10_000), o({ fxToEur: 1 / 1.1 })) as any).account;
    acc = (applyTrade(acc, o({ symbol: 'SAP.DE', qty: 5, price: 200, currency: 'EUR', fxToEur: 1 })) as any).account;
    const v = valuate(acc, new Map([['AAPL', q('AAPL', 110, 'USD', 10)], ['SAP.DE', q('SAP.DE', 200, 'EUR')], ['EURUSD', q('EURUSD', 1.1)]]));
    const aapl = v.rows.find((r) => r.symbol === 'AAPL')!;
    expect(aapl.valueEur).toBeCloseTo(1000);
    expect(aapl.pnlPct).toBeCloseTo(10);
    expect(v.total).toBeCloseTo(v.invested + v.cash);
    expect(v.rows.reduce((s, r) => s + r.weight, 0) + (v.allocation.cash ?? 0)).toBeCloseTo(1);
    expect(v.dayChangeEur).toBeCloseTo(1000 - 1000 / 1.1);
  });
  it('fiyat yoksa maliyetten değerler', () => {
    const acc = (applyTrade(newAccount(), o({ fxToEur: 1, currency: 'EUR', symbol: 'SAP.DE' })) as any).account;
    expect(valuate(acc, new Map()).invested).toBe(1000);
  });
  it('değer geçmişi saat içinde birleşir, 500 ile sınırlı', () => {
    let h = pushValueHistory([], 0, 1);
    h = pushValueHistory(h, 1000, 2);
    expect(h).toEqual([{ t: 1000, v: 2 }]);
    h = pushValueHistory(h, 3_600_000, 3);
    expect(h).toHaveLength(2);
    let big: { t: number; v: number }[] = [];
    for (let i = 0; i < 600; i++) big = pushValueHistory(big, i * 3_600_000, i);
    expect(big).toHaveLength(500);
  });
});

describe('kur yoksa değerleme', () => {
  it('kuru bilinmeyen pozisyon 1 kurla değerlenmez, toplam dışı ve listelenir', () => {
    let acc = (applyTrade(newAccount(10_000), o({ symbol: 'SAP.DE', currency: 'EUR', fxToEur: 1 })) as any).account;
    acc = (applyTrade(acc, o({ symbol: '0700.HK', currency: 'HKD', fxToEur: 0.12 })) as any).account;
    const v = valuate(acc, new Map([['SAP.DE', q('SAP.DE', 100, 'EUR')], ['0700.HK', q('0700.HK', 400, 'HKD')]]));
    expect(v.unpriced).toEqual(['0700.HK']);
    expect(v.rows.map((r) => r.symbol)).toEqual(['SAP.DE']);
    expect(v.invested).toBe(1000);
    const v2 = valuate(acc, new Map([['SAP.DE', q('SAP.DE', 100, 'EUR')], ['0700.HK', q('0700.HK', 400, 'HKD')], ['EURHKD', q('EURHKD', 8, 'HKD')]]));
    expect(v2.unpriced).toEqual([]);
    expect(v2.invested).toBe(1000 + 10 * 400 / 8);
  });
  it('GBp peni ile kote edilen pozisyon', () => {
    const acc = (applyTrade(newAccount(10_000), o({ symbol: 'VOD.L', currency: 'GBp', price: 80, qty: 100, fxToEur: 0.0125 })) as any).account;
    const v = valuate(acc, new Map([['VOD.L', q('VOD.L', 80, 'GBp')], ['EURGBP', q('EURGBP', 0.8, 'GBP')]]));
    expect(v.invested).toBeCloseTo(100);
  });
});
