import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getLocales } from 'expo-localization';
import { recordUsage } from './core/passive';
import { STORAGE_KEY, emptyData, parseData, serialize, withSession } from './core/storage';
import type { AppData, Lang, Session, Settings, UsageEvent } from './core/types';
import { translator, type T } from './i18n';

interface Store {
  data: AppData;
  t: T;
  setSettings: (patch: Partial<Settings>) => void;
  addSession: (s: Session) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  removeSession: (id: string) => void;
  logUsage: (e: UsageEvent) => void;
  /** Pasif tahmin reddedildi: o ana kadarki kullanım olayları atılır, aynı aralık yeniden sorulmaz. */
  trimUsage: (until: number) => void;
  deleteAll: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === 'tr' ? 'tr' : 'en';
  } catch {
    return 'tr';
  }
}

function initialData(): AppData {
  const d = emptyData();
  d.settings.lang = deviceLang();
  return d;
}

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: AppData };

export function StoreProvider({ children, fallback, renderError }: {
  children: ReactNode;
  fallback: ReactNode;
  /** Kayıtlar okunamadığında gösterilir; bu durumda depoya hiçbir şey yazılmaz. */
  renderError: (a: { retry: () => void; reset: () => void }) => ReactNode;
}) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(() => {
    setState({ status: 'loading' });
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => setState({ status: 'ready', data: raw ? parseData(raw) : initialData() }))
      .catch(() => setState({ status: 'error' }));
  }, []);
  useEffect(load, [load]);

  const reset = useCallback(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => (raw ? AsyncStorage.setItem(`${STORAGE_KEY}:corrupt`, raw) : undefined))
      .catch(() => {})
      .then(() => setState({ status: 'ready', data: initialData() }));
  }, []);

  const data = state.status === 'ready' ? state.data : null;
  useEffect(() => {
    if (!data) return;
    // Sık yazımı (ör. kullanım olayları) tek yazıma indir
    const id = setTimeout(() => AsyncStorage.setItem(STORAGE_KEY, serialize(data)).catch((e) => console.warn('Kayıt yazılamadı', e)), 300);
    return () => clearTimeout(id);
  }, [data]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setState((s) => (s.status === 'ready' ? { status: 'ready', data: fn(s.data) } : s));
  }, []);
  const setSettings = useCallback((p: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...p } })), [update]);
  const addSession = useCallback((s: Session) => update((d) => ({ ...d, sessions: withSession(d.sessions, s) })), [update]);
  const updateSession = useCallback(
    (id: string, p: Partial<Session>) => update((d) => ({ ...d, sessions: d.sessions.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    [update],
  );
  const removeSession = useCallback((id: string) => update((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== id) })), [update]);
  const logUsage = useCallback((e: UsageEvent) => update((d) => {
    const usage = recordUsage(d.usage, e);
    return usage === d.usage ? d : { ...d, usage };
  }), [update]);
  const trimUsage = useCallback((until: number) => update((d) => ({ ...d, usage: d.usage.filter((e) => e.t >= until) })), [update]);
  const deleteAll = useCallback(async () => {
    await AsyncStorage.multiRemove([STORAGE_KEY, `${STORAGE_KEY}:corrupt`, `${STORAGE_KEY}:live`]);
    update(() => initialData());
  }, [update]);

  const lang = data?.settings.lang;
  const t = useMemo(() => translator(lang ?? 'tr'), [lang]);
  const value = useMemo<Store | null>(
    () => data && { data, t, setSettings, addSession, updateSession, removeSession, logUsage, trimUsage, deleteAll },
    [data, t, setSettings, addSession, updateSession, removeSession, logUsage, trimUsage, deleteAll],
  );

  if (state.status === 'error') return <>{renderError({ retry: load, reset })}</>;
  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider eksik');
  return s;
}
