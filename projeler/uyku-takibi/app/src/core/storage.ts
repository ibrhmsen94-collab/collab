import { DEFAULT_SETTINGS, type AppData, type Session, type Settings, type UsageEvent } from './types';

export const STORAGE_KEY = 'uyku-takibi:v1';
/** En fazla 24 saatlik oturum, en fazla 400 gece saklanır. */
const MAX_MIN = 1440;
const MAX_SESSIONS = 400;

export const emptyData = (): AppData => ({ version: 1, settings: { ...DEFAULT_SETTINGS }, sessions: [], usage: [] });

const int = (v: unknown, min: number, max: number, fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fb;
const bool = (v: unknown, fb: boolean) => (typeof v === 'boolean' ? v : fb);
const levels = (v: unknown, allowNoData = false): number[] | undefined =>
  Array.isArray(v)
    ? v.slice(0, MAX_MIN).map((x) => (typeof x === 'number' && Number.isFinite(x) ? (allowNoData && x < 0 ? -1 : Math.min(1, Math.max(0, x))) : allowNoData ? -1 : 0))
    : undefined;

export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    onboarded: bool(r.onboarded, d.onboarded),
    lang: r.lang === 'en' || r.lang === 'tr' ? r.lang : d.lang,
    goalMin: int(r.goalMin, 240, 720, d.goalMin),
    wakeMin: int(r.wakeMin, 0, 1439, d.wakeMin),
    smartWindow: int(r.smartWindow, 0, 60, d.smartWindow),
    wakeWhenRested: bool(r.wakeWhenRested, d.wakeWhenRested),
    bedtimeReminder: bool(r.bedtimeReminder, d.bedtimeReminder),
    windDownMin: int(r.windDownMin, 0, 120, d.windDownMin),
    morningSummary: bool(r.morningSummary, d.morningSummary),
    useMic: bool(r.useMic, d.useMic),
    passive: bool(r.passive, d.passive),
    appLock: bool(r.appLock, d.appLock),
  };
}

export function sanitizeSession(raw: unknown): Session | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const start = r.start;
  const end = r.end;
  if (typeof start !== 'number' || typeof end !== 'number' || !(end > start) || end - start > MAX_MIN * 60_000) return null;
  const source = r.source === 'sensor' || r.source === 'passive' || r.source === 'manual' ? r.source : null;
  if (!source) return null;
  const s: Session = {
    id: typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) ? r.id : `s${start}`,
    start, end, source,
    activity: levels(r.activity, true) ?? [],
  };
  const noise = levels(r.noise);
  if (noise?.length) s.noise = noise;
  if (typeof r.rating === 'number') s.rating = int(r.rating, 1, 5, 3);
  return s;
}

/** Depodan/içe aktarımdan gelen veriyi doğrular; tanınmayan alanları atar. Geçersizse hata fırlatır. */
export function parseData(json: string): AppData {
  const raw: unknown = JSON.parse(json);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('invalid');
  const r = raw as Record<string, unknown>;
  if (r.version !== 1 || !Array.isArray(r.sessions)) throw new Error('invalid');
  const sessions = r.sessions.map(sanitizeSession).filter((x): x is Session => !!x).slice(-MAX_SESSIONS);
  const usage = (Array.isArray(r.usage) ? r.usage : [])
    .filter((e): e is UsageEvent => !!e && typeof e.t === 'number' && typeof e.active === 'boolean')
    .map((e) => ({ t: e.t, active: e.active }))
    .slice(-500);
  return { version: 1, settings: sanitizeSettings(r.settings), sessions, usage };
}

export const serialize = (d: AppData) => JSON.stringify(d);

/** Oturum ekler; çakışan eski oturumların yerine geçer. */
export function withSession(list: Session[], s: Session): Session[] {
  return [...list.filter((x) => x.id !== s.id && !(x.start < s.end && x.end > s.start)), s]
    .sort((a, b) => a.start - b.start)
    .slice(-MAX_SESSIONS);
}
