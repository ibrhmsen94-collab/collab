import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { Term } from './data/course';
import { langOf } from './data/languages';
import { completeLesson, dayKey, gainHeart, heartsNow, loseHeart, settleStreak, type LessonResult } from './engine/game';
import { review } from './engine/srs';
import { defaultUi, makeT, type T } from './i18n';
import { api, ApiFail } from './services/api';
import { getPushToken, syncReminders } from './services/notifications';
import { loadSession, saveSession, type StoredSession } from './services/session';
import { parseData, STORAGE_KEY, type Data, type Settings } from './storage';

export interface Outcome { xp: number; newBadges: string[]; streakUp: boolean; streak: number; accuracy: number }

interface Ctx {
  data: Data;
  t: T;
  session: StoredSession | null;
  now: number;
  hearts: number;
  nextHeartMs: number | null;
  setSettings: (s: Partial<Settings>) => void;
  setDailyGoal: (g: number) => void;
  answer: (conceptId: string, correct: boolean, costHeart?: boolean) => void;
  finishLesson: (unitId: string | null, r: LessonResult) => Outcome;
  setAiTerms: (lang: string, terms: Record<string, Term>) => void;
  signIn: (s: StoredSession) => Promise<void>;
  signOut: () => Promise<void>;
  /** YZ çağrısı: oturum yoksa misafir açar; süresi dolan misafir oturumunu bir kez yeniler */
  withToken: <R>(f: (token: string) => Promise<R>) => Promise<R>;
  resetAll: () => Promise<void>;
}

const C = createContext<Ctx | null>(null);
export const useApp = () => {
  const v = useContext(C);
  if (!v) throw new Error('AppProvider eksik');
  return v;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [now, setNow] = useState(Date.now());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const ui = defaultUi(getLocales()[0]?.languageCode ?? undefined);
      const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      const d = parseData(raw, Date.now(), ui);
      setData({ ...d, progress: settleStreak(d.progress, Date.now()) });
      setSession(await loadSession());
    })();
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(Date.now()));
    return () => { clearInterval(tick); sub.remove(); };
  }, []);

  // Kaydet (kısa gecikmeli)
  useEffect(() => {
    if (!data) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {}); }, 300);
  }, [data]);

  const t = useMemo(() => makeT(data?.settings.ui ?? 'en'), [data?.settings.ui]);

  // Hatırlatmaları güncel tut
  const remKey = data ? `${data.settings.remindersOn}|${data.settings.reminderHour}|${data.progress.lastActiveDay}|${data.progress.streak}|${data.settings.target}|${data.settings.ui}|${data.settings.onboarded}` : '';
  useEffect(() => {
    if (!data?.settings.onboarded) return;
    syncReminders({
      enabled: data.settings.remindersOn, hour: data.settings.reminderHour,
      doneToday: data.progress.lastActiveDay === dayKey(Date.now()), streak: data.progress.streak,
      langName: langOf(data.settings.target).native, t,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remKey]);

  // Oturum varsa (misafir veya Google) her açılışta push jetonunu kaydet
  useEffect(() => {
    if (!session || !data?.settings.remindersOn) return;
    getPushToken().then((push) => { if (push) api.registerPush(session.token, push).catch(() => {}); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, data?.settings.remindersOn]);

  const update = useCallback((f: (d: Data) => Data) => setData((d) => (d ? f(d) : d)), []);

  const ctx = useMemo<Ctx | null>(() => {
    if (!data) return null;
    const h = heartsNow(data.progress, now);
    const target = data.settings.target;
    const newGuest = async () => {
      const g = await api.guest();
      const s: StoredSession = { token: g.token, kind: 'guest', name: null };
      await saveSession(s);
      setSession(s);
      return s.token;
    };
    const withToken = async <R,>(f: (token: string) => Promise<R>): Promise<R> => {
      const token = session?.token ?? (await newGuest());
      try {
        return await f(token);
      } catch (e) {
        if (e instanceof ApiFail && e.code === 'unauthorized') {
          await saveSession(null);
          setSession(null);
          if (session?.kind !== 'google') return f(await newGuest());
        }
        throw e;
      }
    };
    return {
      data, t, session, now, hearts: h.hearts, nextHeartMs: h.nextInMs,
      setSettings: (s) => update((d) => {
        const settings = { ...d.settings, ...s };
        // Hedef dil arayüz diliyle aynı olamaz
        if (settings.target === settings.ui) settings.target = settings.ui === 'en' ? 'es' : 'en';
        return { ...d, settings };
      }),
      setDailyGoal: (g) => update((d) => ({ ...d, progress: { ...d.progress, dailyGoal: g } })),
      answer: (id, correct, costHeart = true) => update((d) => {
        const cards = d.cards[target] ?? {};
        const progress = correct || !costHeart ? d.progress : loseHeart(d.progress, Date.now());
        return { ...d, progress, cards: { ...d.cards, [target]: { ...cards, [id]: review(cards[id], correct, Date.now()) } } };
      }),
      finishLesson: (unitId, r) => {
        const res = completeLesson(data.progress, r, Date.now());
        const progress = r.practice ? gainHeart(res.progress, Date.now()) : res.progress;
        update((d) => ({
          ...d,
          progress,
          units: unitId
            ? { ...d.units, [target]: { ...(d.units[target] ?? {}), [unitId]: (d.units[target]?.[unitId] ?? 0) + 1 } }
            : d.units,
        }));
        return { xp: res.xp, newBadges: res.newBadges, streakUp: res.streakUp, streak: res.progress.streak, accuracy: r.total ? r.correct / r.total : 0 };
      },
      setAiTerms: (lang, terms) => update((d) => ({ ...d, aiTerms: { ...d.aiTerms, [lang]: { ...(d.aiTerms[lang] ?? {}), ...terms } } })),
      signIn: async (s) => { await saveSession(s); setSession(s); },
      signOut: async () => {
        if (session) await api.deletePush(session.token).catch(() => {});
        await saveSession(null);
        setSession(null);
      },
      withToken,
      resetAll: async () => {
        if (session) await api.deleteMe(session.token).catch((e) => { if (!(e instanceof ApiFail)) throw e; });
        await saveSession(null);
        setSession(null);
        await AsyncStorage.removeItem(STORAGE_KEY);
        setData(parseData(null, Date.now(), data.settings.ui));
      },
    };
  }, [data, t, session, now, update]);

  if (!ctx) return null;
  return <C.Provider value={ctx}>{children}</C.Provider>;
}
