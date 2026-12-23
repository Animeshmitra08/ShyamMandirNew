import { Platform, type ViewStyle } from 'react-native';

/** Core palette, sampled from the original app's saffron & sandalwood look. */
export const colors = {
  bg: '#FAF6F1',
  card: '#FFFFFF',
  ink: '#2B1B10',
  inkSoft: '#5C4A3D',
  muted: '#9C8C7F',
  faint: '#CDBFB2',
  line: '#F1E7DC',
  saffron: '#F28C28',
  saffronSoft: '#FCE3C8',
  ember: '#D9531E',
  brown: '#8A4B08',
  brownInk: '#A2601A',
  cream: '#FFF7EE',
  creamDeep: '#FDEBD5',
  gold: '#F5B942',
  green: '#2E9440',
  red: '#E0323C',
  white: '#FFFFFF',
} as const;

export const gradients = {
  header: ['#F7A24E', '#EC7A2B', '#CF4E1C'],
  saffron: ['#F59A3A', '#DF5E1D'],
  green: ['#2C8E3F', '#5DBE4F'],
  splash: ['#F49A3C', '#E86B22', '#C4421A'],
  heroFade: ['rgba(20,8,2,0.05)', 'rgba(20,8,2,0.35)', 'rgba(20,8,2,0.9)'],
  placeholder: ['#FDE6CC', '#F4B074'],
} as const;

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

export function shadow(level: 1 | 2 | 3 = 1, color = '#7A3A0A'): ViewStyle {
  const spec = { 1: [2, 8, 0.07, 2], 2: [6, 16, 0.1, 5], 3: [10, 24, 0.18, 10] } as const;
  const [y, r, o, e] = spec[level];
  if (Platform.OS === 'ios') {
    return { shadowColor: color, shadowOffset: { width: 0, height: y }, shadowRadius: r, shadowOpacity: o };
  }
  return { elevation: e, shadowColor: color };
}

export const tints = {
  rose: { bg: '#FDE7EE', fg: '#D6336C' },
  violet: { bg: '#EEE8FD', fg: '#6F47E0' },
  red: { bg: '#FDE8E4', fg: '#C92A2A' },
  teal: { bg: '#E1F5EF', fg: '#0C8A6B' },
  purple: { bg: '#F3E6FB', fg: '#9C36B5' },
  brown: { bg: '#F3E9DF', fg: '#8A4B08' },
  orange: { bg: '#FFEBDD', fg: '#E8590C' },
  green: { bg: '#E6F6E8', fg: '#2B8A3E' },
  blue: { bg: '#E5F1FD', fg: '#1C7ED6' },
  gold: { bg: '#FFF4D2', fg: '#D99A00' },
} as const;
export type TintName = keyof typeof tints;
