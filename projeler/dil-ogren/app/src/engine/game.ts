/** Oyunlaştırma: XP, seri (streak), seri dondurucu, can, günlük hedef, rozetler. Saf fonksiyonlar. */
export const MAX_HEARTS = 5;
export const HEART_REFILL_MS = 30 * 60_000;

export interface Progress {
  xp: number;
  streak: number;
  lastActiveDay: string | null;
  freezes: number;
  hearts: number;
  heartsAt: number;
  xpByDay: Record<string, number>;
  dailyGoal: number;
  lessonsDone: number;
  perfectLessons: number;
  badges: string[];
}

export const newProgress = (now: number): Progress => ({
  xp: 0, streak: 0, lastActiveDay: null, freezes: 0, hearts: MAX_HEARTS, heartsAt: now,
  xpByDay: {}, dailyGoal: 30, lessonsDone: 0, perfectLessons: 0, badges: [],
});

/** Yerel saat dilimine göre YYYY-MM-DD */
export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** Uygulama açıldığında: kaçırılan günleri dondurucuyla kapat ya da seriyi sıfırla. */
export function settleStreak(p: Progress, now: number): Progress {
  if (!p.lastActiveDay) return p;
  const missed = daysBetween(p.lastActiveDay, dayKey(now)) - 1;
  if (missed <= 0) return p;
  if (missed <= p.freezes) {
    // Takvim günü olarak dün (24 saat çıkarmak yaz saati geçişinde yanlış gün verir)
    const d = new Date(now);
    const yesterday = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime());
    return { ...p, freezes: p.freezes - missed, lastActiveDay: yesterday };
  }
  return { ...p, streak: 0 };
}

export function heartsNow(p: Progress, now: number): { hearts: number; heartsAt: number; nextInMs: number | null } {
  if (p.hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, heartsAt: now, nextInMs: null };
  // now, heartsAt değerinden eski olabilir (arayüz saati 30 sn’de bir güncellenir) — negatif kazanç olmamalı
  const gained = Math.max(0, Math.floor((now - p.heartsAt) / HEART_REFILL_MS));
  const hearts = Math.min(MAX_HEARTS, p.hearts + gained);
  const heartsAt = hearts >= MAX_HEARTS ? now : p.heartsAt + gained * HEART_REFILL_MS;
  return { hearts, heartsAt, nextInMs: hearts >= MAX_HEARTS ? null : heartsAt + HEART_REFILL_MS - now };
}

export function loseHeart(p: Progress, now: number): Progress {
  const h = heartsNow(p, now);
  const full = h.hearts >= MAX_HEARTS;
  return { ...p, hearts: Math.max(0, h.hearts - 1), heartsAt: full ? now : h.heartsAt };
}

export function gainHeart(p: Progress, now: number): Progress {
  const h = heartsNow(p, now);
  return { ...p, hearts: Math.min(MAX_HEARTS, h.hearts + 1), heartsAt: h.heartsAt };
}

export interface LessonResult { correct: number; total: number; mistakes: number; practice?: boolean }

export function lessonXp(r: LessonResult): number {
  const base = r.practice ? 5 : 10;
  const accuracy = r.total ? r.correct / r.total : 0;
  return base + Math.round(accuracy * 5) + (r.mistakes === 0 ? 5 : 0);
}

export const BADGES = ['first_lesson', 'streak_3', 'streak_7', 'streak_30', 'xp_100', 'xp_1000', 'perfect_5', 'lessons_25'] as const;

function earned(p: Progress): string[] {
  const b: string[] = [];
  if (p.lessonsDone >= 1) b.push('first_lesson');
  if (p.streak >= 3) b.push('streak_3');
  if (p.streak >= 7) b.push('streak_7');
  if (p.streak >= 30) b.push('streak_30');
  if (p.xp >= 100) b.push('xp_100');
  if (p.xp >= 1000) b.push('xp_1000');
  if (p.perfectLessons >= 5) b.push('perfect_5');
  if (p.lessonsDone >= 25) b.push('lessons_25');
  return b;
}

export function completeLesson(p0: Progress, r: LessonResult, now: number): { progress: Progress; xp: number; newBadges: string[]; streakUp: boolean } {
  const p = settleStreak(p0, now);
  const today = dayKey(now);
  const xp = lessonXp(r);
  const first = p.lastActiveDay !== today;
  const streak = first ? p.streak + 1 : p.streak;
  // Her 7 günlük seride 1 dondurucu (en fazla 2)
  const freezes = first && streak > 0 && streak % 7 === 0 ? Math.min(2, p.freezes + 1) : p.freezes;
  const next: Progress = {
    ...p,
    xp: p.xp + xp,
    streak,
    freezes,
    lastActiveDay: today,
    xpByDay: { ...p.xpByDay, [today]: (p.xpByDay[today] ?? 0) + xp },
    lessonsDone: p.lessonsDone + 1,
    perfectLessons: p.perfectLessons + (r.mistakes === 0 ? 1 : 0),
  };
  const newBadges = earned(next).filter((b) => !p.badges.includes(b));
  next.badges = [...p.badges, ...newBadges];
  return { progress: next, xp, newBadges, streakUp: first };
}

export const level = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1;
export const levelStart = (lv: number) => (lv - 1) ** 2 * 50;
