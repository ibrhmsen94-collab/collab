import { ScrollView, Text, View } from 'react-native';
import { Bar, Body, Button, Card, H } from '../components/kit';
import { MascotSays } from '../components/Mascot';
import { termFor, UNITS, type Concept } from '../data/course';
import { dueIds, strength } from '../engine/srs';
import { useApp } from '../store';
import { useColors } from '../theme';

export const ALL_CONCEPTS: Concept[] = UNITS.flatMap((u) => u.concepts);

export function Practice({ onStart }: { onStart: (concepts: Concept[]) => void }) {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const { target, ui } = app.data.settings;
  const cards = app.data.cards[target] ?? {};
  const learned = ALL_CONCEPTS.filter((k) => cards[k.id] && termFor(k, target, app.data.aiTerms));
  const due = dueIds(cards, app.now, 8).map((id) => learned.find((k) => k.id === id)).filter((k): k is Concept => !!k);
  const fallback = [...learned].sort((a, b) => strength(cards[a.id]) - strength(cards[b.id])).slice(0, 8);
  const set = due.length >= 2 ? due : fallback;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <H>{t('practice.title')}</H>
      <MascotSays mood={due.length ? 'think' : 'cheer'} text={due.length ? t('practice.due', { n: due.length }) : t('practice.none')} />
      <Body muted>{t('practice.hearts')}</Body>
      <Button testID="practice-start" label={t('practice.start')} disabled={set.length < 2} onPress={() => onStart(set)} />
      <H size={18}>{t('practice.words')}</H>
      {learned.map((k) => {
        const term = termFor(k, target, app.data.aiTerms)!;
        return (
          <Card key={k.id} style={{ paddingVertical: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 22 }}>{k.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{term.text}{term.rom ? `  · ${term.rom}` : ''}</Text>
                <Text style={{ color: c.muted }}>{termFor(k, ui, app.data.aiTerms)?.text}</Text>
              </View>
              <View style={{ width: 70 }}><Bar value={strength(cards[k.id])} /></View>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}
