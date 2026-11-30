import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Body, Button, H } from '../components/kit';
import { Fox } from '../components/Mascot';
import type { Outcome } from '../store';
import { useApp } from '../store';
import { useColors } from '../theme';

export function Done({ o, onClose }: { o: Outcome; onClose: () => void }) {
  const { t } = useApp();
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: 'center', alignItems: 'center' }}>
      <Fox mood="cheer" size={170} />
      <H size={28}>{t('done.title')}</H>
      <View style={{ alignItems: 'center', gap: 6, marginVertical: 12 }}>
        <Body style={{ fontSize: 22, fontWeight: '800', color: c.gold }}>⚡ {t('done.xp', { n: o.xp })}</Body>
        <Body>🎯 {t('done.acc', { n: Math.round(o.accuracy * 100) })}</Body>
        {o.streakUp && <Body style={{ fontWeight: '800', color: c.primary }}>{t('done.streak', { n: o.streak })}</Body>}
        {o.newBadges.map((b) => <Body key={b}>🏅 {t('done.badge', { b: t(`badge.${b}` as 'badge.xp_100') })}</Body>)}
      </View>
      <View style={{ width: '100%', maxWidth: 480 }}><Button testID="done-continue" label={t('lesson.continue')} onPress={onClose} /></View>
    </SafeAreaView>
  );
}
