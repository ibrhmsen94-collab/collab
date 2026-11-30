import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { Body, Button, Chip, H, Row } from '../components/kit';
import { Fox, MascotSays } from '../components/Mascot';
import { langOf } from '../data/languages';
import { api, apiConfigured, errKey, type ChatMsg, type Scenario, type TutorReply } from '../services/api';
import { say } from '../services/speech';
import { useApp } from '../store';
import { useColors } from '../theme';

const SCENARIOS: Scenario[] = ['free', 'cafe', 'hotel', 'directions', 'introductions', 'shopping', 'doctor'];
interface Turn { role: 'user' | 'assistant'; content: string; sig?: string; extra?: TutorReply }

export function Tutor() {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const { target, ui, level } = app.data.settings;
  const lang = langOf(target);
  const [scenario, setScenario] = useState<Scenario>('free');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showTr, setShowTr] = useState<Record<number, boolean>>({});
  const scroll = useRef<ScrollViewInstance>(null);
  const reqId = useRef(0);

  if (!apiConfigured) {
    return <View style={{ padding: 20 }}><MascotSays mood="sleep" text={t('tutor.offline')} /></View>;
  }

  const send = async () => {
    const text = input.trim().slice(0, 800);
    if (!text || busy) return;
    const next: Turn[] = [...turns, { role: 'user', content: text }];
    setTurns(next); setInput(''); setBusy(true); setErr(null);
    const mine = ++reqId.current;
    try {
      // Sunucu en fazla 20 mesaj kabul eder: son 19 + yeni
      const messages: ChatMsg[] = next.slice(-19).map(({ role, content, sig }) => (role === 'assistant' ? { role, content, sig } : { role, content }));
      while (messages.length && messages[0].role !== 'user') messages.shift();
      const r = await app.withToken((tk) => api.tutor(tk, { target, ui, level, scenario, messages }));
      if (mine !== reqId.current) return; // senaryo değişti / sohbet sıfırlandı
      setTurns([...next, { role: 'assistant', content: r.reply, sig: r.sig, extra: r }]);
      say(r.reply, target);
    } catch (e) {
      if (mine !== reqId.current) return;
      setErr(t(errKey(e)));
      setTurns(turns);
      setInput(text);
    } finally {
      if (mine === reqId.current) setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <H>{t('tutor.title')}</H>
        <Row style={{ marginBottom: 8 }}>
          {SCENARIOS.map((s) => (
            <Chip key={s} testID={`sc-${s}`} label={t(`sc.${s}`)} selected={scenario === s} onPress={() => { reqId.current++; setBusy(false); setScenario(s); setTurns([]); setErr(null); }} />
          ))}
        </Row>
        {turns.length === 0 && <MascotSays mood="happy" text={t('tutor.hint', { lang: lang.native })} />}
        {turns.map((m, k) => m.role === 'user' ? (
          <View key={k} style={{ alignSelf: 'flex-end', backgroundColor: c.primary, borderRadius: 16, padding: 12, marginVertical: 4, maxWidth: '85%' }}>
            <Text style={{ color: c.onPrimary, fontSize: 16 }}>{m.content}</Text>
          </View>
        ) : (
          <View key={k} style={{ flexDirection: 'row', gap: 8, marginVertical: 4, maxWidth: '92%' }}>
            <Fox size={40} mood="happy" />
            <View style={{ flex: 1, backgroundColor: c.card, borderColor: c.border, borderWidth: 2, borderRadius: 16, padding: 12 }}>
              <Pressable onPress={() => say(m.content, target)} accessibilityRole="button" accessibilityHint="🔊">
                <Text style={{ color: c.text, fontSize: 16, writingDirection: lang.rtl ? 'rtl' : 'ltr' }}>{m.content} 🔊</Text>
              </Pressable>
              {m.extra?.correction && <Text style={{ color: c.bad, marginTop: 6 }}>✏️ {t('tutor.correction')}: {m.extra.correction}</Text>}
              {m.extra?.tip && <Text style={{ color: c.blue, marginTop: 6 }}>💡 {t('tutor.tip')}: {m.extra.tip}</Text>}
              {m.extra?.translation ? (
                showTr[k]
                  ? <Text style={{ color: c.muted, marginTop: 6 }}>{m.extra.translation}</Text>
                  : <Pressable onPress={() => setShowTr({ ...showTr, [k]: true })}><Text style={{ color: c.muted, marginTop: 6, textDecorationLine: 'underline' }}>{t('tutor.translate')}</Text></Pressable>
              ) : null}
            </View>
          </View>
        ))}
        {busy && <Body muted>🦊 …</Body>}
        {err && <Body style={{ color: c.bad }}>{err}</Body>}
        {turns.length > 0 && <Button small kind="ghost" label={t('tutor.reset')} onPress={() => { reqId.current++; setBusy(false); setTurns([]); }} />}
      </ScrollView>
      <Row style={{ padding: 12, borderTopWidth: 2, borderColor: c.border, flexWrap: 'nowrap', maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <TextInput
          testID="tutor-input"
          value={input}
          onChangeText={setInput}
          placeholder={t('tutor.placeholder')}
          placeholderTextColor={c.muted}
          maxLength={800}
          onSubmitEditing={send}
          style={{ flex: 1, borderWidth: 2, borderColor: c.border, borderRadius: 14, padding: 12, fontSize: 16, color: c.text, backgroundColor: c.card }}
        />
        <Button small testID="tutor-send" label={t('tutor.send')} disabled={busy || !input.trim()} onPress={send} />
      </Row>
    </KeyboardAvoidingView>
  );
}
