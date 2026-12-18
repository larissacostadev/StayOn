import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useMe } from '@/api/hooks';
import { useLook } from './appearance';
import { applyColorTheme, currentColorTheme, dark, light, type Palette } from './tokens';

const ThemeCtx = createContext<Palette>(light);

/** Appearance follows the user's settings: color theme (Aurora / Brasa) and mode (claro / escuro / automático = phone). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { data } = useMe();
  const local = useLook();
  // The choice made on this device wins; the account's setting fills in until there is one.
  const pref = local.theme ?? data?.profile.theme ?? 'auto';
  const color = local.colorTheme ?? data?.profile.colorTheme ?? 'aurora';
  // Swap the shared color objects before anything below renders with them.
  if (currentColorTheme() !== color) applyColorTheme(color);
  const palette = useMemo(() => {
    const mode = pref === 'auto' ? (system === 'dark' ? 'dark' : 'light') : pref;
    // A fresh object per theme, so every screen reading the theme renders again with the new colors.
    return { ...(mode === 'dark' ? dark : light), themeKey: color } as Palette;
  }, [pref, system, color]);
  return <ThemeCtx.Provider value={palette}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

/** Paints a part of the app with another palette (onboarding uses the glass palettes). */
export function ThemeScope({ palette, children }: { palette: Palette; children: ReactNode }) {
  return <ThemeCtx.Provider value={palette}>{children}</ThemeCtx.Provider>;
}
