import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { ApiClient, type Mode } from './api/client';
import { parseData, parseSecure, type Data, type SecureSettings, type Settings } from './core/storage';
import { translator, type Lang, type T } from './i18n';

export const DATA_KEY = 'fa:data:v1';
const SECURE_KEY = 'fa_secure_v1';

export function deviceLang(): Lang {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'tr' || code === 'de' ? code : 'en';
}

export const DEFAULT_SERVER: string = (Constants.expoConfig?.extra as { defaultServerUrl?: string } | undefined)?.defaultServerUrl ?? 'http://localhost:8787';

// Hassas ayarlar: iOS Keychain / Android Keystore (SecureStore). Web'de SecureStore yok → AsyncStorage (güvenli değildir).
const secure = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') return AsyncStorage.getItem(SECURE_KEY);
    return SecureStore.getItemAsync(SECURE_KEY);
  },
  async set(v: string) {
    if (Platform.OS === 'web') return AsyncStorage.setItem(SECURE_KEY, v);
    return SecureStore.setItemAsync(SECURE_KEY, v, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
  async clear() {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(SECURE_KEY);
    return SecureStore.deleteItemAsync(SECURE_KEY);
  },
};

interface Store {
  data: Data;
  sec: SecureSettings;
  t: T;
  lang: Lang;
  api: ApiClient;
  mode: Mode;
  update: (fn: (d: Data) => Data) => void;
  setSettings: (p: Partial<Settings>) => void;
  setSecure: (p: Partial<SecureSettings>) => void;
  toggleWatch: (symbol: string) => void;
  resetAll: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

/** Arka plan görevi için: kayıtlı sunucu adresi (kilitliyken okunamazsa varsayılan). */
export async function loadServerUrl(): Promise<string> {
  try {
    return parseSecure(await secure.get(), DEFAULT_SERVER).serverUrl;
  } catch {
    return DEFAULT_SERVER;
  }
}

export async function loadData(): Promise<Data> {
  return parseData(await AsyncStorage.getItem(DATA_KEY), deviceLang());
}

export async function saveData(d: Data) {
  await AsyncStorage.setItem(DATA_KEY, JSON.stringify(d));
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [sec, setSec] = useState<SecureSettings | null>(null);
  const [mode, setMode] = useState<Mode>('demo');
  const secRef = useRef<SecureSettings | null>(null);
  const api = useMemo(
    () =>
      new ApiClient(DEFAULT_SERVER, {
        loadToken: async () => secRef.current?.deviceToken ?? null,
        saveToken: async (deviceToken) => {
          const next = { ...(secRef.current as SecureSettings), deviceToken };
          secRef.current = next;
          setSec(next);
          await secure.set(JSON.stringify(next));
        },
      }),
    [],
  );

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [d, s] = await Promise.all([loadData(), secure.get().then((r) => parseSecure(r, DEFAULT_SERVER)).catch(() => parseSecure(null, DEFAULT_SERVER))]);
      if (!alive) return;
      secRef.current = s;
      api.setBaseUrl(s.serverUrl);
      setSec(s);
      setData(d);
      void api.probe(true);
    })();
    const off = api.onMode(setMode);
    return () => {
      alive = false;
      off();
    };
  }, [api]);

  // Yazmaları birleştir (art arda değişikliklerde tek kayıt)
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsaved = useRef<Data | null>(null);
  const flush = useCallback(() => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
    if (unsaved.current) void saveData(unsaved.current);
    unsaved.current = null;
  }, []);
  const update = useCallback((fn: (d: Data) => Data) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      unsaved.current = next;
      if (pending.current) clearTimeout(pending.current);
      pending.current = setTimeout(flush, 150);
      return next;
    });
  }, [flush]);
  // Uygulama arka plana geçerken / sayfa kapanırken bekleyen yazmayı hemen yap
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st !== 'active' && flush());
    const g = globalThis as { addEventListener?: (e: string, f: () => void) => void; removeEventListener?: (e: string, f: () => void) => void };
    if (Platform.OS === 'web') g.addEventListener?.('pagehide', flush);
    return () => {
      sub.remove();
      if (Platform.OS === 'web') g.removeEventListener?.('pagehide', flush);
    };
  }, [flush]);

  const setSettings = useCallback((p: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...p } })), [update]);
  const setSecure = useCallback(
    (p: Partial<SecureSettings>) => {
      const next = { ...(secRef.current as SecureSettings), ...p };
      if (p.serverUrl && p.serverUrl !== secRef.current?.serverUrl) {
        next.deviceToken = undefined;
        api.setBaseUrl(p.serverUrl);
        void api.probe(true);
      }
      secRef.current = next;
      setSec(next);
      void secure.set(JSON.stringify(next));
    },
    [api],
  );
  const toggleWatch = useCallback(
    (symbol: string) => update((d) => ({ ...d, watchlist: d.watchlist.includes(symbol) ? d.watchlist.filter((s) => s !== symbol) : [...d.watchlist, symbol] })),
    [update],
  );
  const resetAll = useCallback(async () => {
    await AsyncStorage.removeItem(DATA_KEY);
    await secure.clear();
    const s = parseSecure(null, DEFAULT_SERVER);
    secRef.current = s;
    api.setBaseUrl(s.serverUrl);
    setSec(s);
    setData(parseData(null, deviceLang()));
  }, [api]);

  const lang = data?.settings.lang ?? 'en';
  const t = useMemo(() => translator(lang), [lang]);
  const value = useMemo<Store | null>(
    () => (data && sec ? { data, sec, t, lang, api, mode, update, setSettings, setSecure, toggleWatch, resetAll } : null),
    [data, sec, t, lang, api, mode, update, setSettings, setSecure, toggleWatch, resetAll],
  );
  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
