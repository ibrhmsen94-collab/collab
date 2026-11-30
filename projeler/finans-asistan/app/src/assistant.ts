import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssistantEvent, ChatContext, ChatMessage } from './api/types';
import { demoReply, errorText } from './core/demo';
import { useStore } from './store';

export interface UiMessage extends ChatMessage {
  id: string;
  notices?: string[];
  tool?: string;
  streaming?: boolean;
  error?: string;
}

/** Akışlı sohbet durumu. */
export function useChat() {
  const { api, t, lang, data } = useStore();
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  const send = useCallback(
    (text: string, context?: ChatContext) => {
      const content = text.trim().slice(0, 4000);
      if (!content || busy) return;
      const user: UiMessage = { id: `u${Date.now()}`, role: 'user', content };
      const aiId = `a${Date.now()}`;
      const history = [...messages.filter((m) => !m.error && m.content), user].slice(-20).map(({ role, content: c }) => ({ role, content: c }));
      setMessages((m) => [...m, user, { id: aiId, role: 'assistant', content: '', streaming: true, notices: [] }]);
      setBusy(true);
      const patch = (fn: (m: UiMessage) => UiMessage) => setMessages((ms) => ms.map((m) => (m.id === aiId ? fn(m) : m)));
      const ctx: ChatContext = { currency: 'EUR', riskProfile: data.settings.riskProfile, ...context };
      const onEvent = (e: AssistantEvent) => {
        if (e.type === 'text') patch((m) => ({ ...m, content: m.content + e.text, tool: undefined }));
        else if (e.type === 'tool') patch((m) => ({ ...m, tool: e.name }));
        else if (e.type === 'notice') patch((m) => ({ ...m, notices: [...(m.notices ?? []), t(`ai.notice.${e.code}`)] }));
        else if (e.type === 'error') {
          patch((m) => ({ ...m, streaming: false, tool: undefined, error: errorText(t, e.code) }));
          setBusy(false);
        } else if (e.type === 'done') {
          patch((m) => ({ ...m, streaming: false, tool: undefined }));
          setBusy(false);
        }
      };
      cancel.current = api.chat({ messages: history, lang, context: ctx }, onEvent, () => demoReply(t, lang, ctx));
    },
    [api, busy, messages, lang, t, data.settings.riskProfile],
  );

  const stop = useCallback(() => {
    cancel.current?.();
    setMessages((ms) => ms.map((m) => (m.streaming ? { ...m, streaming: false, tool: undefined } : m)));
    setBusy(false);
  }, []);

  const clear = useCallback(() => {
    stop();
    setMessages([]);
  }, [stop]);

  return { messages, busy, send, stop, clear };
}
