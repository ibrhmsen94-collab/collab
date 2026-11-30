// iOS HIG tarzı yapı taşları: büyük başlık, grouped inset bölümler, satırlar, segment kontrol.
import * as Haptics from 'expo-haptics';
import { memo, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import type { Level } from '../../../shared/types';
import { useStore } from '../store';
import { type as ty, useColors } from '../theme';

export const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined);
};
export const success = () => {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
};
export const warnHaptic = () => {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
};

export function LargeTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={s.titleRow}>
      <Text accessibilityRole="header" style={[ty.largeTitle, { color: c.text, flex: 1 }]} numberOfLines={1}>{children}</Text>
      {right}
    </View>
  );
}

export function Section({ header, footer, children, style }: { header?: ReactNode; footer?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[s.section, style]}>
      {header ? <Text accessibilityRole="header" style={[ty.footnote, s.sectionHeader, { color: c.muted }]}>{typeof header === 'string' ? header.toLocaleUpperCase() : header}</Text> : null}
      <View style={[s.group, { backgroundColor: c.card }]}>{children}</View>
      {footer ? <Text style={[ty.footnote, s.sectionFooter, { color: c.muted }]}>{footer}</Text> : null}
    </View>
  );
}

export const Row = memo(function Row({ title, subtitle, value, right, onPress, last, testID, accessibilityLabel, destructive, chevron }: {
  title: ReactNode; subtitle?: ReactNode; value?: ReactNode; right?: ReactNode; onPress?: () => void; last?: boolean; testID?: string; accessibilityLabel?: string; destructive?: boolean; chevron?: boolean;
}) {
  const c = useColors();
  const body = (
    <View style={[s.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof title === 'string' ? <Text style={[ty.body, { color: destructive ? c.down : onPress && !chevron && !value && !right ? c.primary : c.text }]} numberOfLines={1}>{title}</Text> : title}
        {subtitle ? (typeof subtitle === 'string' ? <Text style={[ty.footnote, { color: c.muted, marginTop: 2 }]} numberOfLines={2}>{subtitle}</Text> : subtitle) : null}
      </View>
      {value != null ? (typeof value === 'string' ? <Text style={[ty.body, ty.mono, { color: c.muted, marginLeft: 8 }]} numberOfLines={1}>{value}</Text> : value) : null}
      {right}
      {chevron ? <Text style={[ty.body, { color: c.tertiary, marginLeft: 8 }]}>›</Text> : null}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={() => { tap(); onPress(); }} style={({ pressed }) => pressed && { backgroundColor: c.fill }}>
      {body}
    </Pressable>
  );
});

export function SwitchRow({ title, subtitle, value, onChange, last, testID, disabled }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean; testID?: string; disabled?: boolean }) {
  const c = useColors();
  return (
    <Row
      title={title}
      subtitle={subtitle}
      last={last}
      right={<Switch testID={testID} accessibilityLabel={title} value={value} disabled={disabled} onValueChange={(v) => { tap(); onChange(v); }} trackColor={{ true: c.up, false: c.fill }} />}
    />
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, testID, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; testID?: string; label?: string }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[s.seg, { backgroundColor: c.fill }]}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            testID={testID ? `${testID}-${o.value}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            onPress={() => { tap(); onChange(o.value); }}
            style={[s.segItem, sel && [s.segSel, { backgroundColor: c.elevated }]]}
          >
            <Text style={[ty.footnote, { color: c.text, fontWeight: sel ? '600' : '500' }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled, testID, small }: { label: string; onPress: () => void; kind?: 'primary' | 'tinted' | 'plain' | 'danger' | 'up' | 'down'; disabled?: boolean; testID?: string; small?: boolean }) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'up' ? c.up : kind === 'down' ? c.down : kind === 'tinted' ? c.fill : 'transparent';
  const fg = kind === 'primary' || kind === 'up' || kind === 'down' ? '#fff' : kind === 'danger' ? c.down : c.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Text style={[small ? ty.subhead : ty.headline, { color: fg, fontWeight: '600' }]}>{label}</Text>
    </Pressable>
  );
}

/** Apple Stocks tarzı değişim kutucuğu. */
export const ChangePill = memo(function ChangePill({ pct, testID }: { pct: number | null | undefined; testID?: string }) {
  const c = useColors();
  const { lang } = useStore();
  const v = pct ?? 0;
  const bg = v > 0 ? c.up : v < 0 ? c.down : c.tertiary;
  const n = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang === 'tr' ? 'tr-TR' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(v));
  const label = `${v > 0 ? '+' : v < 0 ? '−' : ''}${lang === 'tr' ? '%' + n : n + '%'}`;
  return (
    <View testID={testID} style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[ty.subhead, ty.mono, { color: '#fff', fontWeight: '600', textAlign: 'right' }]}>{pct == null ? '–' : label}</Text>
    </View>
  );
});

export function LevelBadge({ level }: { level: Level }) {
  const c = useColors();
  const { t } = useStore();
  const color = level === 'critical' ? c.critical : level === 'warning' ? c.warn : c.info;
  return (
    <View style={[s.badge, { borderColor: color }]}>
      <Text style={[ty.caption, { color, fontWeight: '700' }]}>{t(`level.${level}`)}</Text>
    </View>
  );
}

export function SearchField(props: TextInputProps) {
  const c = useColors();
  return (
    <View style={[s.search, { backgroundColor: c.fill }]}>
      <Text style={{ color: c.muted, marginRight: 6, fontSize: 15 }}>⌕</Text>
      <TextInput placeholderTextColor={c.muted} autoCorrect={false} autoCapitalize="characters" clearButtonMode="while-editing" style={[ty.body, { flex: 1, color: c.text, paddingVertical: 7, outlineStyle: 'none' } as object]} {...props} />
    </View>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const c = useColors();
  return (
    <View style={[s.field, { borderBottomColor: c.separator }]}>
      <Text style={[ty.body, { color: c.text, width: 130 }]}>{label}</Text>
      <TextInput placeholderTextColor={c.muted} keyboardType="decimal-pad" style={[ty.body, ty.mono, { flex: 1, color: c.text, textAlign: 'right', paddingVertical: 4, outlineStyle: 'none' } as object]} accessibilityLabel={label} {...props} />
      {error ? <Text style={[ty.caption, { color: c.down, marginLeft: 6 }]}>{error}</Text> : null}
    </View>
  );
}

export function Banner({ children, level = 'info', testID }: { children: ReactNode; level?: Level; testID?: string }) {
  const c = useColors();
  const color = level === 'critical' ? c.critical : level === 'warning' ? c.warn : c.info;
  return (
    <View testID={testID} accessibilityRole="alert" style={[s.banner, { backgroundColor: c.card, borderLeftColor: color }]}>
      <Text style={[ty.footnote, { color: c.text }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  section: { marginTop: 18, marginHorizontal: 16 },
  sectionHeader: { marginLeft: 16, marginBottom: 6 },
  sectionFooter: { marginHorizontal: 16, marginTop: 6, lineHeight: 18 },
  group: { borderRadius: 10, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: 10, paddingRight: 16, marginLeft: 16 },
  seg: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 7, minHeight: 30 },
  segSel: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  btnSmall: { paddingVertical: 7, paddingHorizontal: 12, minHeight: 34, borderRadius: 9 },
  pill: { minWidth: 82, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 10 },
  badge: { borderWidth: 1, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1, marginRight: 8, alignSelf: 'flex-start' },
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingHorizontal: 10, marginHorizontal: 16, marginTop: 4 },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginLeft: 16, paddingRight: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  banner: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 10, borderLeftWidth: 4 },
});
