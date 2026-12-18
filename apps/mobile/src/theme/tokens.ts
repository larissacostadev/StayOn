/**
 * StayOn design tokens — mirror of the "Design system v1" board (Âmbar Solar).
 * Same token names in light and dark; ouro, brasa and cacau keep their values.
 */
export const brand = {
  ouro: ['#FFC23D', '#FFA21A'] as const,
  brasa: ['#FF5E52', '#E2364C'] as const,
  cacau: ['#3D1C0E', '#200D06'] as const,
  damasco: ['#FFE2A8', '#FFC98A'] as const,
  ouroSolid: '#FFB21F',
  ouroDeep: '#FFA21A',
  brasaSolid: '#E2364C',
  creme: '#FFF3E3',
  cacauText: '#2E140A',
  cacauLine: '#4E2614',
};

export type Palette = {
  mode: 'light' | 'dark';
  bg: string; surface: string; surface2: string; surfaceSunk: string; border: string; borderStrong: string; divider: string;
  text: string; text2: string; muted: string; faint: string; brasaText: string;
  track: string; trackSoft: string; placeholder: string;
  chipOn: string; chipOnText: string; switchOff: string; switchOnTrack: string;
  okBg: string; okText: string; dangerBg: string; damasco: readonly [string, string];
  segmentedTrack: string; segmentedOn: string; shadow: string; tabBar: string; scrim: string;
};

export const light: Palette = {
  mode: 'light',
  bg: '#FFF8EF', surface: '#FFFFFF', surface2: '#FFF0DE', surfaceSunk: '#FFF8EF', border: '#EFDCCB', borderStrong: '#E3CDB8', divider: '#F3E4D4',
  text: '#2E140A', text2: '#5E4032', muted: '#7A5646', faint: '#B79A86', brasaText: '#C02A3F',
  track: '#F3E2D0', trackSoft: '#F0DCC8', placeholder: '#F3E2D0',
  chipOn: '#3D1C0E', chipOnText: '#FFF3E3', switchOff: '#EAD6C2', switchOnTrack: '#3D1C0E',
  okBg: '#FFEFC7', okText: '#8A5A00', dangerBg: '#FFE4E4', damasco: brand.damasco,
  segmentedTrack: '#F6E6D4', segmentedOn: '#FFFFFF', shadow: 'rgba(46,20,10,0.08)', tabBar: '#FFFFFF', scrim: 'rgba(32,13,6,0.55)',
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#160803', surface: '#2A140B', surface2: '#3A1D10', surfaceSunk: '#160803', border: '#4A2516', borderStrong: '#5A2E1B', divider: '#3A1D10',
  text: '#FFF3E3', text2: '#E6C9B2', muted: '#C29C85', faint: '#8C6A57', brasaText: '#FF8A80',
  track: '#4E2614', trackSoft: '#3A1D10', placeholder: '#3F2013',
  chipOn: '#5A2E1B', chipOnText: '#FFF3E3', switchOff: '#4A2516', switchOnTrack: '#5A2E1B',
  okBg: '#4A3410', okText: '#FFC23D', dangerBg: '#4A1A1E', damasco: ['#4A2A12', '#3A1E0E'] as const,
  segmentedTrack: '#0E0502', segmentedOn: '#2A140B', shadow: 'rgba(0,0,0,0.45)', tabBar: '#2A140B', scrim: 'rgba(0,0,0,0.6)',
};

export const fonts = {
  display: 'SairaCondensed_900Black',
  displayBold: 'SairaCondensed_800ExtraBold',
  body: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { icon: 12, field: 16, tile: 20, card: 24, hero: 28, pill: 999 };
