import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '../theme';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function H({ children, size = 22 }: { children: ReactNode; size?: number }) {
  const c = useColors();
  return <Text accessibilityRole="header" style={{ color: c.text, fontSize: size, fontWeight: '800', marginBottom: 8 }}>{children}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const c = useColors();
  return <Text style={[{ color: muted ? c.muted : c.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Text>;
}

export function Button({ label, onPress, kind = 'primary', disabled, testID, small }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'good' | 'bad'; disabled?: boolean; testID?: string; small?: boolean;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'good' ? c.good : kind === 'bad' ? c.bad : 'transparent';
  const edge = kind === 'primary' ? c.primaryDark : kind === 'ghost' ? c.border : bg;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn, small && s.btnSmall,
        { backgroundColor: bg, borderColor: edge, opacity: disabled ? 0.45 : 1, transform: [{ translateY: pressed ? 2 : 0 }] },
      ]}
    >
      <Text style={{ color: kind === 'ghost' ? c.text : c.onPrimary, fontWeight: '800', fontSize: small ? 14 : 17, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Option({ label, state, onPress, testID, sub }: {
  label: string; sub?: string; state: 'idle' | 'selected' | 'good' | 'bad' | 'dim'; onPress: () => void; testID?: string;
}) {
  const c = useColors();
  const map = {
    idle: [c.card, c.border], selected: [c.primarySoft, c.primary], good: [c.goodSoft, c.good], bad: [c.badSoft, c.bad], dim: [c.card, c.border],
  } as const;
  const [bg, border] = map[state];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: state === 'selected' }} onPress={onPress}
      style={[s.opt, { backgroundColor: bg, borderColor: border, opacity: state === 'dim' ? 0.4 : 1 }]}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600', textAlign: 'center' }}>{label}</Text>
      {sub ? <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center' }}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID?: string }) {
  const c = useColors();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[s.chip, { backgroundColor: selected ? c.primary : c.card, borderColor: selected ? c.primary : c.border }]}>
      <Text style={{ color: selected ? c.onPrimary : c.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>
);

export function Bar({ value, color }: { value: number; color?: string }) {
  const c = useColors();
  return (
    <View style={{ height: 14, borderRadius: 7, backgroundColor: c.border, overflow: 'hidden', flex: 1 }}
      accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: color ?? c.good, borderRadius: 7 }} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: 18, padding: 16, marginBottom: 12 },
  btn: { borderWidth: 2, borderBottomWidth: 5, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, marginVertical: 6 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 3 },
  opt: { borderWidth: 2, borderBottomWidth: 4, borderRadius: 14, padding: 14, marginVertical: 5 },
  chip: { borderWidth: 2, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
});
