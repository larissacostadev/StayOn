/**
 * StayOn design tokens: purple ink, sunrise orange, violet and deep purple on lavender cloud.
 * Same token names in light and dark; ouro, brasa and cacau keep their values.
 */
export const brand = {
  /** Main accent gradient: sunrise orange into violet. Kept under the old name so every screen picks it up. */
  ouro: ['#FF8A3D', '#A877FF'] as const,
  /** Violet into purple, for alerts, PRs and "now" badges. */
  brasa: ['#8B4DFF', '#6A35E0'] as const,
  /** Deep purple for hero cards ("the moment"). */
  cacau: ['#3B1A78', '#150A2E'] as const,
  /** Soft peach-to-lavender for light highlight cards. */
  damasco: ['#FFE2CC', '#E4D8FF'] as const,
  violeta: ['#A77BFF', '#7B4DFF'] as const,
  /** Sunrise → violet → purple, from the login photo: onboarding selections and highlights. */
  aurora: ['#FF8A3D', '#A44DFF', '#5B2BD6'] as const,
  ouroSolid: '#FF7A2F',
  ouroDeep: '#8B4DFF',
  brasaSolid: '#FF7A2F',
  creme: '#F7F3FF',
  cacauText: '#1E1029',
  cacauLine: '#4A2F7A',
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
  bg: '#F7F3FF', surface: '#FFFFFF', surface2: '#EEE8F8', surfaceSunk: '#FBF8FF', border: '#E6DEF2', borderStrong: '#DCD1EC', divider: '#EEE8F6',
  text: '#1E1029', text2: '#4A3A5C', muted: '#74668A', faint: '#A99DBD', brasaText: '#6A35E0',
  track: '#ECE4F7', trackSoft: '#F1EBF9', placeholder: '#ECE4F7',
  chipOn: '#1E1029', chipOnText: '#FFFFFF', switchOff: '#E2D9EF', switchOnTrack: '#1E1029',
  okBg: '#FFE9D6', okText: '#C2541A', dangerBg: '#FFE4E4', damasco: brand.damasco,
  segmentedTrack: '#ECE6F6', segmentedOn: '#FFFFFF', shadow: 'rgba(91,43,214,0.10)', tabBar: 'rgba(255,255,255,0.94)', scrim: 'rgba(30,16,41,0.5)',
  glow: ['#FFE2CC', '#E6DAFF', '#F7F3FF'],
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#0F0A18', surface: '#1A1226', surface2: '#251A35', surfaceSunk: '#0F0A18', border: '#2F2342', borderStrong: '#3A2C52', divider: '#231A33',
  text: '#F7F3FF', text2: '#DCD2EC', muted: '#A698BC', faint: '#7E6373', brasaText: '#B08CFF',
  track: '#2F2342', trackSoft: '#231A33', placeholder: '#251A35',
  chipOn: '#F7F3FF', chipOnText: '#1E1029', switchOff: '#2F2342', switchOnTrack: '#8B4DFF',
  okBg: '#3A2416', okText: '#FFB070', dangerBg: '#4A1A22', damasco: ['#2E2147', '#1E1530'] as const,
  segmentedTrack: '#0E070B', segmentedOn: '#251A35', shadow: 'rgba(0,0,0,0.45)', tabBar: 'rgba(36,19,29,0.94)', scrim: 'rgba(0,0,0,0.6)',
  glow: ['#2A1650', '#160E26', '#0F0A18'],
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
