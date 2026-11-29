import { Platform, useColorScheme } from 'react-native';

/** Apple Human Interface renk sistemi (sistem gri tonları, indigo vurgu). */
const light = {
  bg: '#F2F2F7', card: '#FFFFFF', elevated: '#FFFFFF', text: '#000000', muted: '#6C6C70', faint: '#AEAEB2',
  sep: '#C6C6C8', fill: '#E5E5EA',
  primary: '#5856D6', onPrimary: '#FFFFFF', tint: '#EEEEFD',
  deep: '#3634A3', light: '#7D7AFF', awake: '#FF9500', good: '#34C759', warn: '#FF9500', danger: '#FF3B30',
  night: '#0B0B1A', nightText: '#E6E6F5',
};
const dark: typeof light = {
  bg: '#000000', card: '#1C1C1E', elevated: '#2C2C2E', text: '#FFFFFF', muted: '#98989F', faint: '#636366',
  sep: '#38383A', fill: '#2C2C2E',
  primary: '#7D7AFF', onPrimary: '#FFFFFF', tint: '#1E1E3F',
  deep: '#5E5CE6', light: '#A5A3FF', awake: '#FF9F0A', good: '#30D158', warn: '#FF9F0A', danger: '#FF453A',
  night: '#000000', nightText: '#8E8EA8',
};

export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

/** SF Pro: iOS'ta sistem yazı tipi; web'de -apple-system yığını. */
export const font = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  default: undefined,
});
export const rounded = Platform.select({
  web: 'ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  ios: 'System',
  default: undefined,
});
