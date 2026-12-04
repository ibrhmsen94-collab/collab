import * as LocalAuthentication from 'expo-local-authentication';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { PROFILES } from '../../../shared/risk';
import type { RiskProfile } from '../../../shared/types';
import { serverUrlError } from '../core/storage';
import { LANGS } from '../i18n';
import { ensurePermission, expoPushToken, setBackgroundChecks } from '../notifications';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { LargeTitle, Row, Section, Segmented, SwitchRow } from '../ui/kit';

const LANG_NAMES = { en: 'English', tr: 'Türkçe', de: 'Deutsch' } as const;

export function SettingsScreen({ header }: { header: React.ReactElement }) {
  const { t, data, sec, setSettings, setSecure, api, mode, resetAll, lang } = useStore();
  const c = useColors();
  const [url, setUrl] = useState(sec.serverUrl);
  const [urlErr, setUrlErr] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [bioOk, setBioOk] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [testing, setTesting] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]).then(([h, e]) => setBioOk(h && e));
  }, []);
  const P = PROFILES[data.settings.riskProfile];

  const saveUrl = async () => {
    const u = url.trim().replace(/\/+$/, '');
    const err = serverUrlError(u);
    if (err) return setUrlErr(t(err === 'https_required' ? 'set.httpsRequired' : 'set.invalidUrl'));
    setUrlErr('');
    setSecure({ serverUrl: u });
    setTesting(true);
    await api.probe(true);
    setTesting(false);
  };

  const toggleNotif = async (v: boolean) => {
    setNotifMsg('');
    if (v) {
      const ok = await ensurePermission();
      if (!ok) {
        setNotifMsg(t('set.notifDenied'));
        if (Platform.OS !== 'web') return;
      }
      const token = await expoPushToken();
      if (token) void api.registerPush(token);
    }
    setSettings({ notifications: v });
    void setBackgroundChecks(v).catch(() => undefined);
  };

  const toggleBio = async (v: boolean) => {
    if (v) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('lock.reason') });
      if (!r.success) return;
    }
    setSecure({ biometricLock: v });
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
      {header}
      <LargeTitle>{t('tab.settings')}</LargeTitle>
      <Section header={t('set.general')} footer={t('set.currencyNote')}>
        <View style={{ padding: 10 }}>
          <Text style={[ty.footnote, { color: c.muted, marginBottom: 6, marginLeft: 6 }]}>{t('set.language')}</Text>
          <Segmented testID="set-lang" value={lang} onChange={(l) => setSettings({ lang: l })} options={LANGS.map((l) => ({ value: l, label: LANG_NAMES[l] }))} />
        </View>
        <Row title={t('set.currency')} value="EUR (€)" last />
      </Section>

      <Section header={t('set.risk')} footer={t('profile.desc', { risk: P.maxRiskPerTrade * 100, pos: P.maxPositionWeight * 100, lev: P.maxLeverage > 1 ? `≤ ${P.maxLeverage}×` : t('common.off') })}>
        <View style={{ padding: 10 }}>
          <Segmented<RiskProfile> testID="set-risk" value={data.settings.riskProfile} onChange={(r) => setSettings({ riskProfile: r })} options={(['conservative', 'balanced', 'aggressive'] as const).map((r) => ({ value: r, label: t(`profile.${r}`) }))} />
        </View>
      </Section>

      <Section header={t('set.notifications')} footer={notifMsg || t('alert.bgNote')}>
        <SwitchRow testID="set-notif" title={t('set.notifEnable')} value={data.settings.notifications} onChange={(v) => void toggleNotif(v)} />
        <View style={{ padding: 10 }}>
          <Text style={[ty.footnote, { color: c.muted, marginBottom: 6, marginLeft: 6 }]}>{t('set.poll')}</Text>
          <Segmented testID="set-poll" value={data.settings.pollSec} onChange={(p) => setSettings({ pollSec: p })} options={[15, 30, 60].map((p) => ({ value: p as 15 | 30 | 60, label: `${p} s` }))} />
        </View>
      </Section>

      <Section header={t('set.security')} footer={Platform.OS === 'web' || !bioOk ? t('set.biometricUnavailable') : undefined}>
        <SwitchRow testID="set-bio" title={t('set.biometric')} value={sec.biometricLock} onChange={(v) => void toggleBio(v)} disabled={Platform.OS === 'web' || !bioOk} last />
      </Section>

      <Section header={t('set.server')} footer={<Text testID="set-url-msg">{urlErr || t('set.serverHint')}</Text>}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
          <Text style={[ty.footnote, { color: c.muted }]}>{t('set.serverUrl')}</Text>
          <TextInput testID="set-url" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[ty.body, { color: c.text, paddingVertical: 6, outlineStyle: 'none' } as object]} accessibilityLabel={t('set.serverUrl')} />
        </View>
        <Row testID="set-url-test" title={testing ? t('common.loading') : t('set.serverTest')} onPress={() => void saveUrl()} />
        <Row testID="set-status" title={mode === 'server' ? t('set.status.server') : t('set.status.demo')} subtitle={api.assistantAvailable ? t('set.status.assistantOn') : t('set.status.assistantOff')} right={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: mode === 'server' ? c.up : c.warn }} />} last />
      </Section>

      <Section header={t('set.about')} footer={confirmReset ? t('set.resetConfirm') : undefined}>
        <Row title={<Text style={[ty.footnote, { color: c.muted, lineHeight: 18 }]}>{t('set.disclaimer')}</Text>} />
        <Row testID="set-reset" title={t('set.resetAll')} destructive onPress={() => {
          if (!confirmReset) return setConfirmReset(true);
          setConfirmReset(false);
          void resetAll();
        }} last />
      </Section>
    </ScrollView>
  );
}
