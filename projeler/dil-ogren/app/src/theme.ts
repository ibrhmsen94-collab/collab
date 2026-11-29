import { useColorScheme } from 'react-native';

const light = {
  bg: '#FFF9F2', card: '#FFFFFF', text: '#2B2118', muted: '#7D6E62', border: '#EFE3D6',
  primary: '#F2742B', primaryDark: '#C9561A', onPrimary: '#FFFFFF', primarySoft: '#FFE7D6',
  good: '#2E9E5B', goodSoft: '#DDF5E6', bad: '#D2403A', badSoft: '#FCE2E0',
  gold: '#F5B301', heart: '#E8455A', blue: '#2F7FE0', locked: '#D9CFC5',
};
const dark: typeof light = {
  bg: '#16120F', card: '#221C17', text: '#F5ECE3', muted: '#B9A999', border: '#3A2F27',
  primary: '#FF8A45', primaryDark: '#E06A28', onPrimary: '#2A1205', primarySoft: '#3D2416',
  good: '#5FD08C', goodSoft: '#173524', bad: '#FF7A72', badSoft: '#3D1A18',
  gold: '#FFC93D', heart: '#FF6B7E', blue: '#6AA8FF', locked: '#4A3F36',
};
export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);
