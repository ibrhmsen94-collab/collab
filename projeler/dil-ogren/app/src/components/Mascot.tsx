import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useColors } from '../theme';

export type Mood = 'happy' | 'cheer' | 'sad' | 'think' | 'sleep';

/** Fino: LingoFox'un özgün tilki maskotu. */
export function Fox({ mood = 'happy', size = 120 }: { mood?: Mood; size?: number }) {
  const bounce = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (mood !== 'cheer') return;
    const a = Animated.sequence([
      Animated.timing(bounce, { toValue: -10, duration: 160, useNativeDriver: true }),
      Animated.spring(bounce, { toValue: 0, friction: 3, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [mood, bounce]);

  const eyes = mood === 'cheer' || mood === 'sleep'
    ? <G stroke="#2B2118" strokeWidth={5} strokeLinecap="round" fill="none">
        <Path d={mood === 'sleep' ? 'M70 112 q10 6 20 0' : 'M70 114 q10 -10 20 0'} />
        <Path d={mood === 'sleep' ? 'M110 112 q10 6 20 0' : 'M110 114 q10 -10 20 0'} />
      </G>
    : <G>
        <Ellipse cx={80} cy={112} rx={8} ry={mood === 'sad' ? 7 : 10} fill="#2B2118" />
        <Ellipse cx={120} cy={112} rx={8} ry={mood === 'sad' ? 7 : 10} fill="#2B2118" />
        <Circle cx={83} cy={108} r={3} fill="#fff" />
        <Circle cx={123} cy={108} r={3} fill="#fff" />
        {mood === 'sad' && <Path d="M68 98 l20 6 M132 98 l-20 6" stroke="#2B2118" strokeWidth={4} strokeLinecap="round" />}
      </G>;
  const mouth = {
    happy: 'M88 142 q12 12 24 0', cheer: 'M84 138 q16 26 32 0 z', sad: 'M88 150 q12 -10 24 0', think: 'M92 146 h16', sleep: 'M94 146 q6 4 12 0',
  }[mood];

  return (
    <Animated.View style={{ transform: [{ translateY: bounce }] }} accessible accessibilityLabel="Fino">
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {/* kuyruk */}
        <Path d="M150 170 q40 -10 38 -50 q-14 22 -40 26 z" fill="#F2742B" />
        <Path d="M180 128 q6 -4 8 -8 q-2 20 -16 30 z" fill="#FFF4E8" />
        {/* kulaklar */}
        <Path d="M40 80 L52 18 L92 62 Z" fill="#F2742B" />
        <Path d="M160 80 L148 18 L108 62 Z" fill="#F2742B" />
        <Path d="M52 70 L57 34 L80 60 Z" fill="#2B2118" opacity={0.85} />
        <Path d="M148 70 L143 34 L120 60 Z" fill="#2B2118" opacity={0.85} />
        {/* kafa */}
        <Path d="M30 96 Q34 52 100 50 Q166 52 170 96 Q168 150 100 176 Q32 150 30 96 Z" fill="#F2742B" />
        {/* yanaklar / ağız bölgesi */}
        <Path d="M44 112 Q70 128 100 120 Q130 128 156 112 Q150 156 100 174 Q50 156 44 112 Z" fill="#FFF4E8" />
        {/* alın şeridi */}
        <Path d="M92 52 Q100 80 108 52 Z" fill="#FFF4E8" opacity={0.7} />
        {eyes}
        <Ellipse cx={100} cy={130} rx={9} ry={6} fill="#2B2118" />
        <Path d={mouth} stroke="#2B2118" strokeWidth={4} fill={mood === 'cheer' ? '#E8455A' : 'none'} strokeLinecap="round" />
        <Circle cx={62} cy={136} r={7} fill="#FF9F8A" opacity={0.6} />
        <Circle cx={138} cy={136} r={7} fill="#FF9F8A" opacity={0.6} />
        {mood === 'think' && <Path d="M150 40 q8 -14 20 -4 q-4 8 -12 10 M162 56 v2" stroke="#2F7FE0" strokeWidth={4} fill="none" strokeLinecap="round" />}
      </Svg>
    </Animated.View>
  );
}

/** Konuşma balonlu maskot */
export function MascotSays({ text, mood = 'happy', size = 90 }: { text: string; mood?: Mood; size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 }}>
      <Fox mood={mood} size={size} />
      <View style={{ flex: 1, backgroundColor: c.card, borderColor: c.border, borderWidth: 2, borderRadius: 16, padding: 12 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }} accessibilityLiveRegion="polite">{text}</Text>
      </View>
    </View>
  );
}
