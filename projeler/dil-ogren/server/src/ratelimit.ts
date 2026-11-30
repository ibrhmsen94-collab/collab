/** Bellek içi sınırlayıcı: dakikalık pencere + günlük kota. Tek sunucu örneği içindir. */
export class Limiter {
  private minute = new Map<string, { start: number; n: number }>();
  private daily = new Map<string, { day: string; n: number }>();
  constructor(private perMinute: number, private now: () => number = Date.now) {}

  private calls = 0;

  /** Süresi geçmiş kayıtları temizler (bellek sınırsız büyümesin). */
  prune() {
    const t = this.now();
    const day = new Date(t).toISOString().slice(0, 10);
    for (const [k, v] of this.minute) if (t - v.start >= 60_000) this.minute.delete(k);
    for (const [k, v] of this.daily) if (v.day !== day) this.daily.delete(k);
  }

  size() { return this.minute.size + this.daily.size; }

  /** true = izin ver */
  hit(key: string, dailyLimit: number): { ok: boolean; reason?: 'rate' | 'quota' } {
    if (++this.calls % 1000 === 0) this.prune();
    const t = this.now();
    const m = this.minute.get(key);
    if (!m || t - m.start >= 60_000) this.minute.set(key, { start: t, n: 1 });
    else if (m.n >= this.perMinute) return { ok: false, reason: 'rate' };
    else m.n++;

    const day = new Date(t).toISOString().slice(0, 10);
    const d = this.daily.get(key);
    if (!d || d.day !== day) this.daily.set(key, { day, n: 1 });
    else if (d.n >= dailyLimit) return { ok: false, reason: 'quota' };
    else d.n++;
    return { ok: true };
  }
}
