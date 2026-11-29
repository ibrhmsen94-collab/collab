import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { UNITS, type Concept, type Unit } from './src/data/course';
import { langOf } from './src/data/languages';
import { buildLesson, type Exercise } from './src/engine/exercises';
import { seeded } from './src/engine/rng';
import { dueIds } from './src/engine/srs';
import { Done } from './src/screens/Done';
import { Header, Home } from './src/screens/Home';
import { Lesson } from './src/screens/Lesson';
import { Onboarding } from './src/screens/Onboarding';
import { ALL_CONCEPTS, Practice } from './src/screens/Practice';
import { Profile } from './src/screens/Profile';
import { Tutor } from './src/screens/Tutor';
import { AppProvider, useApp, type Outcome } from './src/store';
import { useColors } from './src/theme';

WebBrowser.maybeCompleteAuthSession();

type Tab = 'learn' | 'practice' | 'tutor' | 'profile';
type Run = { exercises: Exercise[]; unitId: string | null; practice: boolean };

function Shell() {
  const app = useApp();
  const c = useColors();
  const [tab, setTab] = useState<Tab>('learn');
  const [run, setRun] = useState<Run | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { target, ui } = app.data.settings;

  if (!app.data.settings.onboarded) return <Onboarding />;
  if (outcome) return <Done o={outcome} onClose={() => setOutcome(null)} />;
  if (run) return <Lesson {...run} onDone={(o) => { setRun(null); setOutcome(o); }} />;

  const common = { target, ui, latin: langOf(target).latin, ai: app.data.aiTerms, rng: seeded(Date.now() & 0xffffffff) };
  const startUnit = (u: Unit) => {
    const pool = UNITS.filter((x) => x.id !== u.id).flatMap((x) => x.concepts);
    const focus = dueIds(app.data.cards[target] ?? {}, Date.now()).filter((id) => u.concepts.some((k) => k.id === id));
    const exercises = buildLesson({ ...common, concepts: u.concepts, pool, focus });
    if (exercises.length) setRun({ exercises, unitId: u.id, practice: false });
  };
  const startPractice = (concepts: Concept[]) => {
    const exercises = buildLesson({ ...common, concepts, pool: ALL_CONCEPTS }, 8);
    if (exercises.length) setRun({ exercises, unitId: null, practice: true });
  };

  const tabs: [Tab, string, string][] = [
    ['learn', '🏠', app.t('tab.learn')], ['practice', '🔁', app.t('tab.practice')],
    ['tutor', '🦊', app.t('tab.tutor')], ['profile', '👤', app.t('tab.profile')],
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <Header />
      <View style={{ flex: 1 }}>
        {tab === 'learn' && <Home onStart={startUnit} />}
        {tab === 'practice' && <Practice onStart={startPractice} />}
        {tab === 'tutor' && <Tutor />}
        {tab === 'profile' && <Profile />}
      </View>
      <SafeAreaView edges={['bottom']} style={{ flexDirection: 'row', borderTopWidth: 2, borderColor: c.border, backgroundColor: c.card }}>
        {tabs.map(([k, icon, label]) => (
          <Pressable key={k} testID={`tab-${k}`} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ fontSize: 22, opacity: tab === k ? 1 : 0.5 }}>{icon}</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: tab === k ? c.primary : c.muted }}>{label}</Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <AppProvider><Shell /></AppProvider>
    </SafeAreaProvider>
  );
}
