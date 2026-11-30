/**
 * Sensörsüz pasif tahmin (Android "Sleep API" ve iOS "tahmini uyku" yaklaşımına benzer):
 * Gece telefonun hiç kullanılmadığı en uzun aralık uyku adayıdır. Sabah kullanıcıya onaylatılır.
 */
import { MIN } from './sleep';
import type { Session, UsageEvent } from './types';

const MIN_GAP = 3 * 60 * MIN;
const KEEP = 3 * 24 * 60 * MIN;

/** Yerel saat 00:00–05:00 arasından en az birine dokunan, ≥3 saatlik en uzun kullanılmama aralığı. */
export function inferSleep(events: UsageEvent[], now: number, existing: Session[]): { start: number; end: number } | null {
  const ev = events.filter((e) => e.t <= now).sort((a, b) => a.t - b.t);
  let best: { start: number; end: number } | null = null;
  for (let i = 0; i < ev.length - 1; i++) {
    if (ev[i].active || !ev[i + 1].active) continue;
    const start = ev[i].t;
    const end = ev[i + 1].t;
    if (end - start < MIN_GAP || !coversNight(start, end)) continue;
    if (existing.some((s) => s.start < end && s.end > start)) continue;
    if (!best || end - start > best.end - best.start) best = { start, end };
  }
  return best;
}

function coversNight(start: number, end: number): boolean {
  for (let t = start; t <= end; t += 30 * MIN) {
    const h = new Date(t).getHours();
    if (h >= 0 && h < 5) return true;
  }
  return false;
}

/** Yeni olayı ekler, ardışık aynı durumları birleştirir, eski kayıtları atar. */
export function recordUsage(events: UsageEvent[], e: UsageEvent): UsageEvent[] {
  const kept = events.filter((x) => e.t - x.t < KEEP);
  if (kept.length && kept[kept.length - 1].active === e.active) return kept;
  return [...kept, e];
}
