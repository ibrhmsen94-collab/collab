// SDK'nin toolRunner yüzeyini taklit eden sahte istemci (ağ yok).
export interface Turn {
  events: any[];
  message: { stop_reason: string | null; model?: string; usage?: any; stop_details?: any };
}

export function fakeAnthropic(turns: Turn[] | (() => never)) {
  const calls: { params: any; options: any }[] = [];
  const client = {
    beta: {
      messages: {
        toolRunner(params: any, options: any) {
          calls.push({ params, options });
          if (typeof turns === 'function') turns();
          return {
            async *[Symbol.asyncIterator]() {
              for (const t of turns as Turn[]) {
                yield {
                  async *[Symbol.asyncIterator]() {
                    for (const e of t.events) yield e;
                  },
                  finalMessage: async () => t.message,
                };
              }
            },
          };
        },
      },
    },
  };
  return { client: client as any, calls };
}

export const text = (t: string) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } });
export const toolStart = (name: string) => ({ type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't1', name, input: {} } });
