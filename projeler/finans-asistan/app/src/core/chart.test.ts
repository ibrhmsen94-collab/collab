import { downsample, geometry, nearestIndex } from './chart';

describe('grafik geometrisi', () => {
  it('örnekleme uçları korur', () => {
    const xs = Array.from({ length: 1000 }, (_, i) => i);
    const d = downsample(xs, 100);
    expect(d).toHaveLength(100);
    expect(d[0]).toBe(0);
    expect(d[99]).toBe(999);
    expect(downsample([1, 2], 10)).toEqual([1, 2]);
  });
  it('en yüksek değer üstte, en düşük altta', () => {
    const g = geometry([1, 3, 2], 100, 50, 0);
    expect(g.ys[1]).toBe(0);
    expect(g.ys[0]).toBe(50);
    expect(g.xs).toEqual([0, 50, 100]);
    expect(g.line.startsWith('M0.0,50.0')).toBe(true);
    expect(g.area.endsWith('Z')).toBe(true);
  });
  it('sabit seride bölme hatası yok; taban çizgisi aralığa dahil', () => {
    const g = geometry([5, 5], 10, 10, 0, [0]);
    expect(g.min).toBe(0);
    expect(Number.isFinite(g.ys[0])).toBe(true);
  });
  it('en yakın indeks', () => {
    expect(nearestIndex(0, 100, 5)).toBe(0);
    expect(nearestIndex(100, 100, 5)).toBe(4);
    expect(nearestIndex(-20, 100, 5)).toBe(0);
    expect(nearestIndex(60, 100, 5)).toBe(2);
  });
});
