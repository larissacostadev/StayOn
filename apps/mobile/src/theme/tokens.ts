/**
 * StayOn design tokens. Two color themes the person can pick in Configurações, each in light and dark:
 * - Aurora: purple ink, sunrise orange, violet and deep purple on lavender cloud.
 * - Brasa: cocoa ink, gold, orange and ember on warm cream (the brand's original ouro, brasa and cacau).
 * Screens read `brand` and the palettes at render time; applyColorTheme swaps their values in place.
 */
const auroraBrand = {
  /** Main accent gradient: sunrise orange into violet. Kept under the old name so every screen picks it up. */
  ouro: ['#FF8A3D', '#A877FF'] as readonly [string, string],
  /** Violet into purple, for alerts, PRs and "now" badges. */
  brasa: ['#8B4DFF', '#6A35E0'] as readonly [string, string],
  /** Deep purple for hero cards ("the moment"). */
  cacau: ['#3B1A78', '#150A2E'] as readonly [string, string],
  /** Soft peach-to-lavender for light highlight cards. */
  damasco: ['#FFE2CC', '#E4D8FF'] as readonly [string, string],
  violeta: ['#A77BFF', '#7B4DFF'] as readonly [string, string],
  /** Sunrise → violet → purple, from the login photo: onboarding selections and highlights. */
  aurora: ['#FF8A3D', '#A44DFF', '#5B2BD6'] as readonly [string, string, string],
  ouroSolid: '#FF7A2F',
  ouroDeep: '#8B4DFF',
  brasaSolid: '#FF7A2F',
  creme: '#F7F3FF',
  cacauText: '#1E1029',
  cacauLine: '#4A2F7A',
  violet: '#7B4DFF',
  /** Second accent (violet here): chart series, selected borders, small highlights. */
  accent: '#8B4DFF', accentDeep: '#6A35E0', accentSoft: '#A877FF', accentSoft2: '#A77BFF', auroraMid: '#A44DFF', deep: '#5B2BD6', sunrise: '#FF8A3D',
  /** Text and accents on the deep hero cards. */
  heroAccent: '#FFB070', heroMuted: '#DCD0F2', heroFaint: '#A698BC', cacauEnd: '#150A2E',
  inkMuted: '#74668A', inkText2: '#4A3A5C', okText: '#C2541A', dangerSoft: '#FFE4E4',
  peach: '#FFE6D2', peach2: '#FFE2CC', peach3: '#FFE9D6', cloud: '#FBF8FF',
  lavender: '#E4D8FF', lavender2: '#D9CCFF', lavender3: '#ECE6F6', lavender4: '#ECE4F7',
  darkBg: '#0F0A18', darkSurface: '#1A1226', darkSurface2: '#251A35', darkBorder: '#2F2342', darkDivider: '#231A33',
  glassLightBg: '#F7F1FF', glassDarkBg: '#0F0716', glassText: '#FFF6FB',
  blobOrange: '#FF9A5C', blobOrange2: '#FF7A3D', blobViolet: '#9C6BFF',
  mapLight: '#F1ECF9', mapLightStreet: '#E2D8F0', mapDarkPark: '#2E1A28',
};
export type Brand = typeof auroraBrand;
/** Live values: what every screen reads. */
export const brand: Brand = { ...auroraBrand };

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

const auroraLight: Palette = {
  mode: 'light',
  bg: '#F7F3FF', surface: '#FFFFFF', surface2: '#EEE8F8', surfaceSunk: '#FBF8FF', border: '#E6DEF2', borderStrong: '#DCD1EC', divider: '#EEE8F6',
  text: '#1E1029', text2: '#4A3A5C', muted: '#74668A', faint: '#A99DBD', brasaText: '#6A35E0',
  track: '#ECE4F7', trackSoft: '#F1EBF9', placeholder: '#ECE4F7',
  chipOn: '#1E1029', chipOnText: '#FFFFFF', switchOff: '#E2D9EF', switchOnTrack: '#1E1029',
  okBg: '#FFE9D6', okText: '#C2541A', dangerBg: '#FFE4E4', damasco: auroraBrand.damasco,
  segmentedTrack: '#ECE6F6', segmentedOn: '#FFFFFF', shadow: 'rgba(91,43,214,0.10)', tabBar: 'rgba(255,255,255,0.94)', scrim: 'rgba(30,16,41,0.5)',
  glow: ['#FFE2CC', '#E6DAFF', '#F7F3FF'],
};

const auroraDark: Palette = {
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
const auroraGlassLight: Palette = {
  ...auroraLight,
  bg: '#F7F1FF', surface: 'rgba(255,255,255,0.62)', surface2: 'rgba(255,255,255,0.72)', surfaceSunk: 'rgba(255,255,255,0.5)',
  border: 'rgba(255,255,255,0.9)', borderStrong: 'rgba(91,52,140,0.16)', divider: 'rgba(30,16,41,0.07)',
  text: '#1E1029', text2: '#4A3A5C', muted: '#74668A', faint: '#A396B5', trackSoft: 'rgba(30,16,41,0.10)', track: 'rgba(30,16,41,0.10)',
  chipOn: '#1E1029', chipOnText: '#FFFFFF', segmentedTrack: 'rgba(255,255,255,0.5)', tabBar: 'rgba(255,255,255,0.7)',
};
const auroraGlassDark: Palette = {
  ...auroraDark,
  bg: '#0F0716', surface: 'rgba(255,255,255,0.08)', surface2: 'rgba(255,255,255,0.13)', surfaceSunk: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.14)', borderStrong: 'rgba(255,255,255,0.24)', divider: 'rgba(255,255,255,0.08)',
  text: '#FFF6FB', text2: '#E4D6EE', muted: '#BBA9CB', faint: '#7F6E8F', trackSoft: 'rgba(255,255,255,0.14)', track: 'rgba(255,255,255,0.14)',
  chipOn: '#FFF6FB', chipOnText: '#1E1029', segmentedTrack: 'rgba(0,0,0,0.25)', tabBar: 'rgba(20,10,28,0.6)',
};

