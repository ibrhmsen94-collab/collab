import { StyleSheet, Text, View } from 'react-native';
import type { Night } from '../core/stats';
import type { Stage } from '../core/types';
import { useStore } from '../store';
import { font, useColors } from '../theme';
import { clockOf, hm } from '../core/stats';
import { MIN } from '../core/sleep';

const LEVEL: Record<Stage, number> = { awake: 0, light: 1, deep: 2 };

/** Uyku evreleri grafiği (hipnogram): 5 dakikalık sütunlar, en baskın evre. */
export function Hypnogram({ stages, start, end }: { stages: Stage[]; start: number; end: number }) {
  const c = useColors();
  const { t } = useStore();
  const color: Record<Stage, string> = { awake: c.awake, light: c.light, deep: c.deep };
  const step = Math.max(1, Math.ceil(stages.length / 96));
  const cols: Stage[] = [];
  for (let i = 0; i < stages.length; i += step) {
    const n = { awake: 0, light: 0, deep: 0 };
    stages.slice(i, i + step).forEach((s) => n[s]++);
    cols.push((Object.keys(n) as Stage[]).reduce((a, b) => (n[b] > n[a] ? b : a)));
  }
  const H = 26;
  return (
    <View accessible accessibilityLabel={`${t('stage.deep')}/${t('stage.light')}/${t('stage.awake')}`} testID="hypnogram">
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 52, justifyContent: 'space-between', paddingVertical: 4 }}>
          {(['awake', 'light', 'deep'] as Stage[]).map((s) => (
            <Text key={s} style={[st.axis, { color: c.muted, fontFamily: font, height: H }]}>{t(`stage.${s}`)}</Text>
          ))}
        </View>
        <View style={{ flex: 1, height: H * 3 + 8, flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 }}>
          {cols.map((s, i) => (
            <View key={i} style={{ flex: 1, height: H * 3 }}>
              <View style={{ position: 'absolute', top: LEVEL[s] * H + 4, left: 0.5, right: 0.5, height: H - 8, borderRadius: 3, backgroundColor: color[s] }} />
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: 52, marginTop: 4 }}>
        <Text style={[st.axis, { color: c.muted, fontFamily: font }]}>{clockOf(start)}</Text>
        <Text style={[st.axis, { color: c.muted, fontFamily: font }]}>{clockOf(end)}</Text>
      </View>
    </View>
  );
}

/** Evre dağılımı yatay çubuk. */
export function StageBar({ deep, light, awake }: { deep: number; light: number; awake: number }) {
  const c = useColors();
  const { t } = useStore();
  const total = deep + light + awake || 1;
  const parts: [Stage, number, string][] = [['deep', deep, c.deep], ['light', light, c.light], ['awake', awake, c.awake]];
  return (
    <View>
      <View style={[st.bar, { backgroundColor: c.fill }]}>
        {parts.map(([k, v, col]) => (v > 0 ? <View key={k} style={{ flex: v / total, backgroundColor: col }} /> : null))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 }}>
        {parts.map(([k, v, col]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col, marginRight: 6 }} />
            <Text testID={`stage-${k}`} style={{ color: c.muted, fontSize: 13, fontFamily: font }}>{t(`stage.${k}`)} {hm(v)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Son 7 günün uyku süresi çubukları ve hedef çizgisi. */
export function WeekBars({ list, now, goalMin, lang }: { list: Night[]; now: number; goalMin: number; lang: string }) {
  const c = useColors();
  const { t } = useStore();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    const from = d.getTime();
    const mins = list
      .filter((n) => n.session.end >= from && n.session.end < from + 1440 * MIN)
      .reduce((a, n) => a + n.summary.asleepMin, 0);
    return { label: d.toLocaleDateString(lang, { weekday: 'narrow' }), mins };
  });
  const max = Math.max(goalMin * 1.25, ...days.map((d) => d.mins));
  const H = 140;
  return (
    <View testID="week-bars">
      <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end' }}>
        <View style={[st.goal, { bottom: (goalMin / max) * H, borderColor: c.good }]}>
          <Text style={{ position: 'absolute', right: 0, top: -16, fontSize: 11, color: c.good, fontFamily: font }}>{t('trend.goal')} {hm(goalMin)}</Text>
        </View>
        {days.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <View
              accessible accessibilityLabel={`${d.label}: ${hm(d.mins)}`}
              style={{ width: '56%', height: Math.max(3, (d.mins / max) * H), borderRadius: 6, backgroundColor: d.mins ? (d.mins >= goalMin ? c.primary : c.light) : c.fill }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {days.map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: i === 6 ? c.text : c.muted, fontSize: 12, fontWeight: i === 6 ? '600' : '400', fontFamily: font }}>{d.label}</Text>
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  axis: { fontSize: 11, lineHeight: 26 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed' },
});
