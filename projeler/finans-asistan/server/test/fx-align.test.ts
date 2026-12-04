import { describe, expect, it } from 'vitest';
import { resolveAsset } from '../../shared/catalog';
import { fxSymbolsFor, toEurFactor } from '../../shared/fx';
import { alignByDay, alignedReturnCorrelation, returnCorrelation } from '../../shared/indicators';
import { loadQuotesWithFx, portfolioReport, pretradeReport } from '../../shared/portfolio-risk';
import { pretradeCheck } from '../../shared/risk';
import type { Candle, Quote } from '../../shared/types';

const q = (symbol: string, price: number, currency: string): Quote => ({ symbol, price, change: 0, changePct: 0, currency, time: '2026-11-27T15:00:00Z', source: 't', delayed: true });
const D = 86_400_000;
const day0 = Date.UTC(2026, 0, 5);
const candles = (closes: number[], days: number[]): Candle[] => closes.map((c, i) => ({ t: day0 + days[i] * D + 15 * 3_600_000, o: c, h: c, l: c, c, v: 0 }));

describe('kur çevrimi', () => {
  const m = new Map([['EURGBP', q('EURGBP', 0.8, 'GBP')], ['EURUSD', q('EURUSD', 1.25, 'USD')], ['EURJPY', q('EURJPY', 160, 'JPY')]]);
  it('GBp (peni) ÷100 ve ana birimler', () => {
    expect(toEurFactor('GBP', m)).toBeCloseTo(1.25);
    expect(toEurFactor('GBp', m)).toBeCloseTo(0.0125);
    expect(toEurFactor('JPY', m)).toBeCloseTo(1 / 160);
    expect(toEurFactor('EUR', m)).toBe(1);
  });
  it('kur yoksa / bilinmiyorsa null (1 varsayılmaz)', () => {
    expect(toEurFactor('HKD', m)).toBeNull();
    expect(toEurFactor('XYZ', m)).toBeNull();
    expect(toEurFactor('', m)).toBeNull();
    expect(toEurFactor(undefined, m)).toBeNull();
  });
  it('gerekli kur çiftleri (alt birim → ana birim)', () => {
    expect(fxSymbolsFor(['GBp', 'GBP', 'HKD', 'SEK', 'EUR', 'XYZ']).sort()).toEqual(['EURGBP', 'EURHKD', 'EURSEK']);
  });
  it('sonek → para birimi; bilinmeyende USD uydurulmaz', () => {
    const c = (s: string) => resolveAsset(s)?.currency;
    expect([c('7203.T'), c('0700.HK'), c('NESN.SW'), c('RY.TO'), c('VOD.L'), c('VOLV-B.ST'), c('BMW.DE'), c('MC.PA'), c('ASML2.AS'), c('THYAO2.IS')]).toEqual(['JPY', 'HKD', 'CHF', 'CAD', 'GBp', 'SEK', 'EUR', 'EUR', 'EUR', 'TRY']);
    expect(c('ABC.XX')).toBe('');
    expect(c('^ABC')).toBe('');
    expect(c('ABCD')).toBe('USD');
  });
  it('iki aşamalı yükleme: tekliften öğrenilen para biriminin kuru da alınır', async () => {
    const calls: string[][] = [];
    const data: Record<string, Quote> = { 'ABC.XX': q('ABC.XX', 10, 'HKD'), EURHKD: q('EURHKD', 8, 'HKD') };
    const map = await loadQuotesWithFx(['ABC.XX'], async (s) => { calls.push(s); return s.flatMap((x) => (data[x] ? [data[x]] : [])); });
    expect(calls).toEqual([['ABC.XX'], ['EURHKD']]);
    expect(toEurFactor('HKD', map)).toBeCloseTo(0.125);
  });
});

