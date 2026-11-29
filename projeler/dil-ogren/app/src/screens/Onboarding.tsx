import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, Button, Chip, H, Option, Row } from '../components/kit';
import { Fox, MascotSays } from '../components/Mascot';
import { LANGS } from '../data/languages';
import { UI_LANGS } from '../i18n';
import type { Level } from '../services/api';
import { ensurePermission, notificationsSupported } from '../services/notifications';
import { useApp } from '../store';
import { useColors } from '../theme';

export const GOALS = [[10, 'goal.casual'], [30, 'goal.regular'], [50, 'goal.serious'], [80, 'goal.intense']] as const;
export const LEVELS: Level[] = ['beginner', 'elementary', 'intermediate', 'advanced'];

export function Onboarding() {
  const app = useApp();
  const { t } = app;
  const c = useColors();
  const s = app.data.settings;
  const [step, setStep] = useState(0);

  const steps = [
    <View key="ui">
      <View style={{ alignItems: 'center' }}><Fox mood="cheer" size={150} /></View>
      <H>{t('onb.hi')}</H>
      <Body muted>{t('onb.ui')}</Body>
      <Row style={{ marginTop: 8 }}>
        {UI_LANGS.map((l) => <Chip key={l.code} testID={`ui-${l.code}`} label={l.label} selected={s.ui === l.code} onPress={() => app.setSettings({ ui: l.code })} />)}
      </Row>
    </View>,
    <View key="target">
      <MascotSays mood="think" text={t('onb.target')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {LANGS.filter((l) => l.code !== s.ui).map((l) => (
          <View key={l.code} style={{ width: '48%' }}>
            <Option testID={`lang-${l.code}`} label={`${l.flag} ${l.native}`} sub={l.course ? undefined : '✨ AI'}
              state={s.target === l.code ? 'selected' : 'idle'} onPress={() => app.setSettings({ target: l.code })} />
          </View>
        ))}
      </View>
      <Body muted style={{ marginTop: 8 }}>✨ {t('onb.ai')}</Body>
    </View>,
    <View key="level">
      <MascotSays text={t('onb.level')} />
      {LEVELS.map((l) => <Option key={l} testID={`level-${l}`} label={t(`level.${l}`)} state={s.level === l ? 'selected' : 'idle'} onPress={() => app.setSettings({ level: l })} />)}
      <Body muted style={{ marginTop: 12 }}>{t('onb.goal')}</Body>
      {GOALS.map(([g, k]) => <Option key={g} testID={`goal-${g}`} label={t(k)} state={app.data.progress.dailyGoal === g ? 'selected' : 'idle'} onPress={() => app.setDailyGoal(g)} />)}
    </View>,
    <View key="rem">
      <MascotSays mood="happy" text={`${t('onb.reminder')} ⏰`} />
      {notificationsSupported ? (
        <Row>
          {[8, 12, 19, 21].map((h) => <Chip key={h} testID={`hour-${h}`} label={`${h}:00`} selected={s.reminderHour === h} onPress={() => app.setSettings({ reminderHour: h })} />)}
        </Row>
      ) : <Body muted>{t('prof.notifWeb')}</Body>}
    </View>,
  ];
  const last = step === steps.length - 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Text style={{ color: c.primary, fontWeight: '900', fontSize: 28, marginBottom: 8 }}>🦊 {t('app.name')}</Text>
        {steps[step]}
      </ScrollView>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Button testID="onb-next" label={last ? t('onb.start') : t('onb.next')} onPress={async () => {
          if (!last) return setStep(step + 1);
          const granted = await ensurePermission();
          app.setSettings({ onboarded: true, remindersOn: granted });
        }} />
        {step > 0 && <Button kind="ghost" label="←" onPress={() => setStep(step - 1)} />}
      </View>
    </SafeAreaView>
  );
}
