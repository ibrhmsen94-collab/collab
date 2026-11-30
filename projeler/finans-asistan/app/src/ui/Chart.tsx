import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Candle, Range } from '../../../shared/types';
import { downsample, geometry, nearestIndex } from '../core/chart';
import { fmtAxisTime, fmtPct, fmtPrice } from '../core/format';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';
import { tap } from './kit';

export const Sparkline = memo(function Sparkline({ values, up, width = 64, height = 30, baseline }: { values: number[]; up: boolean; width?: number; height?: number; baseline?: number }) {
  const c = useColors();
  const g = useMemo(() => geometry(downsample(values, 48), width, height, 2, baseline != null ? [baseline] : []), [values, width, height, baseline]);
  if (values.length < 2) return <View style={{ width, height }} />;
  return (
    <Svg width={width} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {baseline != null ? <Line x1={0} x2={width} y1={g.yOf(baseline)} y2={g.yOf(baseline)} stroke={c.tertiary} strokeWidth={1} strokeDasharray="2,3" /> : null}
      <Path d={g.line} stroke={up ? c.up : c.down} strokeWidth={1.6} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
});

/** Detay grafiği: alan dolgulu çizgi, önceki kapanış çizgisi, sürükleyerek değer okuma. */
export const PriceChart = memo(function PriceChart({ candles, range, currency, baseline, height = 220, testID }: { candles: Candle[]; range: Range; currency?: string; baseline?: number; height?: number; testID?: string }) {
  const c = useColors();
  const { lang } = useStore();
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const pts = useMemo(() => downsample(candles, 240), [candles]);
  const closes = useMemo(() => pts.map((p) => p.c), [pts]);
  const ref = baseline ?? closes[0];
  const last = closes[closes.length - 1];
  const up = last >= ref;
  const color = up ? c.up : c.down;
  const g = useMemo(() => geometry(closes, w, height, 8, baseline != null ? [baseline] : []), [closes, w, height, baseline]);
  const intraday = range === '1d' || range === '5d';

  const onMove = (e: GestureResponderEvent) => {
    const i = nearestIndex(e.nativeEvent.locationX, w, closes.length);
    if (i !== idx) {
      setIdx(i);
      tap();
    }
  };
  const sel = idx != null ? pts[idx] : null;
  const selChange = sel ? ((sel.c - ref) / ref) * 100 : null;

  return (
    <View testID={testID} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View style={s.readout}>
        {sel ? (
          <Text testID="chart-readout" style={[ty.footnote, ty.mono, { color: c.muted }]}>
            {fmtAxisTime(lang, sel.t, intraday)} · <Text style={{ color: c.text, fontWeight: '600' }}>{fmtPrice(lang, sel.c, currency)}</Text> · <Text style={{ color: (selChange ?? 0) >= 0 ? c.up : c.down }}>{fmtPct(lang, selChange)}</Text>
          </Text>
        ) : (
          <Text style={[ty.footnote, { color: 'transparent' }]}>·</Text>
        )}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${fmtPrice(lang, closes[0], currency)} → ${fmtPrice(lang, last, currency)}`}
        style={{ height }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={onMove}
        onResponderMove={onMove}
        onResponderRelease={() => setIdx(null)}
        onResponderTerminate={() => setIdx(null)}
      >
        {w > 0 && closes.length > 1 ? (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {baseline != null ? <Line x1={0} x2={w} y1={g.yOf(baseline)} y2={g.yOf(baseline)} stroke={c.tertiary} strokeWidth={1} strokeDasharray="3,4" /> : null}
            <Path d={g.area} fill="url(#fill)" />
            <Path d={g.line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {idx != null ? <Line x1={g.xs[idx]} x2={g.xs[idx]} y1={0} y2={height} stroke={c.muted} strokeWidth={1} /> : null}
          </Svg>
        ) : null}
      </View>
      <View style={s.axis}>
        <Text style={[ty.caption, { color: c.muted }]}>{pts[0] ? fmtAxisTime(lang, pts[0].t, intraday) : ''}</Text>
        <Text style={[ty.caption, { color: c.muted }]}>{pts.length ? fmtAxisTime(lang, pts[pts.length - 1].t, intraday) : ''}</Text>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  readout: { height: 20, justifyContent: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
