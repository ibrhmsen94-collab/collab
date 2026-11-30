import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { inferSleep } from './src/core/passive';
import { nights } from './src/core/stats';
import { translator, type TKey } from './src/i18n';
import { syncDaily } from './src/notifications';
import { Onboarding } from './src/screens/Onboarding';
import { Settings } from './src/screens/Settings';
import { SleepMode } from './src/screens/SleepMode';
import { Summary } from './src/screens/Summary';
import { Trends } from './src/screens/Trends';
import { StoreProvider, deviceLang, useStore } from './src/store';
import { MIN, hasData } from './src/core/sleep';
import { clearLive, loadLive, motionPermission, purgeRecordings, saveLive, type Live } from './src/tracker';
import { font, useColors } from './src/theme';
import { Button } from './src/ui/kit';

const TABS = ['today', 'trends', 'settings'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, string> = { today: '☾', trends: '▥', settings: '⚙︎' };

function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    const sub = AppState.addEventListener('change', () => setNow(Date.now()));
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return now;
}

function Main() {
  const { data, t, setSettings, logUsage, addSession } = useStore();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const s = data.settings;
  const [tab, setTab] = useState<Tab>('today');
  const [live, setLive] = useState<Live | null | undefined>(undefined);
  const [locked, setLocked] = useState(s.appLock && Platform.OS !== 'web');
  const [covered, setCovered] = useState(false);
  const authing = useRef(false);

  // Yarım kalmış takip (uygulama kapanmış/çökmüş) varsa devam et
  // 16 saatten eski yarım takip (unutulmuş/öldürülmüş) son ölçülen dakikada bitirilip kaydedilir.
  useEffect(() => {
    void purgeRecordings();
    void loadLive().then((l) => {
      if (!l) return setLive(null);
      const saved = data.sessions.some((x) => x.id === `s${l.start}`);
      if (saved || Date.now() - l.start > 16 * 60 * MIN) {
        if (!saved && l.activity.length >= 10) {
          const sensor = hasData(l.activity);
          addSession({ id: `s${l.start}`, start: l.start, end: l.start + l.activity.length * MIN, source: sensor ? 'sensor' : 'manual', activity: sensor ? l.activity : [] });
        }
        setTimeout(() => void clearLive(), 2000);
        return setLive(null);
      }
      setLive(l);
    });
    // yalnızca açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pasif tahmin için öne/arka plana geçişleri kaydet
  useEffect(() => {
    if (!s.passive) return;
    logUsage({ t: Date.now(), active: true });
    const sub = AppState.addEventListener('change', (st) => logUsage({ t: Date.now(), active: st === 'active' }));
    return () => sub.remove();
  }, [s.passive, logUsage]);

  useEffect(() => {
    const id = setTimeout(() => void syncDaily(s, t), 800);
    return () => clearTimeout(id);
  }, [s, t]);

  const list = useMemo(() => nights(data.sessions, s.goalMin), [data.sessions, s.goalMin]);
  const candidate = useMemo(
    () => (s.passive && !live ? inferSleep(data.usage, now, data.sessions) : null),
    [s.passive, live, data.usage, now, data.sessions],
  );

  const unlock = async () => {
    if (authing.current) return;
    authing.current = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('lock.reason') });
      if (r.success) setLocked(false);
      else if (r.error === 'not_enrolled' || r.error === 'passcode_not_set') {
        setSettings({ appLock: false });
        setLocked(false);
      }
    } finally {
      authing.current = false;
    }
  };
  useEffect(() => {
    if (locked) void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!s.appLock || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (st) => {
      setCovered(st !== 'active');
      // Uyku modunda (ekran açık, uygulama önde) kilit devreye girmez
      if (st === 'background' && !authing.current && !live) setLocked(true);
    });
    return () => sub.remove();
  }, [s.appLock, live]);

  const start = async () => {
    // Web'de (iOS Safari) hareket izni yalnızca kullanıcı dokunuşuyla istenebilir
    const motion = await motionPermission(true);
    const l: Live = { start: Date.now(), activity: [], noise: [], sensor: motion === 'granted' };
    await saveLive(l);
    setLive(l);
  };

  if (live === undefined) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (!s.onboarded) return <Onboarding />;
  if (locked) {
    return (
      <View style={[st.center, { backgroundColor: c.bg }]}>
        <Text style={{ fontSize: 44, marginBottom: 12 }}>🔒</Text>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '700', marginBottom: 12, fontFamily: font }}>{t('lock.title')}</Text>
        <Button label={t('lock.unlock')} onPress={unlock} />
      </View>
    );
  }
  if (live) {
    return (
      <>
        <StatusBar style="light" />
        <SleepMode
          initial={live}
          onFinish={() => {
            // Oturum depoya yazıldıktan sonra silinir; arada kapanırsa açılışta aynı kimlikle tekrar kaydedilmez.
            setTimeout(() => void clearLive(), 2000);
            setLive(null);
            setTab('today');
            // Uyku modu kilitsiz çalışır; geçmişe dönerken kimlik doğrulama istenir.
            if (s.appLock && Platform.OS !== 'web') { setLocked(true); setTimeout(() => void unlock(), 300); }
          }}
        />
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
        <Text accessibilityRole="header" style={[st.large, { color: c.text, fontFamily: font }]}>{t(`tab.${tab}` as TKey)}</Text>
        {tab === 'today' && <Summary list={list} candidate={candidate} onStart={start} />}
        {tab === 'trends' && <Trends list={list} now={now} />}
        {tab === 'settings' && <Settings />}
      </ScrollView>
      <View accessibilityRole="tablist" style={[st.tabs, { backgroundColor: c.card, borderColor: c.sep, paddingBottom: Math.max(insets.bottom, 6) }]}>
        {TABS.map((x) => (
          <Pressable
            key={x} testID={`tab-${x}`} accessibilityRole="tab" accessibilityState={{ selected: tab === x }}
            accessibilityLabel={t(`tab.${x}` as TKey)} onPress={() => setTab(x)} style={st.tab}
          >
            <Text style={{ fontSize: 22, color: tab === x ? c.primary : c.faint }}>{ICONS[x]}</Text>
            <Text style={{ fontSize: 10, marginTop: 2, color: tab === x ? c.primary : c.faint, fontWeight: '500', fontFamily: font }}>{t(`tab.${x}` as TKey)}</Text>
          </Pressable>
        ))}
      </View>
      {covered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]} /> : null}
    </View>
  );
}

function LoadError({ retry, reset }: { retry: () => void; reset: () => void }) {
  const c = useColors();
  const t = translator(deviceLang());
  return (
    <View style={[st.center, { backgroundColor: c.bg }]}>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 22, fontWeight: '700', marginBottom: 12 }}>{t('load.title')}</Text>
      <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 12 }}>{t('load.body')}</Text>
      <Button testID="load-retry" label={t('load.retry')} onPress={retry} />
      <Button testID="load-reset" kind="plain" label={t('load.reset')} onPress={reset} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider fallback={<View style={{ flex: 1 }} />} renderError={(a) => <LoadError {...a} />}>
        <Main />
      </StoreProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  large: { fontSize: 34, fontWeight: '700', letterSpacing: 0.37, marginBottom: 16, marginLeft: 4 },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50, paddingTop: 6 },
});
