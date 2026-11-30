// Dış istekler için güvenli fetch: sabit host allowlist (SSRF koruması), zaman aşımı, boyut sınırı.

export const ALLOWED_HOSTS = new Set([
  'query1.finance.yahoo.com',
  'query2.finance.yahoo.com',
  'api.coingecko.com',
  'api.frankfurter.dev',
  'feeds.finance.yahoo.com',
  'finance.yahoo.com',
  'search.cnbc.com',
  'www.investing.com',
  'feeds.content.dowjones.io',
]);

export class UpstreamError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = 'UpstreamError';
  }
}

export function assertAllowedUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new UpstreamError('invalid url');
  }
  if (u.protocol !== 'https:') throw new UpstreamError('only https allowed');
  if (!ALLOWED_HOSTS.has(u.hostname)) throw new UpstreamError(`host not allowed: ${u.hostname}`);
  if (u.username || u.password || (u.port && u.port !== '443')) throw new UpstreamError('url not allowed');
  return u;
}

export type Fetcher = typeof fetch;

export async function safeFetchText(url: string, opts: { fetcher?: Fetcher; timeoutMs?: number; maxBytes?: number; accept?: string } = {}): Promise<string> {
  const u = assertAllowedUrl(url);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await (opts.fetcher ?? fetch)(u, {
      signal: ctrl.signal,
      redirect: 'error', // yönlendirme ile allowlist dışına çıkılmasın
      headers: { accept: opts.accept ?? 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; market-client/1.0)' },
    });
    if (!res.ok) throw new UpstreamError(`upstream ${res.status}`, res.status);
    const max = opts.maxBytes ?? 2_000_000;
    const len = Number(res.headers.get('content-length') ?? 0);
    if (len > max) throw new UpstreamError('response too large');
    const text = await res.text();
    if (text.length > max) throw new UpstreamError('response too large');
    return text;
  } catch (e) {
    if (e instanceof UpstreamError) throw e;
    throw new UpstreamError((e as Error).name === 'AbortError' ? 'upstream timeout' : 'upstream unreachable');
  } finally {
    clearTimeout(timer);
  }
}

export async function safeFetchJson<T = unknown>(url: string, opts: Parameters<typeof safeFetchText>[1] = {}): Promise<T> {
  const t = await safeFetchText(url, opts);
  try {
    return JSON.parse(t) as T;
  } catch {
    throw new UpstreamError('invalid json');
  }
}
