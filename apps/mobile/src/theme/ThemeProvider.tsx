import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useMe } from '@/api/hooks';
import { dark, light, type Palette } from './tokens';

const ThemeCtx = createContext<Palette>(light);

/** Appearance follows the user's setting (claro / escuro / automático = phone). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { data } = useMe();
  const pref = data?.profile.theme ?? 'auto';
  const palette = useMemo(() => {
    const mode = pref === 'auto' ? (system === 'dark' ? 'dark' : 'light') : pref;
    return mode === 'dark' ? dark : light;
  }, [pref, system]);
  return <ThemeCtx.Provider value={palette}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

/** Paints a part of the app with another palette (onboarding uses the glass palettes). */
export function ThemeScope({ palette, children }: { palette: Palette; children: ReactNode }) {
  return <ThemeCtx.Provider value={palette}>{children}</ThemeCtx.Provider>;
}
