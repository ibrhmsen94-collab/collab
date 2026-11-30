/** LingoFox sunucusu istemcisi. API anahtarı uygulamada YOKTUR; tüm YZ çağrıları sunucudan geçer. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
// Üretimde yalnızca HTTPS; düz HTTP sadece yerel geliştirme adreslerine izinli
export const apiConfigured =
  /^https:\/\/[^/\s]+/.test(API_URL) || /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d+\.\d+)(:\d+)?$/.test(API_URL);

export type ApiError = 'rate' | 'quota' | 'refused' | 'network' | 'unauthorized' | 'invalid' | 'server';

export class ApiFail extends Error {
  constructor(public code: ApiError) { super(code); }
}

async function req<T>(path: string, init: { method?: string; body?: unknown; token?: string | null }): Promise<T> {
  if (!apiConfigured) throw new ApiFail('network');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'POST',
      headers: {
        'content-type': 'application/json',
        ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: ctl.signal,
    });
  } catch {
    throw new ApiFail('network');
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return (await res.json()) as T;
  const code = ((await res.json().catch(() => ({}))) as { error?: string }).error;
  if (res.status === 401) throw new ApiFail('unauthorized');
  if (res.status === 429) throw new ApiFail(code === 'quota' ? 'quota' : 'rate');
  if (res.status === 422) throw new ApiFail('refused');
  if (res.status === 400) throw new ApiFail('invalid');
  throw new ApiFail('server');
}

export interface ChatMsg { role: 'user' | 'assistant'; content: string; sig?: string }
export interface TutorReply { reply: string; translation: string; correction: string | null; tip: string | null; sig: string }
export type Scenario = 'free' | 'cafe' | 'hotel' | 'directions' | 'introductions' | 'shopping' | 'doctor';
export type Level = 'beginner' | 'elementary' | 'intermediate' | 'advanced';

export const api = {
  google: (idToken: string) => req<{ token: string; name: string | null }>('/v1/auth/google', { body: { idToken } }),
  guest: () => req<{ token: string }>('/v1/auth/guest', { body: {} }),
  tutor: (token: string, b: { target: string; ui: string; level: Level; scenario: Scenario; messages: ChatMsg[] }) =>
    req<TutorReply>('/v1/ai/tutor', { token, body: b }),
  explain: (token: string, b: { target: string; ui: string; prompt: string; expected: string; given: string }) =>
    req<{ explanation: string }>('/v1/ai/explain', { token, body: b }),
  unit: (token: string, b: { target: string; words: { id: string; en: string }[] }) =>
    req<{ items: { id: string; text: string; romanization: string | null }[] }>('/v1/ai/unit', { token, body: b }),
  registerPush: (token: string, pushToken: string) => req<{ ok: true }>('/v1/push/register', { token, body: { token: pushToken } }),
  deletePush: (token: string) => req<{ ok: true }>('/v1/push', { token, method: 'DELETE' }),
  deleteMe: (token: string) => req<{ ok: true }>('/v1/me', { token, method: 'DELETE' }),
};

export type ErrKey = 'err.rate' | 'err.quota' | 'err.refused' | 'err.network' | 'err.unauthorized';
export function errKey(e: unknown): ErrKey {
  if (!(e instanceof ApiFail)) return 'err.network';
  return e.code === 'rate' || e.code === 'quota' || e.code === 'refused' || e.code === 'unauthorized' ? `err.${e.code}` : 'err.network';
}
