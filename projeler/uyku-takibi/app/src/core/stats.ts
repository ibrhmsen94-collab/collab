import { MIN, mod, summarize, type Summary } from './sleep';
import type { Session } from './types';

export interface Night { session: Session; summary: Summary }

export function nights(sessions: Session[], goalMin: number): Night[] {
  return [...sessions].sort((a, b) => b.end - a.end).map((session) => ({ session, summary: summarize(session, goalMin) }));
}

export interface Trend {
  count: number;
  avgAsleep: number;
  avgScore: number;
  /** Son 7 günde hedefe göre birikmiş eksik (dk) */
  debt: number;
  /** Yatış saatlerinin standart sapması (dk); düşük = düzenli */
  bedtimeSd: number;
  avgBedtime: number | null;
}

/** Son `days` gün içinde biten geceler. */
export function trend(list: Night[], now: number, goalMin: number, days = 7): Trend {
  const recent = list.filter((n) => now - n.session.end < days * 1440 * MIN);
  const count = recent.length;
  if (!count) return { count, avgAsleep: 0, avgScore: 0, debt: 0, bedtimeSd: 0, avgBedtime: null };
  const avg = (f: (n: Night) => number) => recent.reduce((a, n) => a + f(n), 0) / count;
  // Gece yarısını aşan saatlerin ortalaması için öğleden önceki saatler +24 sa kaydırılır
  const beds = recent.map((n) => {
    const d = new Date(n.summary.sleepStart);
    const m = d.getHours() * 60 + d.getMinutes();
    return m < 720 ? m + 1440 : m;
  });
  const mean = beds.reduce((a, b) => a + b, 0) / count;
  const sd = Math.sqrt(beds.reduce((a, b) => a + (b - mean) ** 2, 0) / count);
  return {
    count,
    avgAsleep: Math.round(avg((n) => n.summary.asleepMin)),
    avgScore: Math.round(avg((n) => n.summary.score)),
    debt: Math.round(recent.reduce((a, n) => a + Math.max(0, goalMin - n.summary.asleepMin), 0)),
    bedtimeSd: Math.round(sd),
    avgBedtime: Math.round(mod(mean, 1440)),
  };
}

export const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
export const clock = (minuteOfDay: number) =>
  `${String(Math.floor(mod(minuteOfDay, 1440) / 60)).padStart(2, '0')}:${String(mod(minuteOfDay, 1440) % 60).padStart(2, '0')}`;
export const clockOf = (ms: number) => {
  const d = new Date(ms);
  return clock(d.getHours() * 60 + d.getMinutes());
};
