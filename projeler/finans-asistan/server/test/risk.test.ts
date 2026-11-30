import { describe, expect, it } from 'vitest';
import { PROFILES, RISK_DISCLAIMER, portfolioHealth, pretradeCheck, worst, type PretradeInput } from '../../shared/risk';

const base: PretradeInput = { side: 'buy', symbol: 'AAPL', category: 'stock', qty: 10, price: 100, accountValue: 10_000, cash: 5_000, stopLoss: 95, atr: 2, holdings: [], profile: 'balanced' };
const codes = (r: { findings: { code: string }[] }) => r.findings.map((f) => f.code);

describe('işlem öncesi risk kontrolü', () => {
  it('limit içinde risk → bilgi seviyesi, izinli', () => {
    const r = pretradeCheck(base); // risk 50 / 10000 = %0.5
    expect(r.level).toBe('info');
    expect(r.allowed).toBe(true);
    expect(r.riskPct).toBeCloseTo(0.005);
    expect(codes(r)).toContain('risk_ok');
    expect(r.disclaimer).toBe(RISK_DISCLAIMER);
  });
  it('her sonuçta yasal uyarı var, "garanti" ifadesi yok', () => {
    const r = pretradeCheck(base);
    expect(r.disclaimer).toMatch(/Not investment advice/);
    expect(JSON.stringify(r)).not.toMatch(/guarantee(d)? (profit|return)|risk-free|safe trade/i);
  });
  it('stop-loss yoksa uyarı ve 2×ATR önerisi', () => {
    const r = pretradeCheck({ ...base, stopLoss: undefined });
    expect(r.level).toBe('warning');
    expect(codes(r)).toContain('no_stop');
    expect(r.suggestedStop).toBe(96);
  });
  it('ATR yoksa %8 varsayılan stop önerisi', () => {
    expect(pretradeCheck({ ...base, stopLoss: undefined, atr: undefined }).suggestedStop).toBeCloseTo(92);
  });
  it('alışta stop fiyatın üstündeyse kritik', () => {
    const r = pretradeCheck({ ...base, stopLoss: 101 });
    expect(r.level).toBe('critical');
    expect(r.allowed).toBe(false);
  });
  it('1×ATR altı stop çok dar uyarısı', () => {
    expect(codes(pretradeCheck({ ...base, stopLoss: 99 }))).toContain('stop_too_tight');
  });
  it('profil limitini aşan risk: uyarı, 2 katı: kritik', () => {
    expect(codes(pretradeCheck({ ...base, stopLoss: 85 }))).toContain('risk_high'); // %1.5
    const r = pretradeCheck({ ...base, stopLoss: 70 }); // %3
    expect(codes(r)).toContain('risk_too_high');
    expect(r.allowed).toBe(false);
  });
  it('riske göre azami miktar hesaplanır', () => {
    const r = pretradeCheck(base); // %1 × 10000 / 5 = 20
    expect(r.maxQtyByRisk).toBe(20);
  });
  it('kaldıraç: muhafazakâr profilde yasak, agresifte 2x uyarı, 3x yasak', () => {
    expect(codes(pretradeCheck({ ...base, profile: 'conservative', leverage: 2 }))).toContain('leverage_blocked');
    const ag = pretradeCheck({ ...base, profile: 'aggressive', leverage: 2, qty: 5 });
    expect(codes(ag)).toContain('leverage_warning');
    expect(codes(pretradeCheck({ ...base, profile: 'aggressive', leverage: 3 }))).toContain('leverage_blocked');
  });
  it('yoğunlaşma uyarısı ve kritik eşik', () => {
    expect(codes(pretradeCheck({ ...base, qty: 25 }))).toContain('concentration'); // %25 > %20
    expect(codes(pretradeCheck({ ...base, qty: 35 }))).toContain('concentration_critical'); // %35 > %30
  });
  it('mevcut pozisyonla toplam ağırlık hesaplanır', () => {
    expect(codes(pretradeCheck({ ...base, holdings: [{ symbol: 'AAPL', value: 1500 }] }))).toContain('concentration');
  });
  it('kategori (kripto) yoğunlaşması', () => {
    const r = pretradeCheck({ ...base, symbol: 'BTC-USD', category: 'crypto', qty: 10, holdings: [{ symbol: 'ETH-USD', value: 1000, category: 'crypto' }] });
    expect(codes(r)).toContain('category_concentration');
  });
  it('yüksek korelasyon uyarısı', () => {
    const r = pretradeCheck({ ...base, correlations: { MSFT: 0.91, GLD: 0.1 } });
    expect(r.findings.filter((f) => f.code === 'high_correlation').map((f) => f.params?.symbol)).toEqual(['MSFT']);
  });
  it('yetersiz nakit kritik', () => {
    expect(codes(pretradeCheck({ ...base, cash: 100 }))).toContain('insufficient_cash');
  });
  it('düşük ödül/risk oranı uyarısı', () => {
    expect(codes(pretradeCheck({ ...base, takeProfit: 102 }))).toContain('poor_reward_risk');
    expect(codes(pretradeCheck({ ...base, takeProfit: 115 }))).not.toContain('poor_reward_risk');
  });
  it('eldekinden fazla satış (açığa satış) kritik', () => {
    expect(pretradeCheck({ ...base, side: 'sell', heldQty: 5 }).allowed).toBe(false);
    expect(pretradeCheck({ ...base, side: 'sell', heldQty: 10 }).allowed).toBe(true);
  });
  it('geçersiz girdi kritik', () => {
    expect(pretradeCheck({ ...base, qty: 0 }).level).toBe('critical');
    expect(pretradeCheck({ ...base, price: Number.NaN }).allowed).toBe(false);
  });
  it('worst en yüksek seviyeyi seçer', () => {
    expect(worst([])).toBe('info');
    expect(worst([{ code: 'a', level: 'warning', message: '' }, { code: 'b', level: 'critical', message: '' }])).toBe('critical');
  });
  it('profiller muhafazakârdan agresife gevşer', () => {
    expect(PROFILES.conservative.maxRiskPerTrade).toBeLessThan(PROFILES.balanced.maxRiskPerTrade);
    expect(PROFILES.balanced.maxRiskPerTrade).toBeLessThan(PROFILES.aggressive.maxRiskPerTrade);
  });
});

