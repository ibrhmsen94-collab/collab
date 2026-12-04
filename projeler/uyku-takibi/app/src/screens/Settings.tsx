import { Alert, Platform, View } from 'react-native';
import { suggestedBedtime } from '../core/sleep';
import { clock } from '../core/stats';
import { useStore } from '../store';
import { Row, Section, StepperRow, ToggleRow } from '../ui/kit';
import { PermRow, ScheduleRows } from './Onboarding';

function confirm(msg: string, yes: string, no: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(msg));
  return new Promise((r) => Alert.alert(msg, undefined, [
    { text: no, style: 'cancel', onPress: () => r(false) },
    { text: yes, style: 'destructive', onPress: () => r(true) },
  ]));
}

export function Settings() {
  const { data, t, setSettings, deleteAll } = useStore();
  const s = data.settings;
  return (
    <View>
      <Section header={t('set.sec.schedule')} footer={t('set.bedtimeAt', { t: clock(suggestedBedtime(s)) })}>
        <ScheduleRows />
      </Section>
      <Section header={t('set.sec.alarm')} footer={t('set.windowHint')}>
        <StepperRow testID="window" label={t('set.window')} value={s.smartWindow} display={`${s.smartWindow} ${t('min')}`} step={5} min={0} max={60} onChange={(v) => setSettings({ smartWindow: v })} />
        <ToggleRow testID="set-rested" label={t('set.rested')} hint={t('set.restedHint')} value={s.wakeWhenRested} onChange={(v) => setSettings({ wakeWhenRested: v })} />
      </Section>
      <Section header={t('set.sec.notif')}>
        <PermRow kind="notif" />
        <ToggleRow testID="set-bedtime" label={t('set.bedtime')} value={s.bedtimeReminder} onChange={(v) => setSettings({ bedtimeReminder: v })} />
        {s.bedtimeReminder ? (
          <StepperRow label={t('set.windDown')} value={s.windDownMin} display={`${s.windDownMin} ${t('min')}`} step={15} min={0} max={120} onChange={(v) => setSettings({ windDownMin: v })} />
        ) : null}
        <ToggleRow label={t('set.morning')} value={s.morningSummary} onChange={(v) => setSettings({ morningSummary: v })} />
      </Section>
      <Section header={t('set.sec.sensors')} footer={t('set.passiveHint')}>
        <PermRow kind="motion" />
        {Platform.OS !== 'web' ? <PermRow kind="mic" /> : null}
        {Platform.OS !== 'web' ? <ToggleRow label={t('set.mic')} hint={t('perm.micHint')} value={s.useMic} onChange={(v) => setSettings({ useMic: v })} /> : null}
        <ToggleRow testID="set-passive" label={t('set.passive')} value={s.passive} onChange={(v) => setSettings({ passive: v })} />
      </Section>
      <Section header={t('set.sec.privacy')} footer={t('set.privacy')}>
        {Platform.OS !== 'web' ? <ToggleRow label={t('set.lock')} value={s.appLock} onChange={(v) => setSettings({ appLock: v })} /> : null}
        <Row testID="lang" label={t('set.lang')} value={s.lang === 'tr' ? 'Türkçe' : 'English'} onPress={() => setSettings({ lang: s.lang === 'tr' ? 'en' : 'tr' })} />
        <Row
          testID="delete-all" label={t('set.deleteAll')} destructive
          onPress={async () => { if (await confirm(t('set.deleteConfirm'), t('delete'), t('cancel'))) await deleteAll(); }}
        />
      </Section>
    </View>
  );
}
