import { BlurView } from 'expo-blur';
import * as LocalAuthentication from 'expo-local-authentication';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ChatContext } from './src/api/types';
import { checkAlerts, toInbox } from './src/core/alerts';
import type { TKey } from './src/i18n';
import { NavCtx, type AskRequest, type Nav } from './src/nav';
import { notify } from './src/notifications';
import { AlertCenter } from './src/screens/AlertCenter';
import { AssetDetail } from './src/screens/AssetDetail';
import { AssistantScreen } from './src/screens/Assistant';
import { MarketsScreen } from './src/screens/Markets';
import { NewsScreen } from './src/screens/News';
import { PortfolioScreen } from './src/screens/Portfolio';
import { SettingsScreen } from './src/screens/Settings';
import { TradeSheet } from './src/screens/TradeSheet';
import { WatchlistScreen } from './src/screens/Watchlist';
import { StoreProvider, useStore } from './src/store';
import { type as ty, useColors } from './src/theme';
import { Button, tap } from './src/ui/kit';

const TABS = ['markets', 'watchlist', 'portfolio', 'news', 'assistant', 'settings'] as const;
type Tab = (typeof TABS)[number];

function TabIcon({ tab, color }: { tab: Tab; color: string }) {
  const p = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      {tab === 'markets' && <Path d="M3 17l5-5 4 3 8-8M15 7h5v5" {...p} />}
      {tab === 'watchlist' && <Path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" {...p} />}
      {tab === 'portfolio' && <><Circle cx={12} cy={12} r={8.5} {...p} /><Path d="M12 3.5V12l6 6" {...p} /></>}
      {tab === 'news' && <><Rect x={3.5} y={4.5} width={17} height={15} rx={2} {...p} /><Path d="M7 9h10M7 12.5h10M7 16h6" {...p} /></>}
      {tab === 'assistant' && <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" {...p} />}
      {tab === 'settings' && <><Circle cx={12} cy={12} r={3} {...p} /><Path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" {...p} /></>}
    </Svg>
  );
}

function Main() {
  const { t, sec, data, update, api, lang } = useStore();
  const c = useColors();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('markets');
  const [asset, setAsset] = useState<string | null>(null);
  const [trade, setTrade] = useState<{ symbol: string; side: 'buy' | 'sell' } | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [ask, setAsk] = useState<AskRequest | null>(null);
  const [locked, setLocked] = useState(sec.biometricLock && Platform.OS !== 'web');
  const [covered, setCovered] = useState(false);
  const authing = useRef(false);

  const nav = useMemo<Nav>(() => ({
    openAsset: (s) => setAsset(s),
    back: () => setAsset(null),
    ask: (prompt: string, context: ChatContext) => {
      setAsset(null);
      setTab('assistant');
      setAsk({ prompt, context, id: Date.now() });
    },
    openTrade: (symbol, side) => setTrade({ symbol, side }),
    openAlerts: () => setAlertsOpen(true),
  }), []);

  const unlock = useCallback(async () => {
    if (authing.current) return;
    authing.current = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('lock.reason') });
      if (r.success) setLocked(false);
    } finally {
      authing.current = false;
    }
  }, [t]);
  useEffect(() => {
    if (locked) void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Arka plana geçince kilitle; uygulama değiştiricide içeriği ört.
  useEffect(() => {
    if (!sec.biometricLock || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (st) => {
      setCovered(st !== 'active');
      if (st === 'background' && !authing.current) setLocked(true);
    });
    return () => sub.remove();
  }, [sec.biometricLock]);

  // Ön planda alarm kontrolü (arka plan görevi ayrıca notifications.ts'de)
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    const run = async () => {
      const d = dataRef.current;
      if (!d.alerts.some((a) => a.active)) return;
      const now = Date.now();
      try {
        const res = await checkAlerts(d.alerts, d.valueHistory, { quotes: (s) => api.quotes(s), history: (s, r) => api.history(s, r) }, now);
        if (!res.triggered.length) return;
        const inbox = toInbox(res.triggered, t, lang, now, res.currency);
        update((x) => ({ ...x, alerts: x.alerts.map((a) => res.alerts.find((b) => b.id === a.id) ?? a), inbox: [...inbox, ...x.inbox].slice(0, 100) }));
        if (d.settings.notifications) void notify(inbox, t('notif.channel'));
      } catch {
        /* sonraki turda tekrar */
      }
    };
    const id = setInterval(run, Math.max(30, data.settings.pollSec * 2) * 1000);
    const first = setTimeout(run, 3000);
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, [api, t, lang, update, data.settings.pollSec]);

  if (locked) {
    return (
      <View style={[s.center, { backgroundColor: c.bg }]}>
        <Text style={[ty.title2, { color: c.text, marginBottom: 16 }]}>{t('lock.title')}</Text>
        <Button label={t('lock.unlock')} onPress={() => void unlock()} />
      </View>
    );
  }

  const header = <View style={{ height: insets.top }} />;
  const tabBarH = 56 + Math.max(insets.bottom, 8);
  return (
    <NavCtx.Provider value={nav}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flex: 1, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          {asset ? (
            <AssetDetail key={asset} symbol={asset} topInset={insets.top} />
          ) : (
            <>
              {tab === 'markets' && <MarketsScreen header={header} />}
              {tab === 'watchlist' && <WatchlistScreen header={header} />}
              {tab === 'portfolio' && <PortfolioScreen header={header} />}
              {tab === 'news' && <NewsScreen header={header} />}
              {tab === 'settings' && <SettingsScreen header={header} />}
            </>
          )}
          {/* Asistan sohbeti sekme değişiminde korunsun diye bağlı kalır */}
          <View style={[StyleSheet.absoluteFill, { display: tab === 'assistant' && !asset ? 'flex' : 'none', backgroundColor: c.bg }]}>
            <AssistantScreen header={header} ask={ask} />
          </View>
        </View>
        <View style={[s.tabbar, { height: tabBarH, borderTopColor: c.separator }]} accessibilityRole="tablist">
          {Platform.OS === 'web' ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar, backdropFilter: 'saturate(180%) blur(20px)' } as object]} />
          ) : (
            <BlurView intensity={80} tint={scheme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          )}
          <View style={[s.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {TABS.map((x) => {
              const sel = tab === x && !asset;
              const color = sel ? c.primary : c.muted;
              return (
                <Pressable key={x} testID={`tab-${x}`} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={t(`tab.${x}` as TKey)} onPress={() => { tap(); setAsset(null); setTab(x); }} style={s.tab}>
                  <TabIcon tab={x} color={color} />
                  <Text style={[ty.caption, { fontSize: 10, color, fontWeight: '500', marginTop: 1 }]} numberOfLines={1}>{t(`tab.${x}` as TKey)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {trade ? <TradeSheet symbol={trade.symbol} side={trade.side} onClose={() => setTrade(null)} /> : null}
        {alertsOpen ? <AlertCenter onClose={() => setAlertsOpen(false)} /> : null}
        {covered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]} /> : null}
      </View>
    </NavCtx.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider fallback={<View style={{ flex: 1 }} />}>
        <Main />
      </StoreProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  tabbar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  tabs: { flexDirection: 'row', flex: 1, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', minHeight: 44 },
});
