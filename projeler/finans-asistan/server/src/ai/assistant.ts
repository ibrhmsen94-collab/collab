import Anthropic from '@anthropic-ai/sdk';
import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { MarketService } from '../providers/market';
import type { NewsService } from '../news/rss';
import type { ChatBodyT } from '../routes/schemas';
import { contextLine, SYSTEM_PROMPT } from './prompt';
import { buildTools } from './tools';

/** Tüm araç döngüsü turlarının toplam kullanımı. */
export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export type AssistantEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string }
  | { type: 'notice'; code: 'refusal' | 'max_tokens' | 'max_iterations' | 'fallback'; detail?: string }
  | { type: 'done'; stopReason: string | null; model?: string; usage: Usage }
  | { type: 'error'; code: string; retryable: boolean; usage?: Usage };

/** SDK'nin tipli hata sınıflarına göre hata zinciri (en özelden genele). */
export function mapError(e: unknown): { code: string; retryable: boolean } {
  // APIUserAbortError, APIError'dan türer: iptal kontrolü önce yapılmalı.
  if (e instanceof Anthropic.APIUserAbortError || (e as Error)?.name === 'AbortError') return { code: 'aborted', retryable: false };
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { code: 'assistant_auth', retryable: false };
  if (e instanceof Anthropic.RateLimitError) return { code: 'assistant_rate_limited', retryable: true };
  if (e instanceof Anthropic.BadRequestError) return { code: 'assistant_bad_request', retryable: false };
  if (e instanceof Anthropic.NotFoundError) return { code: 'assistant_model_not_found', retryable: false };
  if (e instanceof Anthropic.APIConnectionTimeoutError) return { code: 'assistant_timeout', retryable: true };
  if (e instanceof Anthropic.APIConnectionError) return { code: 'assistant_unreachable', retryable: true };
  if (e instanceof Anthropic.InternalServerError) return { code: 'assistant_upstream', retryable: true };
  if (e instanceof Anthropic.APIError) return { code: 'assistant_upstream', retryable: (e.status ?? 500) >= 500 };
  return { code: 'assistant_failed', retryable: false };
}

export interface AssistantDeps {
  client: Pick<Anthropic, 'beta'>;
  market: MarketService;
  news: NewsService;
  model: string;
  now?: () => Date;
}

export async function* runAssistant(deps: AssistantDeps, body: ChatBodyT, signal?: AbortSignal): AsyncGenerator<AssistantEvent> {
  const tools = buildTools(deps.market, deps.news);
  const msgs = body.messages;
  const ctx = contextLine(body.lang, body.context, (deps.now ?? (() => new Date()))());
  const messages: BetaMessageParam[] = msgs.map((m, i) =>
    i === msgs.length - 1 ? { role: 'user', content: `${ctx}\n\n${m.content}` } : { role: m.role, content: m.content },
  );
  let iterations = 0;
  const usage: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const MAX_ITER = 8;
  try {
    const runner = deps.client.beta.messages.toolRunner(
      {
        model: deps.model,
        // Akış korunur; tek yanıt 16k ile sınırlı (maliyet/kötüye kullanım sınırı)
        max_tokens: 16000,
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        // Reddetme durumunda sunucu tarafı yedek model (SDK tipinde mevcut)
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // Sabit sistem istemi önbelleğe alınır; değişken bağlam kullanıcı mesajında
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        tools,
        messages,
        max_iterations: MAX_ITER,
        thread: false,
        stream: true,
      },
      { signal },
    );
    let last: { stop_reason: string | null; model?: string } | null = null;
    for await (const stream of runner) {
      iterations++;
      for await (const ev of stream as AsyncIterable<any>) {
        if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') yield { type: 'text', text: ev.delta.text };
        else if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') yield { type: 'tool', name: ev.content_block.name };
        else if (ev.type === 'content_block_start' && ev.content_block?.type === 'fallback') yield { type: 'notice', code: 'fallback', detail: ev.content_block.to?.model };
      }
      const msg = await stream.finalMessage();
      last = msg;
      const u = msg.usage as { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } | undefined;
      if (u) {
        usage.input += u.input_tokens ?? 0;
        usage.output += u.output_tokens ?? 0;
        usage.cacheRead += u.cache_read_input_tokens ?? 0;
        usage.cacheWrite += u.cache_creation_input_tokens ?? 0;
      }
      if (msg.stop_reason === 'refusal') {
        yield { type: 'notice', code: 'refusal', detail: (msg as any).stop_details?.category ?? undefined };
        break;
      }
      if (msg.stop_reason === 'max_tokens') {
        yield { type: 'notice', code: 'max_tokens' };
        break;
      }
    }
    if (last?.stop_reason === 'tool_use' && iterations >= MAX_ITER) yield { type: 'notice', code: 'max_iterations' };
    yield {
      type: 'done',
      stopReason: last?.stop_reason ?? null,
      model: last?.model,
      usage,
    };
  } catch (e) {
    yield { type: 'error', ...mapError(e), usage };
  }
}
