import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Bar, Body, Button, Card, Row } from '../components/kit';
import { MascotSays } from '../components/Mascot';
import { termFor, UNITS, type Term, type Unit } from '../data/course';
import { langOf } from '../data/languages';
import { dayKey } from '../engine/game';
import { api, apiConfigured, errKey } from '../services/api';
import { useApp } from '../store';
import { useColors } from '../theme';

export function Header() {
  const app = useApp();
  const c = useColors();
  const p = app.data.progress;
  const lang = langOf(app.data.settings.target);
  return (
    <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 2, borderColor: c.border, flexWrap: 'nowrap' }}>
      <Text style={{ fontSize: 24 }} accessibilityLabel={lang.name}>{lang.flag}</Text>
      <Text style={{ color: c.primary, fontWeight: '900', fontSize: 17 }} accessibilityLabel={app.t('home.streak', { n: p.streak })}>🔥 {p.streak}</Text>
      <Text style={{ color: c.gold, fontWeight: '900', fontSize: 17 }}>⚡ {p.xp}</Text>
      <Text style={{ color: c.heart, fontWeight: '900', fontSize: 17 }}>❤️ {app.hearts}</Text>
    </Row>
  );
}

export function Home({ onStart }: { onStart: (u: Unit) => void }) {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const { ui, target } = app.data.settings;
  const lang = langOf(target);
  const p = app.data.progress;
  const today = p.xpByDay[dayKey(app.now)] ?? 0;
  const done = app.data.units[target] ?? {};
  const [preparing, setPreparing] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const ready = (u: Unit) => u.concepts.every((k) => termFor(k, target, app.data.aiTerms) && termFor(k, ui, app.data.aiTerms));

  const prepare = async (u: Unit) => {
    setPreparing(u.id); setErr(null);
    try {
      const words = u.concepts.map((k) => ({ id: k.id, en: k.t.en.text }));
      const r = await app.withToken((tk) => api.unit(tk, { target, words }));
      const terms: Record<string, Term> = {};
      for (const it of r.items) terms[it.id] = { text: it.text, ...(it.romanization ? { rom: it.romanization } : {}) };
      app.setAiTerms(target, terms);
    } catch (e) {
      setErr(t(errKey(e)));
    } finally {
      setPreparing(null);
    }
  };

  const greeting = today >= p.dailyGoal ? t.pick('mascot.cheer', p.streak) : t('home.goal', { x: today, g: p.dailyGoal });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <MascotSays mood={today >= p.dailyGoal ? 'cheer' : 'happy'} text={greeting} />
      <Row style={{ marginBottom: 16, flexWrap: 'nowrap' }}>
        <Text style={{ color: c.muted, fontWeight: '700' }}>{today}/{p.dailyGoal}</Text>
        <Bar value={today / p.dailyGoal} color={c.gold} />
      </Row>
      {!lang.course && !apiConfigured && <Card><Body>{t('home.aiNeeded')}</Body></Card>}
      {err && <Card style={{ borderColor: c.bad }}><Body>{err}</Body></Card>}
      {UNITS.map((u, idx) => {
        const unlocked = idx === 0 || (done[UNITS[idx - 1].id] ?? 0) > 0;
        const n = done[u.id] ?? 0;
        const isReady = ready(u);
        return (
          <Card key={u.id} style={{ opacity: unlocked ? 1 : 0.55, marginLeft: idx % 2 ? 40 : 0, marginRight: idx % 2 ? 0 : 40 }}>
            <Row style={{ flexWrap: 'nowrap' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: unlocked ? c.primarySoft : c.locked, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 28 }}>{unlocked ? u.emoji : '🔒'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{idx + 1}. {u.title[ui]}</Text>
                <Text style={{ color: c.gold, fontSize: 16 }} accessibilityLabel={`${Math.min(n, 3)}/3`}>{'👑'.repeat(Math.min(n, 3))}{'·'.repeat(3 - Math.min(n, 3))}</Text>
              </View>
            </Row>
            {!unlocked ? <Body muted>{t('home.locked')}</Body>
              : !isReady ? (
                <Button testID={`prepare-${u.id}`} label={preparing === u.id ? t('home.preparing') : `✨ ${t('home.prepare')}`}
                  disabled={!!preparing || !apiConfigured} onPress={() => prepare(u)} />
              ) : (
                <Button testID={`start-${u.id}`} label={n > 0 ? t('home.again') : t('home.start')} onPress={() => onStart(u)} />
              )}
          </Card>
        );
      })}
    </ScrollView>
  );
}
