import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useChat } from '../assistant';
import type { ChatContext } from '../api/types';
import type { AskRequest } from '../nav';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Banner, LargeTitle, tap } from '../ui/kit';

export function AssistantScreen({ header, ask }: { header: React.ReactElement; ask: AskRequest | null }) {
  const { t, mode, api } = useStore();
  const c = useColors();
  const chat = useChat();
  const [input, setInput] = useState('');
  const [ctx, setCtx] = useState<ChatContext | undefined>();
  const scroll = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  const handled = useRef<number | null>(null);

  useEffect(() => {
    if (ask && handled.current !== ask.id) {
      handled.current = ask.id;
      setCtx(ask.context);
      chat.send(ask.prompt, ask.context);
    }
  }, [ask, chat]);

  const send = (text: string) => {
    if (!text.trim()) return;
    chat.send(text, ctx);
    setInput('');
  };
  const suggestions = [t('ai.s1'), t('ai.s2'), t('ai.s3'), t('ai.s4')];
  const ctxLabel = ctx?.symbol ?? (ctx?.screen === 'portfolio' ? t('tab.portfolio') : undefined);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll as never} contentContainerStyle={{ paddingBottom: 20 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })} keyboardShouldPersistTaps="handled">
        {header}
        <LargeTitle right={chat.messages.length ? <Pressable testID="ai-clear" accessibilityRole="button" onPress={() => { chat.clear(); setCtx(undefined); }} hitSlop={10}><Text style={[ty.body, { color: c.primary }]}>{t('ai.clear')}</Text></Pressable> : null}>{t('ai.title')}</LargeTitle>
        {mode === 'demo' || !api.assistantAvailable ? <Banner testID="ai-demo" level="warning">{t('ai.notice.demo')}</Banner> : null}
        {!chat.messages.length ? (
          <View style={{ paddingHorizontal: 16 }}>
            <View style={[s.bubble, s.ai, { backgroundColor: c.bubbleAi }]}><Text style={[ty.body, { color: c.text }]}>{t('ai.welcome')}</Text></View>
            <View style={s.suggest}>
              {suggestions.map((q, i) => (
                <Pressable key={q} testID={`ai-suggest-${i}`} accessibilityRole="button" onPress={() => { tap(); send(q); }} style={[s.chip, { borderColor: c.separator, backgroundColor: c.card }]}>
                  <Text style={[ty.subhead, { color: c.primary }]}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ paddingHorizontal: 16 }} testID="ai-messages">
          {chat.messages.map((m) => (
            <View key={m.id} style={[s.bubble, m.role === 'user' ? [s.me, { backgroundColor: c.bubbleMe }] : [s.ai, { backgroundColor: c.bubbleAi }]]}>
              {(m.notices ?? []).map((n) => <Text key={n} style={[ty.footnote, { color: c.warn, marginBottom: 6 }]}>{n}</Text>)}
              <Text testID={m.role === 'assistant' ? 'ai-reply' : 'ai-user'} selectable style={[ty.body, { color: m.role === 'user' ? '#fff' : c.text, lineHeight: 22 }]}>
                {m.content || (m.streaming ? (m.tool ? t('ai.tool', { tool: t(`ai.tool.${m.tool}` as never) }) : t('ai.thinking')) : '')}
              </Text>
              {m.streaming && m.content && m.tool ? <Text style={[ty.caption, { color: c.muted, marginTop: 4 }]}>{t('ai.tool', { tool: t(`ai.tool.${m.tool}` as never) })}</Text> : null}
              {m.error ? <Text testID="ai-error" style={[ty.footnote, { color: c.down, marginTop: 4 }]}>{m.error}</Text> : null}
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[s.composer, { borderTopColor: c.separator, backgroundColor: c.bg }]}>
        {ctxLabel ? <Text testID="ai-context" style={[ty.caption, { color: c.muted, marginBottom: 4 }]}>{t('ai.context', { ctx: ctxLabel })}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <TextInput
            testID="ai-input"
            value={input}
            onChangeText={setInput}
            placeholder={t('ai.placeholder')}
            placeholderTextColor={c.muted}
            multiline
            maxLength={4000}
            accessibilityLabel={t('ai.placeholder')}
            style={[ty.body, s.input, { color: c.text, backgroundColor: c.card, borderColor: c.separator, outlineStyle: 'none' } as object]}
            onSubmitEditing={() => send(input)}
          />
          {chat.busy ? (
            <Pressable testID="ai-stop" accessibilityRole="button" accessibilityLabel={t('ai.stop')} onPress={chat.stop} style={[s.send, { backgroundColor: c.down }]}><Text style={{ color: '#fff', fontWeight: '700' }}>■</Text></Pressable>
          ) : (
            <Pressable testID="ai-send" accessibilityRole="button" accessibilityLabel={t('ai.send')} disabled={!input.trim()} onPress={() => { tap(); send(input); }} style={[s.send, { backgroundColor: input.trim() ? c.primary : c.tertiary }]}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>↑</Text></Pressable>
          )}
        </View>
        <Text style={[ty.caption, { color: c.muted, textAlign: 'center', marginTop: 6 }]}>{t('ai.disclaimer')}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, marginTop: 8, maxWidth: '88%' },
  me: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  ai: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  suggest: { marginTop: 12, gap: 8 },
  chip: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, alignSelf: 'flex-start' },
  composer: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 92, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8, maxHeight: 120, minHeight: 38 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
});
