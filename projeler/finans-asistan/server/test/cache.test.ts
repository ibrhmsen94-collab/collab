import { describe, expect, it } from 'vitest';
import { TtlLruCache } from '../src/lib/cache';

describe('TTL+LRU önbellek', () => {
  it('TTL dolunca kaybolur', () => {
    let t = 0;
    const c = new TtlLruCache<number>(10, () => t);
    c.set('a', 1, 100);
    expect(c.get('a')).toBe(1);
    t = 100;
    expect(c.get('a')).toBeUndefined();
  });
  it('LRU: en az kullanılan atılır', () => {
    const c = new TtlLruCache<number>(2);
    c.set('a', 1, 1e6);
    c.set('b', 2, 1e6);
    c.get('a');
    c.set('c', 3, 1e6);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    expect(c.size).toBe(2);
  });
  it('eşzamanlı yüklemeleri birleştirir', async () => {
    const c = new TtlLruCache<number>(10);
    let calls = 0;
    const loader = () => new Promise<number>((r) => setTimeout(() => r(++calls), 10));
    const res = await Promise.all([c.getOrLoad('k', 1000, loader), c.getOrLoad('k', 1000, loader), c.getOrLoad('k', 1000, loader)]);
    expect(res).toEqual([1, 1, 1]);
    expect(calls).toBe(1);
    expect(await c.getOrLoad('k', 1000, loader)).toBe(1);
    expect(c.misses).toBe(1);
  });
  it('yükleme hatası önbelleğe alınmaz', async () => {
    const c = new TtlLruCache<number>(10);
    await expect(c.getOrLoad('k', 1000, () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    expect(await c.getOrLoad('k', 1000, async () => 5)).toBe(5);
  });
});
