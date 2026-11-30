// Gerçek dinleyici + fetch ile SSE: gövde okunduktan sonra istek iptal EDİLMEMELİ;
// istemci bağlantıyı kapatırsa SDK'ya giden sinyal iptal edilmeli.
import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { config, NOW } from './helpers';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sinyali gözeten sahte istemci: her olay arasında bekler, iptalde SDK gibi APIUserAbortError fırlatır. */
function signalAwareClient(chunks: string[], delayMs = 30) {
  const seen: { aborted: boolean } = { aborted: false };
  const client = {
    beta: {
      messages: {
        toolRunner(_params: any, opts: { signal?: AbortSignal }) {
          const check = () => {
            if (opts.signal?.aborted) {
              seen.aborted = true;
              throw new Anthropic.APIUserAbortError();
            }
          };
          return {
            async *[Symbol.asyncIterator]() {
              yield {
                async *[Symbol.asyncIterator]() {
                  for (const c of chunks) {
                    await sleep(delayMs);
                    check();
                    yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: c } };
                  }
                },
                finalMessage: async () => {
                  check();
                  return { stop_reason: 'end_turn', usage: { input_tokens: 5, output_tokens: 3 } };
                },
              };
            },
          };
        },
      },
    },
  };
  return { client: client as any, seen };
}

let close: (() => Promise<void>) | null = null;
afterEach(async () => {
  await close?.();
  close = null;
});

async function listen(client: any, extra: Record<string, string> = {}) {
  const a = await buildApp({ config: config(extra), now: () => NOW, anthropic: client });
  await a.listen({ port: 0, host: '127.0.0.1' });
  close = () => a.close();
  const addr = a.server.address() as { port: number };
  return `http://127.0.0.1:${addr.port}`;
}

const body = JSON.stringify({ messages: [{ role: 'user', content: 'Merhaba' }], lang: 'tr' });

describe('SSE (gerçek HTTP)', () => {
  it('gövde okunduktan sonra akış iptal edilmez; tüm olaylar gelir', async () => {
    const f = signalAwareClient(['Bir ', 'iki ', 'üç']);
    const base = await listen(f.client);
    const res = await fetch(`${base}/api/assistant/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    expect(res.status).toBe(200);
    const events = (await res.text()).trim().split('\n\n').map((l) => JSON.parse(l.replace(/^data: /, '')));
    expect(events.map((e) => e.type)).toEqual(['text', 'text', 'text', 'done']);
    expect(events.map((e) => e.text ?? '').join('')).toBe('Bir iki üç');
    expect(events.some((e) => e.code === 'aborted')).toBe(false);
    expect(events[3].usage).toBeUndefined(); // iç kullanım bilgisi istemciye gönderilmez
    expect(f.seen.aborted).toBe(false);
  });
  it('istemci bağlantıyı keserse SDK sinyali iptal edilir', async () => {
    const f = signalAwareClient(Array.from({ length: 30 }, (_, i) => `p${i} `), 40);
    const base = await listen(f.client);
    const ctrl = new AbortController();
    const res = await fetch(`${base}/api/assistant/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: ctrl.signal });
    const reader = res.body!.getReader();
    await reader.read(); // ilk parça geldi
    ctrl.abort();
    await sleep(300);
    expect(f.seen.aborted).toBe(true);
  });
  it('günlük asistan bütçesi: istek sayısı ve kullanılan token', async () => {
    const f = signalAwareClient(['x'], 1);
    const base = await listen(f.client, { ASSISTANT_DAILY_REQUESTS: '2' });
    const post = () => fetch(`${base}/api/assistant/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(200);
    const r = await post();
    expect(r.status).toBe(429);
    expect((await r.json()).error).toBe('assistant_budget_exceeded');
    await close?.();
    const g = signalAwareClient(['x'], 1);
    const base2 = await listen(g.client, { ASSISTANT_DAILY_TOKENS: '8' }); // her istek 5+3=8 token
    const post2 = () => fetch(`${base2}/api/assistant/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    expect((await (await post2()).text())).toContain('"done"');
    const r2 = await post2();
    expect(r2.status).toBe(429);
    expect((await r2.json()).reason).toBe('tokens');
  });
});
