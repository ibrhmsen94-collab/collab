/** iOS Human Interface tarzı bileşenler: gruplanmış liste, kapsül buton, halka göstergesi. */
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useStore } from '../store';
import { font, rounded, useColors } from '../theme';

export function Section({ header, footer, children, testID }: { header?: string; footer?: string; children: ReactNode; testID?: string }) {
  const c = useColors();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={s.section} testID={testID}>
      {header ? <Text accessibilityRole="header" style={[s.sectionHeader, { color: c.muted }]}>{header.toLocaleUpperCase()}</Text> : null}
      <View style={[s.group, { backgroundColor: c.card }]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[s.sep, { backgroundColor: c.sep }]} /> : null}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={[s.footer, { color: c.muted }]}>{footer}</Text> : null}
    </View>
  );
}

export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  return <View testID={testID} style={[s.card, { backgroundColor: c.card }, style]}>{children}</View>;
}

export function Txt({ children, kind = 'body', color, style, testID, center }: {
  children: ReactNode; kind?: 'large' | 'title' | 'headline' | 'body' | 'sub' | 'caption'; color?: string;
  style?: object; testID?: string; center?: boolean;
}) {
  const c = useColors();
  const k = TYPE[kind];
  return (
    <Text
      testID={testID}
      accessibilityRole={kind === 'large' || kind === 'title' ? 'header' : undefined}
      style={[{ color: color ?? (kind === 'sub' || kind === 'caption' ? c.muted : c.text), fontFamily: font }, k, center && { textAlign: 'center' }, style]}
    >
      {children}
    </Text>
  );
}

export function Row({ label, value, onPress, testID, destructive, icon }: {
  label: string; value?: string; onPress?: () => void; testID?: string; destructive?: boolean; icon?: string;
}) {
  const c = useColors();
  const body = (
    <View style={s.row}>
      {icon ? <Text style={[s.icon, { color: c.primary }]}>{icon}</Text> : null}
      <Text style={[s.rowLabel, { color: destructive ? c.danger : onPress && !value ? c.primary : c.text, fontFamily: font }]}>{label}</Text>
      {value ? <Text testID={testID && `${testID}-value`} style={[s.rowValue, { color: c.muted, fontFamily: font }]}>{value}</Text> : null}
      {onPress && value ? <Text style={{ color: c.faint, fontSize: 20, marginLeft: 6 }}>›</Text> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: c.fill }}>
      {body}
    </Pressable>
  );
}

export function ToggleRow({ label, hint, value, onChange, testID }: {
  label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; testID?: string;
}) {
  const c = useColors();
  return (
    <View style={s.row}>
      <View style={{ flex: 1, paddingRight: 12, paddingVertical: 4 }}>
        <Text style={[s.rowLabel, { color: c.text, fontFamily: font }]}>{label}</Text>
        {hint ? <Text style={[s.hint, { color: c.muted, fontFamily: font }]}>{hint}</Text> : null}
      </View>
      <Switch
        testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange}
        trackColor={{ true: c.good, false: c.fill }} thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </View>
  );
}

export function StepperRow({ label, value, display, step, min, max, onChange, testID, wrap }: {
  label: string; value: number; display: string; step: number; min: number; max: number;
  onChange: (v: number) => void; testID?: string; wrap?: boolean;
}) {
  const c = useColors();
  const { t } = useStore();
  const btn = (dir: 1 | -1) => {
    const next = value + dir * step;
    const disabled = !wrap && (next < min || next > max);
    const v = wrap ? ((next - min + (max - min + 1)) % (max - min + 1)) + min : next;
    return (
      <Pressable
        testID={testID && `${testID}-${dir > 0 ? 'inc' : 'dec'}`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${t(dir > 0 ? 'increase' : 'decrease')}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(v)}
        style={({ pressed }) => [s.stepHalf, { opacity: disabled ? 0.3 : pressed ? 0.5 : 1 }]}
      >
        <Text style={{ color: c.text, fontSize: 20, lineHeight: 22 }}>{dir > 0 ? '+' : '−'}</Text>
      </Pressable>
    );
  };
  return (
    <View style={s.row}>
      <Text style={[s.rowLabel, { color: c.text, fontFamily: font }]}>{label}</Text>
      <Text testID={testID && `${testID}-value`} accessibilityLiveRegion="polite" style={[s.stepVal, { color: c.primary, fontFamily: font }]}>{display}</Text>
      <View style={[s.stepper, { backgroundColor: c.fill }]}>
        {btn(-1)}
        <View style={{ width: StyleSheet.hairlineWidth, height: 18, backgroundColor: c.sep }} />
        {btn(1)}
      </View>
    </View>
  );
}

export function Button({ label, onPress, kind = 'filled', testID, disabled, color }: {
  label: string; onPress: () => void; kind?: 'filled' | 'tinted' | 'plain'; testID?: string; disabled?: boolean; color?: string;
}) {
  const c = useColors();
  const base = color ?? c.primary;
  const bg = kind === 'filled' ? base : kind === 'tinted' ? c.tint : 'transparent';
  const fg = kind === 'filled' ? c.onPrimary : base;
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <Text style={[s.btnText, { color: fg, fontFamily: font }]}>{label}</Text>
    </Pressable>
  );
}

/** Apple Fitness tarzı ilerleme halkası. */
export function Ring({ progress, size = 140, stroke = 14, color, children, label }: {
  progress: number; size?: number; stroke?: number; color: string; children?: ReactNode; label?: string;
}) {
  const c = useColors();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View accessible accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.fill} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Stat({ label, value, testID, color }: { label: string; value: string; testID?: string; color?: string }) {
  const c = useColors();
  return (
    <View style={s.stat}>
      <Text style={[s.statLabel, { color: c.muted, fontFamily: font }]}>{label}</Text>
      <Text testID={testID} style={[s.statValue, { color: color ?? c.text, fontFamily: rounded }]}>{value}</Text>
    </View>
  );
}

const TYPE = {
  large: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.37, lineHeight: 41 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.35, lineHeight: 28 },
  headline: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 17, lineHeight: 22 },
  sub: { fontSize: 15, lineHeight: 20 },
  caption: { fontSize: 13, lineHeight: 18 },
};

const s = StyleSheet.create({
  section: { marginBottom: 28 },
  sectionHeader: { fontSize: 13, marginLeft: 16, marginBottom: 7, letterSpacing: -0.08 },
  group: { borderRadius: 12, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  footer: { fontSize: 13, lineHeight: 18, marginHorizontal: 16, marginTop: 7 },
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 16, paddingVertical: 6 },
  icon: { fontSize: 17, width: 28 },
  rowLabel: { fontSize: 17, flex: 1, letterSpacing: -0.41 },
  rowValue: { fontSize: 17, letterSpacing: -0.41 },
  hint: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, marginLeft: 12 },
  stepHalf: { width: 46, height: 32, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontSize: 17, fontWeight: '500', minWidth: 60, textAlign: 'right' },
  btn: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 10 },
  btnText: { fontSize: 17, fontWeight: '600', letterSpacing: -0.41 },
  stat: { flex: 1, minWidth: 90, paddingVertical: 6 },
  statLabel: { fontSize: 13, marginBottom: 2 },
  statValue: { fontSize: 22, fontWeight: '600' },
});
