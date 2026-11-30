import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ALERT_KINDS, type AlertKind } from '../../../shared/alerts';
import { findAsset, resolveAsset } from '../../../shared/catalog';
import type { Range } from '../../../shared/types';
import { RANGES } from '../../../shared/types';
import { useChat } from '../assistant';
import { fmtNum, fmtPct, fmtPrice, fmtTime, parseDecimal, parseSignedDecimal } from '../core/format';
import { useAsync, useQuotes } from '../hooks';
import { useNav } from '../nav';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { PriceChart } from '../ui/Chart';
import { Banner, Button, Field, Row, Section, Segmented, success, tap } from '../ui/kit';

const SYMBOL_ALERTS = ALERT_KINDS.filter((k) => k !== 'portfolio_drawdown');

export function AssetDetail({ symbol, topInset }: { symbol: string; topInset: number }) {
  const { t, lang, api, data, toggleWatch, update, mode } = useStore();
  const c = useColors();
  const nav = useNav();
  const asset = findAsset(symbol) ?? resolveAsset(symbol);
  const [range, setRange] = useState<Range>('1d');
  const { quotes } = useQuotes([symbol]);
  const q = quotes.get(symbol);
  const hist = useAsync(() => api.history(symbol, range), [api, symbol, range, mode]);
  const analysis = useAsync(() => api.analysis(symbol, '1y'), [api, symbol, mode]);
  const news = useAsync(() => api.news(symbol), [api, symbol, mode]);
  const chat = useChat();
  const watching = data.watchlist.includes(symbol);
  const position = data.account.positions.find((p) => p.symbol === symbol);
  const alerts = data.alerts.filter((a) => a.symbol === symbol);
  const [alertKind, setAlertKind] = useState<AlertKind>('price_above');
  const [threshold, setThreshold] = useState('');
  const [alertMsg, setAlertMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const candles = hist.data?.candles ?? [];
  const first = candles[0]?.c;
  const lastC = candles[candles.length - 1]?.c;
  const rangeChange = range === '1d' ? q?.changePct : first && lastC ? (lastC / first - 1) * 100 : undefined;
  const baseline = range === '1d' && q ? q.price - q.change : undefined;
  const stats = useMemo(() => {
    if (!candles.length) return null;
    return { open: candles[0].o, high: Math.max(...candles.map((x) => x.h)), low: Math.min(...candles.map((x) => x.l)), volume: candles.reduce((s, x) => s + x.v, 0) };
  }, [candles]);
  const a = analysis.data;
  const cur = asset?.category === 'index' ? undefined : q?.currency ?? asset?.currency;
  const ctx = { screen: 'asset', symbol };

  const createAlert = () => {
    // Günlük değişim alarmı işaretlidir (−5 = %5 düşüş); diğerleri pozitif
    const v = alertKind === 'change_pct' ? parseSignedDecimal(threshold) : parseDecimal(threshold);
    if (v == null || v === 0 || (alertKind !== 'change_pct' && v < 0)) {
      setAlertMsg({ ok: false, text: t('alert.invalid') });
      return;
    }
    update((d) => ({ ...d, alerts: [...d.alerts, { id: `al-${Date.now()}`, kind: alertKind, symbol, threshold: v, active: true, once: alertKind === 'stop_loss' || alertKind === 'take_profit', cooldownMs: 3_600_000 }] }));
    setThreshold('');
    setAlertMsg({ ok: true, text: t('alert.created') });
    success();
  };

  return (
    <ScrollView testID="asset-detail" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: topInset, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
      <View style={s.nav}>
        <Pressable testID="asset-back" accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => { tap(); nav.back(); }} hitSlop={12}>
          <Text style={[ty.body, { color: c.primary }]}>‹ {t('common.back')}</Text>
        </Pressable>
        <Pressable testID="asset-watch" accessibilityRole="button" accessibilityLabel={watching ? t('watch.remove') : t('watch.add')} onPress={() => { tap(); toggleWatch(symbol); }} hitSlop={12}>
          <Text style={{ fontSize: 22, color: c.primary }}>{watching ? '★' : '☆'}</Text>
        </Pressable>
      </View>
      <View style={s.head}>
        <Text accessibilityRole="header" style={[ty.largeTitle, { color: c.text }]}>{symbol}</Text>
        <Text style={[ty.subhead, { color: c.muted }]}>{asset?.name ?? symbol} · {asset ? t(`cat.${asset.category}`) : ''}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 8, flexWrap: 'wrap' }}>
          <Text testID="detail-price" style={[ty.title2, ty.mono, { color: c.text, fontSize: 30 }]}>{fmtPrice(lang, q?.price, cur)}</Text>
          <Text testID="detail-change" style={[ty.headline, ty.mono, { color: (rangeChange ?? 0) >= 0 ? c.up : c.down, marginLeft: 10 }]}>{fmtPct(lang, rangeChange)}</Text>
        </View>
        {q ? <Text style={[ty.caption, { color: c.muted, marginTop: 2 }]}>{t('common.source', { source: q.source === 'demo' ? t('common.demo') : q.source, time: fmtTime(lang, q.time) })}{q.delayed ? ` · ${t('common.delayed')}` : ''}</Text> : null}
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
        <PriceChart testID="price-chart" candles={candles} range={range} currency={cur} baseline={baseline} />
        <View style={{ marginTop: 10 }}>
          <Segmented testID="range" label="range" value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r, label: t(`range.${r}`) }))} />
        </View>
      </View>

      <View style={s.actions}>
        <View style={{ flex: 1 }}><Button testID="buy" kind="up" label={t('asset.buy')} onPress={() => nav.openTrade(symbol, 'buy')} /></View>
        <View style={{ width: 10 }} />
        <View style={{ flex: 1 }}><Button testID="sell" kind="down" label={t('asset.sell')} disabled={!position} onPress={() => nav.openTrade(symbol, 'sell')} /></View>
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: 10 }}>
        <Button testID="ask-ai" kind="tinted" label={`✦ ${t('asset.askAi')}`} onPress={() => nav.ask(t('ai.askAbout', { symbol }), ctx)} />
      </View>

      {position ? (
        <Section header={t('asset.position')}>
          <Row title={t('pf.qty', { qty: fmtNum(lang, position.qty, 6), avg: fmtPrice(lang, position.avgPrice, position.currency) })} value={q ? fmtPct(lang, (q.price / position.avgPrice - 1) * 100) : '–'} last={!position.stopLoss} />
          {position.stopLoss ? <Row title={t('trade.stop')} value={fmtPrice(lang, position.stopLoss, position.currency)} last /> : null}
        </Section>
      ) : null}

      {stats ? (
        <Section header={t('asset.stats')}>
          <Row title={t('asset.open')} value={fmtPrice(lang, stats.open)} />
          <Row title={t('asset.high')} value={fmtPrice(lang, stats.high)} />
          <Row title={t('asset.low')} value={fmtPrice(lang, stats.low)} />
          {stats.volume > 0 ? <Row title={t('asset.volume')} value={fmtNum(lang, stats.volume, 0)} /> : null}
          <Row title={t('asset.rangeReturn')} value={fmtPct(lang, first && lastC ? (lastC / first - 1) * 100 : null)} last />
        </Section>
      ) : null}

      {a ? (
        <Section header={t('asset.technical')} footer={`${t('asset.indicatorNote')} ${t('common.source', { source: a.source === 'demo' ? t('common.demo') : a.source, time: fmtTime(lang, a.asOf) })}`}>
          <Row testID="tech-overall" title={t('asset.overall')} value={t(`signal.${a.overall}`)} />
          <Row testID="tech-rsi" title={t('asset.rsi')} value={fmtNum(lang, a.rsi14, 1)} />
          <Row title={t('asset.sma')} value={`${fmtPrice(lang, a.sma20)} / ${fmtPrice(lang, a.sma50)}`} />
          <Row title={t('asset.macd')} value={fmtNum(lang, a.macd.histogram, 3)} />
          <Row title={t('asset.bollinger')} value={`${fmtPrice(lang, a.bollinger.lower)} – ${fmtPrice(lang, a.bollinger.upper)}`} />
          <Row title={t('asset.atr')} value={`${fmtPrice(lang, a.atr14)} (${fmtPct(lang, a.atrPct != null ? a.atrPct * 100 : null, false)})`} />
          <Row title={t('asset.stoch')} value={`${fmtNum(lang, a.stochastic.k, 0)} / ${fmtNum(lang, a.stochastic.d, 0)}`} />
          <Row title={t('asset.vwap')} value={fmtPrice(lang, a.vwap)} />
          <Row title={t('asset.support')} value={a.support.map((x) => fmtPrice(lang, x.price)).join(' · ') || '–'} />
          <Row title={t('asset.resistance')} value={a.resistance.map((x) => fmtPrice(lang, x.price)).join(' · ') || '–'} />
          <Row title={t('asset.volatility')} value={fmtPct(lang, a.volatility * 100, false)} />
          <Row title={t('asset.maxdd')} value={fmtPct(lang, -a.maxDrawdown * 100)} />
          <Row title={t('asset.var')} value={fmtPct(lang, -a.var95 * 100)} />
          <Row title={t('asset.sharpe')} value={fmtNum(lang, a.sharpe, 2)} last />
        </Section>
      ) : null}

      <Section header={t('asset.aiComment')} footer={t('ai.disclaimer')}>
        {chat.messages.filter((m) => m.role === 'assistant').slice(-1).map((m) => (
          <View key={m.id} style={{ padding: 16 }}>
            {(m.notices ?? []).map((n) => <Text key={n} style={[ty.footnote, { color: c.warn, marginBottom: 6 }]}>{n}</Text>)}
            <Text testID="ai-comment" style={[ty.callout, { color: c.text, lineHeight: 22 }]}>{m.content || (m.tool ? t('ai.tool', { tool: t(`ai.tool.${m.tool}` as never) }) : t('ai.thinking'))}</Text>
            {m.error ? <Text style={[ty.footnote, { color: c.down, marginTop: 6 }]}>{m.error}</Text> : null}
          </View>
        ))}
        <Row testID="ai-comment-btn" title={`✦ ${t('asset.aiCommentBtn')}`} onPress={() => chat.send(t('ai.askAbout', { symbol }), ctx)} last />
      </Section>

      <Section header={t('asset.alerts')}>
        {alerts.map((al) => (
          <Row key={al.id} title={`${t(`alert.kind.${al.kind}`)} ${fmtNum(lang, al.threshold, 4)}`} subtitle={al.active ? undefined : t('common.off')}
            right={<Pressable accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => update((d) => ({ ...d, alerts: d.alerts.filter((x) => x.id !== al.id) }))} hitSlop={10}><Text style={{ color: c.down }}>{t('common.delete')}</Text></Pressable>} />
        ))}
        <View style={{ padding: 12 }}>
          <View style={s.kinds}>
            {SYMBOL_ALERTS.map((k) => (
              <Pressable key={k} testID={`alert-kind-${k}`} accessibilityRole="radio" accessibilityState={{ selected: k === alertKind }} onPress={() => { tap(); setAlertKind(k); }} style={[s.kind, { backgroundColor: k === alertKind ? c.primary : c.fill }]}>
                <Text style={[ty.footnote, { color: k === alertKind ? '#fff' : c.text }]}>{t(`alert.kind.${k}`)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Field testID="alert-threshold" label={t('alert.threshold')} keyboardType={alertKind === 'change_pct' ? 'numbers-and-punctuation' : 'decimal-pad'} value={threshold} onChangeText={setThreshold} placeholder={q ? fmtNum(lang, alertKind.startsWith('rsi') ? 70 : alertKind === 'change_pct' ? -3 : q.price, 4) : ''} />
        {alertMsg ? <Text testID="alert-msg" style={[ty.footnote, { color: alertMsg.ok ? c.up : c.down, marginHorizontal: 16, marginTop: 8 }]}>{alertMsg.text}</Text> : null}
        <Row testID="alert-create" title={t('alert.create')} onPress={createAlert} last />
      </Section>

      <Section header={t('asset.news')}>
        {(news.data ?? []).slice(0, 5).map((n, i, arr) => (
          <Row key={n.id} title={<Text style={[ty.subhead, { color: c.text, fontWeight: '600' }]} numberOfLines={2}>{n.title}</Text>} subtitle={`${n.source} · ${fmtTime(lang, n.publishedAt)}`} onPress={() => void Linking.openURL(n.url)} chevron last={i === arr.length - 1} />
        ))}
        {!news.loading && !news.data?.length ? <Row title={t('news.empty')} last /> : null}
      </Section>
      <Banner level="info">{t('risk.disclaimer')}</Banner>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 44 },
  head: { paddingHorizontal: 20 },
  actions: { flexDirection: 'row', paddingHorizontal: 16, marginTop: 16 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kind: { borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
});