// ------------------------------------------------------------------ Brasa: derived from Aurora, warmed up
function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16); const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToHex(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
/** Violets and purples become ember and cocoa; oranges move toward gold; greys stay. */
function warm(hex: string) {
  const [h, s, l] = hexToHsl(hex);
  if (s < 0.08) return hex;
  if (h >= 200 && h <= 340) return hslToHex(8 + ((h - 200) / 140) * 14, l < 0.3 ? Math.min(s, 0.55) : l > 0.85 ? Math.min(s, 0.9) : Math.min(1, s * 0.95), l);
  if (h < 60) return hslToHex(Math.min(48, h + 12), s, l);
  return hex;
}
function warmAll<T>(v: T): T {
  if (typeof v === 'string') return (/^#[0-9A-F]{6}$/i.test(v) ? warm(v) : v.replace(/rgba\((\d+),\s*(\d+),\s*(\d+)/g, (m, r, g, b) => {
    const w = warm(`#${[r, g, b].map((x: string) => Number(x).toString(16).padStart(2, '0')).join('')}`); const n = parseInt(w.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  })) as T;
  if (Array.isArray(v)) return v.map(warmAll) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, warmAll(x)])) as T;
  return v;
}
const brasaBrand: Brand = {
  ...warmAll(auroraBrand),
  // Hand-tuned: gold into orange on the main buttons (ink text stays readable), ember for the second accent.
  ouro: ['#FFC24D', '#FF8A3D'], brasa: ['#F2552C', '#C2361A'], cacau: ['#4A2414', '#1C0D06'], damasco: ['#FFE6C2', '#FFD3B8'],
  aurora: ['#FFC24D', '#FF7A2F', '#C2361A'], violeta: ['#FF9A5C', '#E0482A'],
  ouroSolid: '#FF8A3D', ouroDeep: '#E0482A', brasaSolid: '#F2552C', accent: '#E0482A', accentDeep: '#B8361C', accentSoft: '#FF9A5C',
  heroAccent: '#FFC24D', creme: '#FFF6EC', cacauText: '#2A160C', cacauLine: '#6A3A22', cacauEnd: '#1C0D06',
};

export type ColorTheme = 'aurora' | 'brasa';
/** The themes the person can pick, with the name and line shown in Configurações. */
export const COLOR_THEMES: { key: ColorTheme; name: string; sub: string; swatch: readonly string[] }[] = [
  { key: 'aurora', name: 'Aurora', sub: 'Violeta, roxo e o laranja do nascer do sol.', swatch: auroraBrand.aurora },
  { key: 'brasa', name: 'Brasa', sub: 'Dourado, laranja e brasa sobre cacau.', swatch: brasaBrand.aurora },
];
const SETS: Record<ColorTheme, { brand: Brand; light: Palette; dark: Palette; glassLight: Palette; glassDark: Palette }> = {
  aurora: { brand: auroraBrand, light: auroraLight, dark: auroraDark, glassLight: auroraGlassLight, glassDark: auroraGlassDark },
  brasa: {
    brand: brasaBrand,
    light: { ...warmAll(auroraLight), damasco: brasaBrand.damasco, bg: '#FFF7EF', glow: ['#FFE2BD', '#FFEBD8', '#FFF7EF'] },
    dark: { ...warmAll(auroraDark), bg: '#140B06', surface: '#22140C', surface2: '#2E1C12', surfaceSunk: '#140B06', glow: ['#3F200C', '#241309', '#140B06'] },
    glassLight: { ...warmAll(auroraGlassLight), bg: '#FFF4E8' },
    glassDark: { ...warmAll(auroraGlassDark), bg: '#120905' },
  },
};

/** Live palettes: same objects for the whole session, refilled by applyColorTheme. */
export const light: Palette = { ...auroraLight };
export const dark: Palette = { ...auroraDark };
export const glassLight: Palette = { ...auroraGlassLight };
export const glassDark: Palette = { ...auroraGlassDark };
let current: ColorTheme = 'aurora';
export const currentColorTheme = () => current;
/** Swap every color in place, so modules that imported `brand` and the palettes see the new theme. */
export function applyColorTheme(name: ColorTheme) {
  const set = SETS[name] ?? SETS.aurora;
  current = SETS[name] ? name : 'aurora';
  Object.assign(brand, set.brand); Object.assign(light, set.light); Object.assign(dark, set.dark);
  Object.assign(glassLight, set.glassLight); Object.assign(glassDark, set.glassDark);
}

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

/** A brand color with transparency: alpha(brand.accent, 0.2) → "rgba(…, 0.2)". */
export function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
