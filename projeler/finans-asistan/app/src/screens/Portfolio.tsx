import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fxSymbolsFor } from '../../../shared/fx';
import { fmtMoney, fmtNum, fmtPct, fmtPrice, fmtTime } from '../core/format';
import { newAccount, pushValueHistory, valuate } from '../core/portfolio';
import { useAsync, useQuotes } from '../hooks';
import { useNav } from '../nav';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { Banner, Button, LargeTitle, LevelBadge, Row, Section } from '../ui/kit';
import { findingText } from './TradeSheet';

const CAT_COLORS = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F', '#64D2FF', '#FFD60A', '#8E8E93'];

function ScoreRing({ score, color, size = 84 }: { score: number; color: string; size?: number }) {
  const c = useColors();
  const r = size / 2 - 6;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.fill} strokeWidth={8} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={8} fill="none" strokeDasharray={`${(len * score) / 100},${len}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <Text testID="health-score" style={[ty.title2, ty.mono, { color: c.text }]}>{score}</Text>
    </View>
  );
}

export function PortfolioScreen({ header }: { header: React.ReactElement }) {
  const { t, lang, api, data, update, mode } = useStore();
  const c = useColors();
  const nav = useNav();
  const acc = data.account;
  const symbols = useMemo(() => [...acc.positions.map((p) => p.symbol), ...fxSymbolsFor(acc.positions.map((p) => p.currency))], [acc.positions]);
  const { quotes } = useQuotes(symbols);
  const v = useMemo(() => valuate(acc, quotes), [acc, quotes]);
  const positions = useMemo(() => acc.positions.map((p) => ({ symbol: p.symbol, qty: p.qty, avgPrice: p.avgPrice, stopLoss: p.stopLoss })), [acc.positions]);
  const risk = useAsync(() => api.portfolioRisk(positions, acc.cash, data.settings.riskProfile), [api, positions, acc.cash, data.settings.riskProfile, mode]);
  const [confirmReset, setConfirmReset] = useState(false);

  // Portföy değer geçmişi (düşüş alarmı için)
  useEffect(() => {
    if (!acc.positions.length || quotes.size === 0) return;
    const last = data.valueHistory[data.valueHistory.length - 1];
    if (last && Math.abs(last.v - v.total) < 0.005 && Date.now() - last.t < 3_600_000) return;
    update((d) => ({ ...d, valueHistory: pushValueHistory(d.valueHistory, Date.now(), v.total) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.total]);

  const h = risk.data?.health;
  const scoreColor = !h ? c.muted : h.score >= 75 ? c.up : h.score >= 50 ? c.warn : c.down;
  const scoreLabel = !h ? '' : h.score >= 75 ? t('health.good') : h.score >= 50 ? t('health.fair') : t('health.poor');
  const alloc = Object.entries(v.allocation).filter(([, w]) => (w ?? 0) > 0.0005).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  const fmt = (n: number) => fmtMoney(lang, n);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
      {header}
      <LargeTitle>{t('tab.portfolio')}</LargeTitle>
      <Banner testID="paper-banner" level="info">{t('pf.paperBanner', { cash: fmtNum(lang, acc.startCash, 0) })}</Banner>
      {v.unpriced.length ? <Banner testID="pf-fx-missing" level="critical">{t('pf.fxMissing', { symbols: v.unpriced.join(', ') })}</Banner> : null}
      <View style={s.hero}>
        <Text style={[ty.footnote, { color: c.muted }]}>{t('pf.total')}</Text>
        <Text testID="pf-total" style={[ty.largeTitle, ty.mono, { color: c.text }]}>{fmt(v.total)}</Text>
        <Text style={[ty.subhead, ty.mono, { color: v.totalReturnPct >= 0 ? c.up : c.down }]}>
          {t('pf.return')}: {fmtPct(lang, v.totalReturnPct)} · {t('pf.today')}: <Text testID="pf-today">{fmt(v.dayChangeEur)}</Text>
        </Text>
      </View>
      <Section>
        <Row title={t('pf.cash')} value={fmt(v.cash)} testID="pf-cash" />
        <Row title={t('pf.invested')} value={fmt(v.invested)} />
        <Row title={t('pf.unrealized')} value={<Text style={[ty.body, ty.mono, { color: v.unrealized >= 0 ? c.up : c.down }]}>{fmt(v.unrealized)}</Text>} />
        <Row title={t('pf.realized')} value={<Text style={[ty.body, ty.mono, { color: v.realized >= 0 ? c.up : c.down }]}>{fmt(v.realized)}</Text>} last />
      </Section>

      <Section header={t('pf.health')} footer={`${t('pf.healthNote')} ${t('risk.disclaimer')}`}>
        <View style={s.health}>
          {h ? <ScoreRing score={h.score} color={scoreColor} /> : <View style={{ width: 84, height: 84 }} />}
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={[ty.title3, { color: scoreColor }]}>{scoreLabel}</Text>
            {risk.data ? <Text style={[ty.footnote, { color: c.muted, marginTop: 4 }]}>{t('pf.vol')}: {fmtPct(lang, risk.data.volatility * 100, false)} · {t('pf.corr')}: {fmtNum(lang, risk.data.avgCorrelation, 2)}</Text> : null}
          </View>
        </View>
      </Section>

      <Section header={t('pf.risks')}>
        <View testID="risk-list">
          {(h?.findings ?? []).filter((f) => f.code !== 'empty').map((f, i) => (
            <View key={f.code + i} style={[s.finding, { borderBottomColor: c.separator }]}>
              <LevelBadge level={f.level} />
              <Text style={[ty.subhead, { color: c.text, flex: 1 }]}>{findingText(t, f, (n) => fmtMoney(lang, n))}</Text>
            </View>
          ))}
          {h && !h.findings.filter((f) => f.code !== 'empty').length ? <Row title={t('pf.noRisks')} last /> : null}
        </View>
      </Section>

      <Section header={t('pf.allocation')}>
        <View style={{ padding: 16 }}>
          <View style={s.bar}>
            {alloc.map(([k, w], i) => <View key={k} style={{ flex: w ?? 0, backgroundColor: CAT_COLORS[i % CAT_COLORS.length] }} />)}
          </View>
          <View style={s.legend}>
            {alloc.map(([k, w], i) => (
              <View key={k} style={s.legendItem}>
                <View style={[s.swatch, { backgroundColor: CAT_COLORS[i % CAT_COLORS.length] }]} />
                <Text style={[ty.footnote, { color: c.text }]}>{t(`cat.${k}` as never)} {fmtPct(lang, (w ?? 0) * 100, false)}</Text>
              </View>
            ))}
          </View>
        </View>
      </Section>

      <Section header={t('pf.positions')}>
        {v.rows.map((r, i) => (
          <Row
            key={r.symbol}
            testID={`pos-${r.symbol}`}
            onPress={() => nav.openAsset(r.symbol)}
            title={<View><Text style={[ty.headline, { color: c.text }]}>{r.symbol}</Text><Text style={[ty.footnote, { color: c.muted }]}>{t('pf.qty', { qty: fmtNum(lang, r.qty, 6), avg: fmtPrice(lang, r.avgPrice, r.currency) })}{r.stopLoss ? ` · SL ${fmtPrice(lang, r.stopLoss)}` : ''}</Text></View>}
            value={<View style={{ alignItems: 'flex-end' }}><Text style={[ty.body, ty.mono, { color: c.text }]}>{fmt(r.valueEur)}</Text><Text style={[ty.footnote, ty.mono, { color: r.pnlEur >= 0 ? c.up : c.down }]}>{fmt(r.pnlEur)} ({fmtPct(lang, r.pnlPct)})</Text></View>}
            last={i === v.rows.length - 1}
          />
        ))}
        {!v.rows.length ? <Row testID="pf-empty" title={<Text style={[ty.subhead, { color: c.muted }]}>{t('pf.empty')}</Text>} last /> : null}
      </Section>

      <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
        <Button testID="pf-ask" kind="tinted" label={`✦ ${t('pf.askAi')}`} onPress={() => nav.ask(t('ai.askPortfolio'), { screen: 'portfolio', portfolio: { positions, cash: acc.cash } })} />
      </View>

      {acc.trades.length ? (
        <Section header={t('pf.trades')}>
          {acc.trades.slice(-8).reverse().map((tr, i, arr) => (
            <Row key={tr.id} title={`${tr.side === 'buy' ? t('asset.buy') : t('asset.sell')} ${tr.symbol}`} subtitle={fmtTime(lang, tr.time)} value={`${fmtNum(lang, tr.qty, 6)} × ${fmtPrice(lang, tr.price, tr.currency)}`} last={i === arr.length - 1} />
          ))}
        </Section>
      ) : null}

      <Section footer={confirmReset ? t('pf.resetConfirm') : undefined}>
        <Row testID="pf-reset" title={t('pf.reset')} destructive onPress={() => {
          if (!confirmReset) return setConfirmReset(true);
          update((d) => ({ ...d, account: newAccount(10_000), valueHistory: [] }));
          setConfirmReset(false);
        }} last />
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 20, marginTop: 14 },
  health: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  finding: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, paddingRight: 16, marginLeft: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  swatch: { width: 10, height: 10, borderRadius: 3, marginRight: 6 },
});
