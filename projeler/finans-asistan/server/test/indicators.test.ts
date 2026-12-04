import { describe, expect, it } from 'vitest';
import * as I from '../../shared/indicators';
import type { Candle } from '../../shared/types';

const candles = (closes: number[], spread = 1): Candle[] => closes.map((c, i) => ({ t: i, o: i ? closes[i - 1] : c, h: c + spread, l: c - spread, c, v: 100 }));

describe('hareketli ortalamalar', () => {
  it('SMA ısınma dönemi null, sonra pencere ortalaması', () => {
    expect(I.sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });
  it('EMA SMA ile tohumlanır ve 2/(n+1) ağırlık kullanır', () => {
    const e = I.ema([1, 2, 3, 4, 5], 3);
    expect(e.slice(0, 2)).toEqual([null, null]);
    expect(e[2]).toBe(2);
    expect(e[3]).toBeCloseTo(3, 10); // 4*0.5 + 2*0.5
    expect(e[4]).toBeCloseTo(4, 10);
  });
  it('geçersiz periyot hata verir', () => {
    expect(() => I.sma([1], 0)).toThrow(RangeError);
    expect(() => I.ema([1], 1.5)).toThrow(RangeError);
  });
  it('veri periyottan kısaysa tümü null', () => {
    expect(I.ema([1, 2], 5)).toEqual([null, null]);
  });
});

describe('RSI', () => {
  it('sürekli yükselişte 100, düşüşte 0, sabitte 50', () => {
    const up = Array.from({ length: 20 }, (_, i) => 100 + i);
    expect(I.rsi(up, 14)[19]).toBe(100);
    expect(I.rsi(up.slice().reverse(), 14)[19]).toBe(0);
    expect(I.rsi(new Array(20).fill(5), 14)[19]).toBe(50);
  });
  it('Wilder örnek serisinde bilinen değere yakın', () => {
    // Wilder (1978) / StockCharts örnek verisi
    const c = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0, 46.03, 46.41, 46.22, 45.64];
    const r = I.rsi(c, 14);
    expect(r[13]).toBeNull();
    // StockCharts tablosu yuvarlanmış ortalamalarla 70.53 / 66.32 / 57.97 verir; tam hesap:
    expect(r[14]).toBeCloseTo(70.464, 2);
    expect(r[15]).toBeCloseTo(66.25, 2);
    expect(r[19]).toBeCloseTo(57.915, 2);
  });
  it('değerler 0-100 aralığında', () => {
    const c = Array.from({ length: 200 }, (_, i) => 100 + Math.sin(i / 5) * 10 + (i % 7));
    for (const v of I.rsi(c)) if (v != null) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
  });
});

describe('MACD', () => {
  it('çizgi = EMA12 - EMA26, histogram = çizgi - sinyal', () => {
    const c = Array.from({ length: 80 }, (_, i) => 50 + i * 0.3 + Math.sin(i));
    const m = I.macd(c);
    const e12 = I.ema(c, 12);
    const e26 = I.ema(c, 26);
    expect(m.macd[24]).toBeNull();
    expect(m.macd[60]).toBeCloseTo((e12[60] as number) - (e26[60] as number), 10);
    expect(m.signal[25 + 7]).toBeNull();
    expect(m.signal[25 + 8]).not.toBeNull();
    expect(m.histogram[70]).toBeCloseTo((m.macd[70] as number) - (m.signal[70] as number), 10);
  });
});

describe('Bollinger', () => {
  it('sabit seride bantlar ortalamaya eşit', () => {
    const b = I.bollinger(new Array(25).fill(10), 20, 2);
    expect(b.upper[24]).toBe(10);
    expect(b.lower[24]).toBe(10);
  });
  it('popülasyon standart sapması ile', () => {
    const b = I.bollinger([2, 4, 4, 4, 5, 5, 7, 9], 8, 2);
    expect(b.middle[7]).toBe(5);
    expect(b.upper[7]).toBe(9); // sd = 2
    expect(b.lower[7]).toBe(1);
  });
});

