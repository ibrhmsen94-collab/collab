/** Leitner tarzı aralıklı tekrar. Kutu arttıkça tekrar aralığı uzar. */
export interface Card { box: number; due: number; seen: number; wrong: number }
export const INTERVAL_DAYS = [0, 1, 2, 4, 7, 15, 30];
const DAY = 86_400_000;

export function review(card: Card | undefined, correct: boolean, now: number): Card {
  const c = card ?? { box: 0, due: now, seen: 0, wrong: 0 };
  const box = correct ? Math.min(c.box + 1, INTERVAL_DAYS.length - 1) : Math.max(0, c.box - 2);
  return { box, due: now + INTERVAL_DAYS[box] * DAY, seen: c.seen + 1, wrong: c.wrong + (correct ? 0 : 1) };
}

/** Vadesi gelmiş kartlar, en zayıf olan önce */
export function dueIds(cards: Record<string, Card>, now: number, limit = 8): string[] {
  return Object.entries(cards)
    .filter(([, c]) => c.due <= now)
    .sort(([, a], [, b]) => a.box - b.box || b.wrong - a.wrong || a.due - b.due)
    .slice(0, limit)
    .map(([id]) => id);
}

export const strength = (c?: Card) => (c ? c.box / (INTERVAL_DAYS.length - 1) : 0);
