import { buildApp, type AppDeps } from '../src/app';
import { loadConfig } from '../src/config';

export const NOW = Date.UTC(2026, 10, 27, 15, 0, 0);

export function config(extra: Record<string, string> = {}) {
  return loadConfig({ DATA_MODE: 'mock', LOG_LEVEL: 'silent', ...extra });
}

export async function app(extra: Record<string, string> = {}, deps: Partial<AppDeps> = {}) {
  const a = await buildApp({ config: config(extra), now: () => NOW, anthropic: null, ...deps });
  await a.ready();
  return a;
}

/** URL → yanıt eşlemesiyle sahte fetch; çağrılan URL'leri kaydeder. */
export function fakeFetch(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const fn = (async (input: URL | string) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) return new Response('not found', { status: 404 });
    const body = routes[key];
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 200 });
  }) as unknown as typeof fetch;
  return Object.assign(fn, { calls });
}