describe('ATR / Stokastik / VWAP', () => {
  it('ATR sabit aralıkta aralığa eşit', () => {
    const c = candles(new Array(30).fill(100), 2);
    const a = I.atr(c, 14);
    expect(a[12]).toBeNull();
    expect(a[13]).toBe(4);
    expect(a[29]).toBeCloseTo(4, 10);
  });
  it('true range önceki kapanış boşluğunu hesaba katar', () => {
    const tr = I.trueRange([{ t: 0, o: 10, h: 11, l: 9, c: 10, v: 0 }, { t: 1, o: 15, h: 16, l: 15, c: 15.5, v: 0 }]);
    expect(tr[1]).toBe(6); // |16 - 10|
  });
  it('stokastik: kapanış tepede 100, dipte 0', () => {
    const up = candles(Array.from({ length: 20 }, (_, i) => 10 + i), 0);
    expect(I.stochastic(up).k[19]).toBe(100);
    const down = candles(Array.from({ length: 20 }, (_, i) => 30 - i), 0);
    expect(I.stochastic(down).k[19]).toBe(0);
    expect(I.stochastic(up).d[19]).toBe(100);
  });
  it('VWAP hacim ağırlıklı', () => {
    const v = I.vwap([
      { t: 0, o: 10, h: 10, l: 10, c: 10, v: 1 },
      { t: 1, o: 20, h: 20, l: 20, c: 20, v: 3 },
    ]);
    expect(v[1]).toBe(17.5);
  });
  it('hacim yoksa tipik fiyat ortalaması', () => {
    const v = I.vwap([{ t: 0, o: 1, h: 1, l: 1, c: 1, v: 0 }, { t: 1, o: 3, h: 3, l: 3, c: 3, v: 0 }]);
    expect(v[1]).toBe(2);
  });
});

describe('destek / direnç', () => {
  it('tekrarlayan tepe ve dipleri bulur', () => {
    const wave = Array.from({ length: 60 }, (_, i) => 100 + 10 * Math.sin((i * Math.PI) / 6));
    wave.push(100);
    const sr = I.supportResistance(candles(wave, 0.5), 2, 0.01);
    expect(sr.resistance[0].price).toBeCloseTo(110.5, 0);
    expect(sr.resistance[0].touches).toBeGreaterThanOrEqual(4);
    expect(sr.support[0].price).toBeCloseTo(89.5, 0);
  });
});

describe('istatistikler', () => {
  it('sabit büyümede volatilite 0', () => {
    const g = Array.from({ length: 50 }, (_, i) => 100 * 1.01 ** i);
    expect(I.volatility(g)).toBeCloseTo(0, 10);
  });
  it('stdev örneklem (n-1)', () => {
    expect(I.stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(I.stdev([1])).toBe(0);
  });
  it('max drawdown', () => {
    const d = I.maxDrawdown([100, 120, 90, 130, 65, 80]);
    expect(d.maxDrawdown).toBe(0.5);
    expect(d.peakIndex).toBe(3);
    expect(d.troughIndex).toBe(4);
    expect(I.maxDrawdown([1, 2, 3]).maxDrawdown).toBe(0);
    expect(I.currentDrawdown([100, 120, 90])).toBe(0.25);
  });
  it('korelasyon', () => {
    expect(I.correlation([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 10);
    expect(I.correlation([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1, 10);
    expect(I.correlation([1, 1, 1], [1, 2, 3])).toBe(0);
    expect(I.correlation([1], [1])).toBe(0);
  });
  it('getiri korelasyonu farklı uzunlukları sondan hizalar', () => {
    expect(I.returnCorrelation([5, 1, 2, 4, 8], [1, 2, 4, 8])).toBeCloseTo(0, 5); // sabit getiri → 0
  });
  it('Sharpe: sıfır varyansta 0, pozitif getiride pozitif', () => {
    expect(I.sharpe([100, 100, 100])).toBe(0);
    const s = Array.from({ length: 100 }, (_, i) => 100 + i + (i % 2 ? 1 : -1));
    expect(I.sharpe(s)).toBeGreaterThan(0);
  });
  it('tarihsel VaR kayıp kuyruğunu döner', () => {
    // getiriler: -10%, +5%, ... ; %95 güvende en kötü getiri
    const prices = [100, 90, 94.5, 99.225, 104.18625];
    expect(I.historicalVaR(prices, 0.95)).toBeCloseTo(0.1, 10);
    expect(I.historicalVaR([1, 2, 3], 0.95)).toBe(0);
    expect(I.historicalVaR([1], 0.95)).toBe(0);
  });
});

describe('teknik özet', () => {
  it('tüm alanları ve sinyalleri üretir', () => {
    const c = candles(Array.from({ length: 120 }, (_, i) => 100 + i * 0.5 + Math.sin(i / 3) * 2));
    const s = I.technicalSummary(c);
    expect(s.sma20).not.toBeNull();
    expect(s.sma50).not.toBeNull();
    expect(s.rsi14).not.toBeNull();
    expect(s.atr14).toBeGreaterThan(0);
    expect(s.signals.map((x) => x.name)).toEqual(['sma20_vs_sma50', 'rsi14', 'macd_hist']);
    expect(s.signals[0].signal).toBe('bullish');
    expect(['bullish', 'bearish', 'neutral']).toContain(s.overall);
  });
  it('kısa veride null değerlerle çalışır', () => {
    const s = I.technicalSummary(candles([1, 2, 3]));
    expect(s.sma20).toBeNull();
    expect(s.signals).toEqual([]);
    expect(s.overall).toBe('neutral');
  });
});
