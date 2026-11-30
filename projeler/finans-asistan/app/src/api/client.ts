// Sunucu istemcisi: zaman aşımı, istek önbelleği (TTL + eşzamanlı istek birleştirme), toplu fiyat,
// sunucuya ulaşılamazsa yerleşik demo verisine geçiş. API anahtarı uygulamada YOKTUR.
import type { History, NewsItem, Position, Quote, Range, RiskProfile } from '../../../shared/types';
import { local } from './local';
import type { Analysis, AssistantEvent, ChatContext, ChatMessage, PortfolioRisk, Pretrade, PretradeRequest } from './types';

export type Mode = 'server' | 'demo';

type Listener = (m: Mode) => void;

export class ApiClient {
  mode: Mode = 'demo';
  assistantAvailable = false;
  private token: string | null = null;
  private cache = new Map<string, { v: unknown; exp: number }>();
  private inflight = new Map<string, Promise<unknown>>();
  private listeners = new Set<Listener>();
  private lastProbe = 0;

  constructor(public baseUrl: string, private opts: { timeoutMs?: number; now?: () => number; loadToken?: () => Promise<string | null>; saveToken?: (t: string) => Promise<void> } = {}) {}

  onMode(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private setMode(m: Mode) {
    if (m !== this.mode) {
      this.mode = m;
      this.listeners.forEach((l) => l(m));
    }
  }

  setBaseUrl(u: string) {
    this.baseUrl = u.replace(/\/+$/, '');
    this.cache.clear();
    this.lastProbe = 0;
  }

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  /** Sunucu sağlığını dener; başarısızsa demo moda geçer. */
  async probe(force = false): Promise<Mode> {
    if (!force && this.now() - this.lastProbe < 30_000) return this.mode;
    this.lastProbe = this.now();
    try {
      const h = await this.raw<{ ok: boolean; assistant: boolean; authRequired: boolean }>('/api/health', undefined, 4000);
      this.assistantAvailable = !!h.assistant;
      if (h.authRequired && !this.token) await this.ensureToken();
      this.setMode('server');
    } catch {
      this.assistantAvailable = false;
      this.setMode('demo');
    }
    return this.mode;
  }

  private async ensureToken() {
    this.token = (await this.opts.loadToken?.()) ?? null;
    if (this.token) return;
    const r = await this.raw<{ token: string }>('/api/device/register', { method: 'POST' });
    this.token = r.token;
    await this.opts.saveToken?.(r.token);
  }

  private async raw<T>(path: string, init?: RequestInit, timeoutMs = this.opts.timeoutMs ?? 8000): Promise<T> {
    if (!/^https?:\/\//.test(this.baseUrl)) throw new Error('no_server');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(this.baseUrl + path, {
        ...init,
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}), ...(init?.headers ?? {}) },
      });
      if (!res.ok) throw Object.assign(new Error(`http_${res.status}`), { status: res.status });
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Önbellekli istek; sunucu hatasında yerel demo yanıtına düşer. */
  private async get<T>(key: string, ttlMs: number, remote: () => Promise<T>, fallback: () => T): Promise<T> {
    const c = this.cache.get(key);
    if (c && c.exp > this.now()) return c.v as T;
    const p = this.inflight.get(key);
    if (p) return p as Promise<T>;
    const run = (async () => {
      if (this.mode === 'demo') await this.probe();
      let v: T;
      if (this.mode === 'server') {
        try {
          v = await remote();
        } catch (e) {
          const status = (e as { status?: number }).status;
          if (status && status < 500) throw e; // istemci hatası: demo'ya düşme
          this.setMode('demo');
          v = fallback();
        }
      } else v = fallback();
      this.cache.set(key, { v, exp: this.now() + ttlMs });
      if (this.cache.size > 300) this.cache.delete(this.cache.keys().next().value as string);
      return v;
    })().finally(() => this.inflight.delete(key));
    this.inflight.set(key, run);
    return run;
  }

  /** Toplu fiyat sorgusu (tek istek). */
  quotes(symbols: string[]): Promise<Quote[]> {
    const list = [...new Set(symbols)].sort();
    if (!list.length) return Promise.resolve([]);
    return this.get(`q:${list.join(',')}`, 10_000, async () => (await this.raw<{ quotes: Quote[] }>(`/api/quotes?symbols=${encodeURIComponent(list.join(','))}`)).quotes, () => local.quotes(list, this.now()).quotes);
  }

  history(symbol: string, range: Range): Promise<History> {
    const ttl = range === '1d' ? 60_000 : range === '5d' ? 120_000 : 600_000;
    return this.get(`h:${symbol}:${range}`, ttl, () => this.raw<History>(`/api/history?symbol=${encodeURIComponent(symbol)}&range=${range}`), () => local.history(symbol, range, this.now()));
  }

  analysis(symbol: string, range: Range = '1y'): Promise<Analysis> {
    return this.get(`a:${symbol}:${range}`, 300_000, () => this.raw<Analysis>(`/api/analysis?symbol=${encodeURIComponent(symbol)}&range=${range}`), () => local.analysis(symbol, range, this.now()));
  }

  news(symbol?: string): Promise<NewsItem[]> {
    const qs = symbol ? `?symbol=${encodeURIComponent(symbol)}&limit=20` : '?limit=30';
    return this.get(`n:${symbol ?? ''}`, 300_000, async () => (await this.raw<{ items: NewsItem[] }>(`/api/news${qs}`)).items, () => local.news(symbol, this.now()));
  }

  portfolioRisk(positions: Position[], cash: number, profile: RiskProfile): Promise<PortfolioRisk> {
    const key = `p:${profile}:${cash.toFixed(2)}:${positions.map((p) => `${p.symbol}:${p.qty}:${p.stopLoss ?? ''}`).join('|')}`;
    return this.get(key, 60_000, () => this.raw<PortfolioRisk>('/api/risk/portfolio', { method: 'POST', body: JSON.stringify({ positions, cash, profile }) }), () => local.portfolio(positions, cash, profile, this.now()));
  }

  async pretrade(r: PretradeRequest): Promise<Pretrade> {
    if (this.mode === 'server') {
      try {
        return await this.raw<Pretrade>('/api/risk/pretrade', { method: 'POST', body: JSON.stringify(r) });
      } catch (e) {
        if ((e as { status?: number }).status === 400) throw e;
        this.setMode('demo');
      }
    }
    return local.pretrade(r, this.now());
  }

  async registerPush(token: string): Promise<boolean> {
    if (this.mode !== 'server') return false;
    try {
      await this.raw('/api/push/register', { method: 'POST', body: JSON.stringify({ token }) });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Asistan sohbeti (SSE). Yerel ağda/web'de çalışan XHR ile artımlı okunur.
   * Dönen fonksiyon isteği iptal eder.
   */
  chat(body: { messages: ChatMessage[]; lang: string; context?: ChatContext }, onEvent: (e: AssistantEvent) => void, demoReply: () => string): () => void {
    if (this.mode !== 'server' || !this.assistantAvailable) return streamDemo(demoReply(), onEvent);
    const xhr = new XMLHttpRequest();
    let seen = 0;
    let buf = '';
    let ended = false;
    const flush = () => {
      buf += xhr.responseText.slice(seen);
      seen = xhr.responseText.length;
      let i: number;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 2);
        if (!line.startsWith('data:')) continue;
        try {
          const ev = JSON.parse(line.slice(5).trim()) as AssistantEvent;
          if (ev.type === 'done' || ev.type === 'error') ended = true;
          onEvent(ev);
        } catch {
          /* bozuk satır atlanır */
        }
      }
    };
    xhr.open('POST', `${this.baseUrl}/api/assistant/chat`);
    xhr.setRequestHeader('content-type', 'application/json');
    if (this.token) xhr.setRequestHeader('authorization', `Bearer ${this.token}`);
    xhr.onprogress = flush;
    xhr.onload = () => {
      if (xhr.status !== 200) {
        let code = `http_${xhr.status}`;
        try {
          code = JSON.parse(xhr.responseText).error ?? code;
        } catch {
          /* yok */
        }
        onEvent({ type: 'error', code, retryable: xhr.status === 429 || xhr.status >= 500 });
        return;
      }
      flush();
      if (!ended) onEvent({ type: 'done', stopReason: null });
    };
    xhr.onerror = () => onEvent({ type: 'error', code: 'network', retryable: true });
    xhr.send(JSON.stringify(body));
    return () => xhr.abort();
  }
}

/** Demo modunda yanıtı kelime kelime akıtır. */
export function streamDemo(text: string, onEvent: (e: AssistantEvent) => void, stepMs = 12): () => void {
  const words = text.split(/(\s+)/);
  let i = 0;
  let cancelled = false;
  onEvent({ type: 'notice', code: 'demo' });
  const tick = () => {
    if (cancelled) return;
    if (i >= words.length) return onEvent({ type: 'done', stopReason: 'end_turn' });
    onEvent({ type: 'text', text: words.slice(i, i + 6).join('') });
    i += 6;
    setTimeout(tick, stepMs);
  };
  setTimeout(tick, stepMs);
  return () => {
    cancelled = true;
  };
}
