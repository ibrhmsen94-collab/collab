import type { AiTerms } from './data/course';
import { LANGS } from './data/languages';
import { newProgress, type Progress } from './engine/game';
import type { Card } from './engine/srs';
import type { Ui } from './i18n';
import type { Level } from './services/api';

export interface Settings {
  ui: Ui;
  target: string;
  level: Level;
  remindersOn: boolean;
  reminderHour: number;
  onboarded: boolean;
}

export interface Data {
  v: 1;
  settings: Settings;
  progress: Progress;
  /** dil → ünite → tamamlanma sayısı */
  units: Record<string, Record<string, number>>;
  /** dil → kavram → kart */
  cards: Record<string, Record<string, Card>>;
  aiTerms: AiTerms;
}

export const STORAGE_KEY = 'lingofox:v1';

export const defaults = (now: number, ui: Ui): Data => ({
  v: 1,
  settings: { ui, target: ui === 'en' ? 'es' : 'en', level: 'beginner', remindersOn: true, reminderHour: 19, onboarded: false },
  progress: newProgress(now),
  units: {}, cards: {}, aiTerms: {},
});

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d;

/** Bozuk/eski/elle değiştirilmiş veriyi güvenle varsayılanlarla birleştirir. */
export function parseData(raw: string | null, now: number, ui: Ui): Data {
  const d = defaults(now, ui);
  if (!raw) return d;
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return d; }
  if (!isObj(j) || j.v !== 1) return d;
  const s = isObj(j.settings) ? j.settings : {};
  const p = isObj(j.progress) ? j.progress : {};
  const codes = new Set(LANGS.map((l) => l.code));
  const out: Data = {
    v: 1,
    settings: {
      ui: s.ui === 'en' || s.ui === 'tr' || s.ui === 'de' ? s.ui : d.settings.ui,
      target: typeof s.target === 'string' && codes.has(s.target) ? s.target : d.settings.target,
      level: ['beginner', 'elementary', 'intermediate', 'advanced'].includes(s.level as string) ? (s.level as Level) : 'beginner',
      remindersOn: typeof s.remindersOn === 'boolean' ? s.remindersOn : true,
      reminderHour: Math.round(num(s.reminderHour, 19, 0, 23)),
      onboarded: s.onboarded === true,
    },
    progress: {
      ...d.progress,
      xp: num(p.xp, 0), streak: num(p.streak, 0), freezes: num(p.freezes, 0, 0, 2),
      hearts: num(p.hearts, 5, 0, 5), heartsAt: num(p.heartsAt, now),
      lastActiveDay: typeof p.lastActiveDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastActiveDay) ? p.lastActiveDay : null,
      xpByDay: isObj(p.xpByDay) ? (p.xpByDay as Record<string, number>) : {},
      dailyGoal: [10, 30, 50, 80].includes(p.dailyGoal as number) ? (p.dailyGoal as number) : 30,
      lessonsDone: num(p.lessonsDone, 0), perfectLessons: num(p.perfectLessons, 0),
      badges: Array.isArray(p.badges) ? p.badges.filter((b): b is string => typeof b === 'string') : [],
    },
    units: isObj(j.units) ? (j.units as Data['units']) : {},
    cards: isObj(j.cards) ? (j.cards as Data['cards']) : {},
    aiTerms: isObj(j.aiTerms) ? (j.aiTerms as AiTerms) : {},
  };
  if (out.settings.target === out.settings.ui) out.settings.target = out.settings.ui === 'en' ? 'es' : 'en';
  return out;
}