describe('portföy sağlık puanı', () => {
  const diversified = Array.from({ length: 10 }, (_, i) => ({ symbol: `S${i}`, value: 900, category: 'stock' as const, hasStop: true }));
  it('çeşitlendirilmiş, stoplu portföy yüksek puan', () => {
    const h = portfolioHealth({ holdings: diversified, cash: 1000, avgCorrelation: 0.2, volatility: 0.1, valueSeries: [10000, 10000], profile: 'balanced' });
    expect(h.score).toBeGreaterThanOrEqual(90);
    expect(h.level).toBe('info');
  });
  it('tek pozisyon yoğunlaşması puanı düşürür ve kritik bulgu üretir', () => {
    const h = portfolioHealth({ holdings: [{ symbol: 'TSLA', value: 9500 }], cash: 500, profile: 'balanced' });
    expect(h.score).toBeLessThan(60);
    expect(h.findings.map((f) => f.code)).toEqual(expect.arrayContaining(['low_diversification', 'position_overweight', 'few_stops']));
    expect(h.level).toBe('critical');
  });
  it('düşüş eşikleri', () => {
    const warn = portfolioHealth({ holdings: diversified, cash: 1000, valueSeries: [100, 87], profile: 'balanced' });
    expect(warn.findings.map((f) => f.code)).toContain('drawdown_warning');
    const crit = portfolioHealth({ holdings: diversified, cash: 1000, valueSeries: [100, 75], profile: 'balanced' });
    expect(crit.findings.map((f) => f.code)).toContain('drawdown_critical');
    expect(crit.score).toBeLessThan(warn.score);
  });
  it('yüksek korelasyon ve volatilite uyarısı', () => {
    const h = portfolioHealth({ holdings: diversified, cash: 1000, avgCorrelation: 0.85, volatility: 0.5, profile: 'conservative' });
    expect(h.findings.map((f) => f.code)).toEqual(expect.arrayContaining(['high_avg_correlation', 'high_volatility']));
  });
  it('boş portföy', () => {
    expect(portfolioHealth({ holdings: [], cash: 100, profile: 'balanced' }).findings[0].code).toBe('empty');
  });
  it('puan 0-100 aralığında', () => {
    const h = portfolioHealth({ holdings: [{ symbol: 'X', value: 1, category: 'crypto' }], cash: 0, avgCorrelation: 1, volatility: 5, valueSeries: [100, 1], profile: 'conservative' });
    expect(h.score).toBeGreaterThanOrEqual(0);
    expect(h.score).toBeLessThanOrEqual(100);
  });
});
