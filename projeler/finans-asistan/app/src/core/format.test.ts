import { decimalsFor, fmtMoney, fmtPct, fmtPrice, parseDecimal, parseSignedDecimal } from './format';

describe('biçimlendirme', () => {
  it('yüzde dile göre', () => {
    expect(fmtPct('en', 1.234)).toBe('+1.23%');
    expect(fmtPct('tr', -1.234)).toBe('−%1,23');
    expect(fmtPct('de', 0.5)).toBe('+0,50 %');
    expect(fmtPct('en', 0)).toBe('0.00%');
    expect(fmtPct('en', null)).toBe('–');
    expect(fmtPct('en', 3, false)).toBe('3.00%');
  });
  it('para birimi EUR', () => {
    expect(fmtMoney('de', 1234.5)).toMatch(/1\.234,50\s€/);
    expect(fmtMoney('en', Number.NaN)).toBe('–');
  });
  it('küçük fiyatlarda daha çok ondalık', () => {
    expect(decimalsFor(0.5)).toBe(4);
    expect(decimalsFor(0.0001)).toBe(6);
    expect(fmtPrice('en', 0.95)).toBe('0.9500');
  });
  it('ondalık girişi', () => {
    expect(parseDecimal('1,5')).toBe(1.5);
    expect(parseDecimal(' 10 ')).toBe(10);
    for (const bad of ['', 'abc', '-1', '1e5', '1,2,3', '0x10']) expect(parseDecimal(bad)).toBeNull();
  });
});

describe('işaretli ondalık', () => {
  it('eksi ve unicode eksi', () => {
    expect(parseSignedDecimal('-5')).toBe(-5);
    expect(parseSignedDecimal('−2,5')).toBe(-2.5);
    expect(parseSignedDecimal('3')).toBe(3);
    for (const bad of ['', '--1', '-', 'x', '1-']) expect(parseSignedDecimal(bad)).toBeNull();
  });
});