describe('kur yoksa kritik bulgu', () => {
  it('pretrade: işlem sembolünün kuru yok → fx_unavailable, izin yok', () => {
    const quotes = new Map([['ABC.XX', q('ABC.XX', 10, 'HKD')]]);
    const r = pretradeReport({ symbol: 'ABC.XX', side: 'buy', qty: 1, positions: [], cash: 1000, profile: 'balanced' }, quotes, [], {});
    expect(r.allowed).toBe(false);
    expect(r.level).toBe('critical');
    expect(r.findings.map((f) => f.code)).toEqual(['fx_unavailable']);
    expect(r.fxToEur).toBeNull();
  });
  it('pretrade: mevcut bir pozisyonun kuru yok → hesap değeri güvenilmez → kritik', () => {
    const quotes = new Map([['SAP.DE', q('SAP.DE', 100, 'EUR')], ['ABC.XX', q('ABC.XX', 10, 'HKD')]]);
    const r = pretradeReport({ symbol: 'SAP.DE', side: 'buy', qty: 1, stopLoss: 95, positions: [{ symbol: 'ABC.XX', qty: 5, avgPrice: 10 }], cash: 1000, profile: 'balanced' }, quotes, [], {});
    expect(r.allowed).toBe(false);
    expect(r.findings[0].params?.symbols).toBe('ABC.XX');
  });
  it('portföy: kuru olmayan pozisyon toplamlara katılmaz, sağlıkta kritik bulgu', () => {
    const quotes = new Map([['SAP.DE', q('SAP.DE', 100, 'EUR')], ['ABC.XX', q('ABC.XX', 10, 'HKD')]]);
    const r = portfolioReport([{ symbol: 'SAP.DE', qty: 2, avgPrice: 90 }, { symbol: 'ABC.XX', qty: 5, avgPrice: 10 }], quotes, {}, 100, 'balanced');
    expect(r.unpriced).toEqual(['ABC.XX']);
    expect(r.invested).toBe(200);
    expect(r.positions[1].valueEur).toBeNull();
    expect(r.health.level).toBe('critical');
    expect(r.health.findings[0].code).toBe('fx_unavailable');
  });
  it('GBp pozisyonu doğru değerlenir', () => {
    const quotes = new Map([['VOD.L', q('VOD.L', 80, 'GBp')], ['EURGBP', q('EURGBP', 0.8, 'GBP')]]);
    const r = portfolioReport([{ symbol: 'VOD.L', qty: 100, avgPrice: 70 }], quotes, {}, 0, 'balanced');
    expect(r.invested).toBeCloseTo(100); // 100 × 80p = £80 = €100
  });
});

describe('tarihe göre hizalama', () => {
  it('ortak günlerin kesişimi, gün içinde son değer', () => {
    const a = candles([1, 2, 3, 4], [0, 1, 2, 3]);
    const b = [...candles([10, 30, 40], [0, 2, 3]), { t: day0 + 3 * D + 20 * 3_600_000, o: 41, h: 41, l: 41, c: 41, v: 0 }];
    const al = alignByDay([a, b]);
    expect(al.keys).toEqual(['2026-01-05', '2026-01-07', '2026-01-08']);
    expect(al.closes).toEqual([[1, 3, 4], [10, 30, 41]]);
  });
  it('eksik gün (tatil) kaymış dizilerde yanlış korelasyonu önler', () => {
    // b, a ile aynı günlük getirileri izliyor ama bir gün eksik (tatil)
    const days = Array.from({ length: 30 }, (_, i) => i);
    const pa = days.map((i) => 100 * (1 + 0.02 * Math.sin(i * 1.7)) + i);
    const a = candles(pa, days);
    const keep = days.filter((d) => d !== 10);
    const b = candles(keep.map((d) => pa[d] * 2), keep);
    expect(alignedReturnCorrelation(a, b)).toBeCloseTo(1, 6);
    // eski davranış (sondan hizalama) bunu bozuyordu
    expect(returnCorrelation(pa, b.map((x) => x.c))).toBeLessThan(0.99);
  });
});

describe('tek kaldıraç modeli', () => {
  const base = { side: 'buy' as const, symbol: 'X', qty: 10, price: 100, accountValue: 10_000, cash: 1_500, stopLoss: 95, atr: 2, holdings: [], profile: 'aggressive' as const };
  it('teminat nakitten, maruziyet = teminat × kaldıraç; ağırlık ve risk maruziyete göre', () => {
    const r = pretradeCheck({ ...base, leverage: 2 });
    expect(r.margin).toBe(1000);
    expect(r.exposure).toBe(2000);
    expect(r.findings.map((f) => f.code)).not.toContain('insufficient_cash'); // teminat 1000 ≤ 1500
    expect(r.riskAmount).toBe(100); // 5 × 10 × 2
    expect(pretradeCheck({ ...base, leverage: 2, qty: 16 }).findings.map((f) => f.code)).toContain('insufficient_cash');
    // 16 adet: kaldıraçsız %16 (sınır %30 altı), 2× ile maruziyet %32 → yoğunlaşma uyarısı
    expect(pretradeCheck({ ...base, qty: 16, cash: 5000 }).findings.map((f) => f.code)).not.toContain('concentration');
    const lev = pretradeCheck({ ...base, leverage: 2, qty: 16, cash: 5000 });
    expect(lev.findings.find((f) => f.code === 'concentration')?.params?.weight).toBe(32);
  });
});
