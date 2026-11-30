import { useEffect, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hm, clock } from '../core/stats';
import { suggestedBedtime } from '../core/sleep';
import { notifPermission, type PermState } from '../notifications';
import { useStore } from '../store';
import { micPermission, motionPermission } from '../tracker';
import { font, useColors } from '../theme';
import { Button, Section, StepperRow, Txt } from '../ui/kit';
import type { TKey } from '../i18n';

export function ScheduleRows() {
  const { data, t, setSettings } = useStore();
  const s = data.settings;
  return (
    <>
      <StepperRow testID="goal" label={t('set.goal')} value={s.goalMin} display={hm(s.goalMin)} step={15} min={240} max={720} onChange={(v) => setSettings({ goalMin: v })} />
      <StepperRow testID="wake" label={t('set.wake')} value={s.wakeMin} display={clock(s.wakeMin)} step={15} min={0} max={1425} wrap onChange={(v) => setSettings({ wakeMin: v })} />
    </>
  );
}

type Kind = 'notif' | 'motion' | 'mic';
const ASK: Record<Kind, (ask: boolean) => Promise<PermState>> = { notif: notifPermission, motion: motionPermission, mic: micPermission };

/** İzin satırı: durumu gösterir, kullanıcı dokununca ister (izinler yalnızca kullanıcı eylemiyle istenir). */
export function PermRow({ kind, onGranted }: { kind: Kind; onGranted?: () => void }) {
  const c = useColors();
  const { t } = useStore();
  const [st, setSt] = useState<PermState>('undetermined');
  useEffect(() => { void ASK[kind](false).then(setSt); }, [kind]);
  if (kind === 'mic' && Platform.OS === 'web') return null;
  const label: Record<PermState, TKey> = { granted: 'perm.granted', denied: 'perm.denied', undetermined: 'perm.allow', unavailable: 'perm.na' };
  const ask = async () => {
    const r = await ASK[kind](true);
    setSt(r);
    if (r === 'granted') onGranted?.();
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, minHeight: 60 }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: 17, color: c.text, fontFamily: font }}>{t(`perm.${kind}` as TKey)}</Text>
        <Text style={{ fontSize: 13, lineHeight: 18, color: c.muted, marginTop: 2, fontFamily: font }}>{t(`perm.${kind}Hint` as TKey)}</Text>
        {st === 'denied' ? <Text style={{ fontSize: 13, color: c.warn, marginTop: 2, fontFamily: font }}>{t('perm.denied')}</Text> : null}
      </View>
      {st === 'undetermined' ? (
        <View style={{ minWidth: 96 }}><Button testID={`perm-${kind}`} kind="tinted" label={t('perm.allow')} onPress={ask} /></View>
      ) : st === 'denied' ? null : (
        <Text testID={`perm-${kind}-state`} style={{ color: st === 'granted' ? c.good : c.muted, fontSize: 15, fontFamily: font }}>
          {st === 'granted' ? '✓ ' : ''}{t(label[st])}
        </Text>
      )}
    </View>
  );
}

export function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, t, setSettings } = useStore();
  const [step, setStep] = useState(0);
  const s = data.settings;

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, maxWidth: 560, width: '100%', alignSelf: 'center', flexGrow: 1 }}>
      {step === 0 && (
        <View style={{ flex: 1 }}>
          <View style={{ alignItems: 'center', marginBottom: 32 }}>
            <View style={{ width: 96, height: 96, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
              <Text style={{ fontSize: 52, color: '#fff' }}>☾</Text>
            </View>
            <Txt kind="large" center>{t('onb.title')}</Txt>
            <Txt kind="sub" center style={{ marginTop: 10, maxWidth: 360 }}>{t('onb.subtitle')}</Txt>
          </View>
          {(['onb.f1', 'onb.f2', 'onb.f3'] as TKey[]).map((k, i) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 22, paddingHorizontal: 8 }}>
              <Text style={{ fontSize: 26, width: 44, color: c.primary }}>{['◐', '◑', '⛨'][i]}</Text>
              <Txt kind="sub" color={c.text} style={{ flex: 1 }}>{t(k)}</Txt>
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 12 }}>
            {(['tr', 'en'] as const).map((l) => (
              <Text
                key={l} testID={`lang-${l}`} accessibilityRole="button" accessibilityState={{ selected: s.lang === l }}
                onPress={() => setSettings({ lang: l })}
                style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, overflow: 'hidden', fontFamily: font, fontSize: 15,
                  color: s.lang === l ? c.onPrimary : c.text, backgroundColor: s.lang === l ? c.primary : c.fill }}
              >
                {l === 'tr' ? 'Türkçe' : 'English'}
              </Text>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <Button testID="onb-next" label={t('next')} onPress={() => setStep(1)} />
        </View>
      )}
      {step === 1 && (
        <View style={{ flex: 1 }}>
          <Txt kind="large" style={{ marginBottom: 6 }}>{t('onb.schedule')}</Txt>
          <Txt kind="sub" style={{ marginBottom: 24 }}>{t('onb.scheduleHint')}</Txt>
          <Section footer={t('set.bedtimeAt', { t: clock(suggestedBedtime(s)) })}>
            <ScheduleRows />
          </Section>
          <View style={{ flex: 1 }} />
          <Button testID="onb-next" label={t('next')} onPress={() => setStep(2)} />
          <Button kind="plain" label={t('back')} onPress={() => setStep(0)} />
        </View>
      )}
      {step === 2 && (
        <View style={{ flex: 1 }}>
          <Txt kind="large" style={{ marginBottom: 6 }}>{t('onb.perm')}</Txt>
          <Txt kind="sub" style={{ marginBottom: 24 }}>{t('onb.permHint')}</Txt>
          <Section>
            <PermRow kind="notif" />
            <PermRow kind="motion" />
            <PermRow kind="mic" onGranted={() => setSettings({ useMic: true })} />
          </Section>
          <View style={{ flex: 1 }} />
          <Button testID="onb-start" label={t('onb.start')} onPress={() => setSettings({ onboarded: true })} />
          <Button kind="plain" label={t('back')} onPress={() => setStep(1)} />
        </View>
      )}
    </ScrollView>
  );
}
