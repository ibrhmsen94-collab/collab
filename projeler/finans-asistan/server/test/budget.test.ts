import { describe, expect, it } from 'vitest';
import { DailyBudget } from '../src/security/budget';

describe('günlük bütçe', () => {
  it('istek ve token sınırı, anahtarlar ayrı, gün dönünce sıfırlanır', () => {
    let t = Date.UTC(2026, 10, 27, 23, 0);
    const b = new DailyBudget(2, 100, () => t);
    expect(b.tryStart('a').ok).toBe(true);
    expect(b.tryStart('a').ok).toBe(true);
    expect(b.tryStart('a')).toEqual({ ok: false, reason: 'requests' });
    expect(b.tryStart('b').ok).toBe(true);
    b.addTokens('b', 100);
    expect(b.tryStart('b')).toEqual({ ok: false, reason: 'tokens' });
    b.addTokens('b', Number.NaN);
    expect(b.get('b').tokens).toBe(100);
    t += 2 * 3_600_000; // ertesi gün (UTC)
    expect(b.tryStart('a').ok).toBe(true);
    expect(b.get('b').tokens).toBe(0);
  });
  it('anahtar sayısı sınırlı (bellek)', () => {
    const b = new DailyBudget(1, 1, Date.now, 3);
    for (const k of ['a', 'b', 'c', 'd']) b.tryStart(k);
    expect(b.tryStart('a').ok).toBe(true); // en eski atıldı
  });
});
