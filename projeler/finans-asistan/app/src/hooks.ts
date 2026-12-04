import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Quote } from '../../shared/types';
import { useStore } from './store';

/** Toplu fiyat sorgusu + uygulama öndeyken periyodik yenileme. */
export function useQuotes(symbols: string[], enabled = true) {
  const { api, data, mode } = useStore();
  const key = [...new Set(symbols)].sort().join(',');
  const [quotes, setQuotes] = useState<Map<string, Quote>>(new Map());
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    if (!key) {
      setQuotes(new Map());
      setLoading(false);
      return;
    }
    try {
      const qs = await api.quotes(key.split(','));
      setQuotes(new Map(qs.map((q) => [q.symbol, q])));
    } catch {
      /* son değerler korunur */
    } finally {
      setLoading(false);
    }
  }, [api, key]);
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    let active = AppState.currentState !== 'background';
    const id = setInterval(() => active && void refresh(), data.settings.pollSec * 1000);
    const sub = AppState.addEventListener('change', (s) => {
      active = s === 'active';
      if (active) void refresh();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [refresh, enabled, data.settings.pollSec, mode]);
  return { quotes, loading, refresh };
}

/** Basit asenkron yükleyici; bağımlılık değişince yeniden çalışır, eski yanıtları yok sayar. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const seq = useRef(0);
  const run = useCallback(() => {
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => n === seq.current && setState({ data, loading: false }),
      (error) => n === seq.current && setState({ error, loading: false }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(run, [run]);
  return { ...state, reload: run };
}
