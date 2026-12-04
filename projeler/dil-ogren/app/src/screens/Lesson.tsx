import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { langOf } from '../data/languages';
import { check, type Verdict } from '../engine/answer';
import type { Exercise } from '../engine/exercises';
import { Bar, Body, Button, H, Option, Row } from '../components/kit';
import { Fox, MascotSays, type Mood } from '../components/Mascot';
import { api, errKey } from '../services/api';
import { say } from '../services/speech';
import { useApp, type Outcome } from '../store';
import { useColors } from '../theme';

interface Props { exercises: Exercise[]; unitId: string | null; practice: boolean; onDone: (o: Outcome | null) => void }

export function Lesson({ exercises, unitId, practice, onDone }: Props) {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const target = app.data.settings.target;
  const lang = langOf(target);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [stats, setStats] = useState({ correct: 0, mistakes: 0 });
  const [why, setWhy] = useState<string | null>(null);
  const [whyLoading, setWhyLoading] = useState(false);
  const [retry, setRetry] = useState<Exercise[]>([]);
  // Yanlış cevaplanan sorular sonda bir kez tekrar sorulur
  const queue = useMemo(() => [...exercises, ...retry], [exercises, retry]);
  const ex = queue[i];

  if (!practice && app.hearts <= 0 && verdict === null) {
    const m = app.nextHeartMs ? Math.ceil(app.nextHeartMs / 60000) : 0;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: 20, justifyContent: 'center' }}>
        <MascotSays mood="sad" text={t('lesson.noHearts')} />
        {m > 0 && <Body muted>{t('lesson.nextHeart', { m })}</Body>}
        <Button label={t('common.ok')} onPress={() => onDone(null)} testID="nohearts-ok" />
      </SafeAreaView>
    );
  }
  if (!ex) return null;

  const submit = (given: string) => {
    let v: Verdict;
    if (ex.kind === 'type') v = check(given, ex.accepted);
    else if (ex.kind === 'match') v = 'correct';
    else v = given === ex.answer ? 'correct' : 'wrong';
    setVerdict(v);
    const ok = v !== 'wrong';
    // Tekrar modunda kart güncellenir ama can düşmez
    if (ex.kind !== 'match') app.answer(ex.concept, ok, !practice);
    if (ok) say(ex.kind === 'reverse' ? ex.prompt : 'answer' in ex ? ex.answer : '', target);
    setStats((s) => ({ correct: s.correct + (ok ? 1 : 0), mistakes: s.mistakes + (ok ? 0 : 1) }));
    if (!ok && i < exercises.length) setRetry((r) => [...r, ex]);
  };

  const next = () => {
    setPicked(null); setTyped(''); setVerdict(null); setWhy(null);
    if (i + 1 >= queue.length) {
      const total = exercises.length;
      onDone(app.finishLesson(unitId, { correct: Math.min(stats.correct, total), total, mistakes: stats.mistakes, practice }));
    } else setI(i + 1);
  };

  const askWhy = async () => {
    if (ex.kind === 'match') return;
    setWhyLoading(true);
    try {
      const prompt = ex.kind === 'listen' ? ex.say : ex.prompt;
      const given = (ex.kind === 'type' ? typed : picked) || '-';
      const r = await app.withToken((tk) => api.explain(tk, { target, ui: app.data.settings.ui, prompt, expected: ex.answer, given }));
      setWhy(r.explanation);
    } catch (e) {
      setWhy(t(errKey(e)));
    } finally {
      setWhyLoading(false);
    }
  };

  const mood: Mood = verdict === null ? 'think' : verdict === 'wrong' ? 'sad' : 'cheer';
  const title = {
    pick: t('lesson.pick'), reverse: t('lesson.reverse'), listen: t('lesson.listen'),
    type: t('lesson.type', { lang: lang.native }), match: t('lesson.match'),
  }[ex.kind];
  const optionState = (o: string) => {
    if (ex.kind === 'match' || ex.kind === 'type') return 'idle' as const;
    if (verdict === null) return picked === o ? 'selected' as const : 'idle' as const;
    if (o === ex.answer) return 'good' as const;
    return o === picked ? 'bad' as const : 'dim' as const;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Row style={{ padding: 16, flexWrap: 'nowrap' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('lesson.quit')} onPress={() => onDone(null)} testID="lesson-quit">
          <Text style={{ fontSize: 24, color: c.muted }}>✕</Text>
        </Pressable>
        <Bar value={i / queue.length} />
        {!practice && <Text style={{ color: c.heart, fontWeight: '800', fontSize: 16 }}>❤️ {app.hearts}</Text>}
      </Row>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <H>{title}</H>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Fox mood={mood} size={84} />
          {(ex.kind === 'pick' || ex.kind === 'type') && <Text style={{ fontSize: 26, color: c.text, fontWeight: '800', flexShrink: 1 }}>{ex.emoji} {ex.prompt}</Text>}
          {ex.kind === 'reverse' && (
            <Pressable onPress={() => say(ex.prompt, target)} accessibilityRole="button" accessibilityLabel={ex.prompt}>
              <Text style={{ fontSize: 28, color: c.text, fontWeight: '800', writingDirection: lang.rtl ? 'rtl' : 'ltr' }}>🔊 {ex.prompt}</Text>
              {ex.rom ? <Text style={{ color: c.muted, fontSize: 15 }}>{ex.rom}</Text> : null}
            </Pressable>
          )}
          {ex.kind === 'listen' && (
            <Row>
              <Button label="🔊" onPress={() => say(ex.say, target)} testID="listen-play" />
              <Button kind="ghost" label="🐢" onPress={() => say(ex.say, target, true)} />
            </Row>
          )}
        </View>

        {'options' in ex && ex.options.map((o, k) => (
          <Option key={o} label={o} state={optionState(o)} testID={`opt-${k}`}
            onPress={() => { if (verdict === null) { setPicked(o); if (ex.kind === 'pick') say(o, target); } }} />
        ))}

        {ex.kind === 'type' && (
          <TextInput
            testID="type-input"
            value={typed}
            onChangeText={setTyped}
            editable={verdict === null}
            placeholder={t('lesson.placeholder')}
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={80}
            onSubmitEditing={() => typed.trim() && verdict === null && submit(typed)}
            style={{ borderWidth: 2, borderColor: c.border, borderRadius: 14, padding: 14, fontSize: 18, color: c.text, backgroundColor: c.card }}
          />
        )}

        {ex.kind === 'match' && <Match pairs={ex.pairs} onDone={() => submit('')} target={target} />}
      </ScrollView>

      <View style={{ padding: 16, backgroundColor: verdict === null ? c.bg : verdict === 'wrong' ? c.badSoft : c.goodSoft }}>
        {verdict !== null && ex.kind !== 'match' && (
          <View accessibilityLiveRegion="assertive">
            <Text style={{ fontSize: 18, fontWeight: '800', color: verdict === 'wrong' ? c.bad : c.good }}>
              {verdict === 'correct' ? `${t('lesson.correct')} ${t.pick('mascot.cheer', i)}`
                : verdict === 'typo' ? t('lesson.typo', { a: ex.answer })
                : t('lesson.wrong', { a: ex.answer })}
            </Text>
            {verdict === 'wrong' && !why && (
              <Button small kind="ghost" label={whyLoading ? '…' : t('lesson.why')} onPress={askWhy} disabled={whyLoading} testID="ask-why" />
            )}
            {why && <Body style={{ marginTop: 6 }}>🦊 {why}</Body>}
          </View>
        )}
        {verdict === null && ex.kind !== 'match' ? (
          <Button testID="check" label={t('lesson.check')} disabled={ex.kind === 'type' ? !typed.trim() : !picked}
            onPress={() => submit(ex.kind === 'type' ? typed : picked!)} />
        ) : verdict !== null ? (
          <Button testID="continue" kind={verdict === 'wrong' ? 'bad' : 'good'} label={t('lesson.continue')} onPress={next} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function Match({ pairs, onDone, target }: { pairs: { concept: string; left: string; right: string }[]; onDone: () => void; target: string }) {
  const c = useColors();
  const rights = useMemo(() => [...pairs].sort((a, b) => a.right.localeCompare(b.right)), [pairs]);
  const [left, setLeft] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [bad, setBad] = useState<string | null>(null);
  const tap = (concept: string, side: 'l' | 'r') => {
    if (done.includes(concept)) return;
    if (side === 'l') { setLeft(concept); return; }
    const p = pairs.find((x) => x.concept === concept)!;
    say(p.right, target);
    if (!left) return;
    if (left === concept) {
      const d = [...done, concept];
      setDone(d); setLeft(null);
      if (d.length === pairs.length) onDone();
    } else { setBad(concept); setTimeout(() => setBad(null), 500); setLeft(null); }
  };
  const st = (concept: string, side: 'l' | 'r') =>
    done.includes(concept) ? 'good' as const : side === 'l' && left === concept ? 'selected' as const : side === 'r' && bad === concept ? 'bad' as const : 'idle' as const;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}>{pairs.map((p, k) => <Option key={p.concept} testID={`ml-${k}`} label={p.left} state={st(p.concept, 'l')} onPress={() => tap(p.concept, 'l')} />)}</View>
      <View style={{ flex: 1 }}>{rights.map((p, k) => <Option key={p.concept} testID={`mr-${k}`} label={p.right} state={st(p.concept, 'r')} onPress={() => tap(p.concept, 'r')} />)}</View>
      {done.length === pairs.length && <Text style={{ position: 'absolute', right: 0, top: -30, color: c.good, fontSize: 20 }}>✓</Text>}
    </View>
  );
}
