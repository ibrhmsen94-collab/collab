import { Platform, useColorScheme } from 'react-native';

// iOS sistem renkleri (HIG) ve Apple Stocks yeşil/kırmızı.
const light = {
  bg: '#F2F2F7',
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  text: '#000000',
  muted: '#8E8E93',
  tertiary: '#C7C7CC',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(118,118,128,0.12)',
  primary: '#007AFF',
  onPrimary: '#FFFFFF',
  up: '#34C759',
  down: '#FF3B30',
  warn: '#FF9500',
  info: '#007AFF',
  critical: '#FF3B30',
  tabBar: 'rgba(249,249,249,0.94)',
  bubbleMe: '#007AFF',
  bubbleAi: '#E9E9EB',
};
const dark: typeof light = {
  bg: '#000000',
  card: '#1C1C1E',
  elevated: '#2C2C2E',
  text: '#FFFFFF',
  muted: '#98989F',
  tertiary: '#48484A',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(118,118,128,0.24)',
  primary: '#0A84FF',
  onPrimary: '#FFFFFF',
  up: '#30D158',
  down: '#FF453A',
  warn: '#FF9F0A',
  info: '#0A84FF',
  critical: '#FF453A',
  tabBar: 'rgba(22,22,23,0.92)',
  bubbleMe: '#0A84FF',
  bubbleAi: '#26252A',
};
export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** SF Pro benzeri sistem fontu: iOS'ta System, web'de -apple-system yığını. */
export const font = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", Inter, "Segoe UI", Roboto, sans-serif',
  default: undefined,
});

export const type = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.37, fontFamily: font },
  title2: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.35, fontFamily: font },
  title3: { fontSize: 20, fontWeight: '600' as const, letterSpacing: 0.38, fontFamily: font },
  headline: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.41, fontFamily: font },
  body: { fontSize: 17, fontWeight: '400' as const, letterSpacing: -0.41, fontFamily: font },
  callout: { fontSize: 16, fontWeight: '400' as const, letterSpacing: -0.32, fontFamily: font },
  subhead: { fontSize: 15, fontWeight: '400' as const, letterSpacing: -0.24, fontFamily: font },
  footnote: { fontSize: 13, fontWeight: '400' as const, letterSpacing: -0.08, fontFamily: font },
  caption: { fontSize: 12, fontWeight: '400' as const, fontFamily: font },
  mono: { fontVariant: ['tabular-nums' as const] },
};
