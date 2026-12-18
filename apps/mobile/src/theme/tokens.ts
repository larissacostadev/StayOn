/**
 * StayOn design tokens — v2 "Pulso": ink, sunrise, pulse pink, plum and violet on cloud.
 * Same token names in light and dark; ouro, brasa and cacau keep their values.
 */
export const brand = {
  /** Main accent gradient: sunrise into pulse pink. Kept under the old name so every screen picks it up. */
  ouro: ['#FF8A3D', '#F0568A'] as const,
  /** Pink into plum, for alerts, PRs and "now" badges. */
  brasa: ['#F0568A', '#A2439A'] as const,
  /** Deep plum-ink for hero cards ("the moment"). */
  cacau: ['#5A2152', '#231019'] as const,
  /** Soft peach-to-blush for light highlight cards. */
  damasco: ['#FFDCC8', '#F8C9E0'] as const,
  violeta: ['#A77BFF', '#7B4DFF'] as const,
  /** Sunrise → pink → violet, from the login photo: onboarding selections and highlights. */
  aurora: ['#FF8A3D', '#F0568A', '#8B4DFF'] as const,
  ouroSolid: '#FF7A59',
  ouroDeep: '#F0568A',
  brasaSolid: '#E0457E',
  creme: '#FFF4F0',
  cacauText: '#2A1720',
  cacauLine: '#5E2A56',
  violet: '#7B4DFF',
};

export type Palette = {
  mode: 'light' | 'dark';
  bg: string; surface: string; surface2: string; surfaceSunk: string; border: string; borderStrong: string; divider: string;
  text: string; text2: string; muted: string; faint: string; brasaText: string;
  track: string; trackSoft: string; placeholder: string;
  chipOn: string; chipOnText: string; switchOff: string; switchOnTrack: string;
  okBg: string; okText: string; dangerBg: string; damasco: readonly [string, string];
  segmentedTrack: string; segmentedOn: string; shadow: string; tabBar: string; scrim: string;
  /** Soft glow painted behind the top of every screen. */
  glow: readonly [string, string, string];
};

export const light: Palette = {
  mode: 'light',
  bg: '#FFF4F0', surface: '#FFFFFF', surface2: '#FBEAE8', surfaceSunk: '#FFF7F4', border: '#F3E2E0', borderStrong: '#E9D2D2', divider: '#F5E7E5',
  text: '#2A1720', text2: '#5B4250', muted: '#8A7280', faint: '#BCA9B3', brasaText: '#D2386F',
  track: '#F3E1E3', trackSoft: '#F7E9EA', placeholder: '#F3E1E3',
  chipOn: '#2A1720', chipOnText: '#FFFFFF', switchOff: '#EBDADC', switchOnTrack: '#2A1720',
  okBg: '#FFE6D9', okText: '#B4462A', dangerBg: '#FFE3EA', damasco: brand.damasco,
  segmentedTrack: '#F5E4E4', segmentedOn: '#FFFFFF', shadow: 'rgba(122,60,143,0.10)', tabBar: 'rgba(255,255,255,0.94)', scrim: 'rgba(42,23,32,0.5)',
  glow: ['#FFDCC9', '#F9D7E8', '#FFF4F0'],
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#160B12', surface: '#24131D', surface2: '#311A29', surfaceSunk: '#160B12', border: '#3A2132', borderStrong: '#4A2A40', divider: '#2E1826',
  text: '#FFF4F0', text2: '#E5CFDA', muted: '#B497A7', faint: '#7E6373', brasaText: '#FF7FA8',
  track: '#3A2132', trackSoft: '#2E1826', placeholder: '#311A29',
  chipOn: '#FFF4F0', chipOnText: '#2A1720', switchOff: '#3A2132', switchOnTrack: '#F0568A',
  okBg: '#45202E', okText: '#FFB08A', dangerBg: '#4A1A2A', damasco: ['#4A2338', '#341829'] as const,
  segmentedTrack: '#0E070B', segmentedOn: '#311A29', shadow: 'rgba(0,0,0,0.45)', tabBar: 'rgba(36,19,29,0.94)', scrim: 'rgba(0,0,0,0.6)',
  glow: ['#4A1B3E', '#2A1020', '#160B12'],
};

/** Onboarding: glass surfaces over the aurora background (same token names, translucent fills). */
export const glassLight: Palette = {
  ...light,
  bg: '#F7F1FF', surface: 'rgba(255,255,255,0.62)', surface2: 'rgba(255,255,255,0.72)', surfaceSunk: 'rgba(255,255,255,0.5)',
  border: 'rgba(255,255,255,0.9)', borderStrong: 'rgba(91,52,140,0.16)', divider: 'rgba(30,16,41,0.07)',
  text: '#1E1029', text2: '#4A3A5C', muted: '#74668A', faint: '#A396B5', trackSoft: 'rgba(30,16,41,0.10)', track: 'rgba(30,16,41,0.10)',
  chipOn: '#1E1029', chipOnText: '#FFFFFF', segmentedTrack: 'rgba(255,255,255,0.5)', tabBar: 'rgba(255,255,255,0.7)',
};
export const glassDark: Palette = {
  ...dark,
  bg: '#0F0716', surface: 'rgba(255,255,255,0.08)', surface2: 'rgba(255,255,255,0.13)', surfaceSunk: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.14)', borderStrong: 'rgba(255,255,255,0.24)', divider: 'rgba(255,255,255,0.08)',
  text: '#FFF6FB', text2: '#E4D6EE', muted: '#BBA9CB', faint: '#7F6E8F', trackSoft: 'rgba(255,255,255,0.14)', track: 'rgba(255,255,255,0.14)',
  chipOn: '#FFF6FB', chipOnText: '#1E1029', segmentedTrack: 'rgba(0,0,0,0.25)', tabBar: 'rgba(20,10,28,0.6)',
};

export const fonts = {
  /** Headings: Outfit, sentence case. */
  display: 'Outfit_600SemiBold',
  displayBold: 'Outfit_600SemiBold',
  /** Dot-matrix digits for big numbers (picked automatically by <T> for numeric display text). */
  digits: 'Doto_900Black',
  body: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_500Medium',
  bold: 'Outfit_600SemiBold',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { icon: 14, field: 18, tile: 22, card: 28, hero: 32, pill: 999 };
