import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Ring } from './Ring';
import { T } from './Text';

import type { LevelInfo } from '@/api/types';

/** Same rules as the API: total XP to reach level n, and the XP each onboarding answer starts with. */
export const xpForLevel = (n: number) => 50 * n * (n - 1);
const START_XP: Record<string, number> = { Iniciante: 0, 'Intermediário': 600, 'Avançado': 1500, Performance: 2800 };
export const TIERS = [{ name: 'Largada', from: 1 }, { name: 'Ritmo', from: 5 }, { name: 'Constância', from: 10 }, { name: 'Força', from: 15 }, { name: 'Elite', from: 20 }, { name: 'Lenda', from: 30 }];
export function levelFromXp(xp: number): LevelInfo {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  const tierIndex = TIERS.reduce((acc, t, i) => (n >= t.from ? i : acc), 0);
  const next = TIERS[tierIndex + 1];
  return { number: n, label: `Nível ${n}`, tier: TIERS[tierIndex].name, tierIndex, nextTier: next ? { name: next.name, level: next.from } : null, xp, levelStartXp: xpForLevel(n), nextLevelXp: xpForLevel(n + 1) };
}
export const startLevel = (answer: string) => levelFromXp(START_XP[answer] ?? 0);
/** Share of the way from this level to the next. */
export const levelFrac = (l: LevelInfo) => Math.max(0.04, Math.min(1, (l.xp - l.levelStartXp) / Math.max(1, l.nextLevelXp - l.levelStartXp)));

export function Medal({ size = 76, icon, locked, label }: { size?: number; icon: IconName; locked?: boolean; label: string }) {
  const t = useTheme();
  if (locked) {
    return (
      <View accessible accessibilityLabel={`${label} (bloqueada)`} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.surface2, borderWidth: 2, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" size={size * 0.34} color={t.faint} />
      </View>
    );
  }
  const inner = size * 0.62;
  return (
    <Ring size={size} frac={1} stroke={11} label={label}>
      <LinearGradient colors={brand.cacau} style={{ width: inner, height: inner, borderRadius: inner / 2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size * 0.32} color={brand.heroAccent} strokeWidth={2.2} />
      </LinearGradient>
    </Ring>
  );
}

/** Ring with the level number inside (fills toward the next level), plus the level and its phase. */
export function LevelBadge({ level, size = 44, dark }: { level: LevelInfo; size?: number; dark?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible accessibilityLabel={`${level.label}, fase ${level.tier}`}>
      <Ring size={size} frac={levelFrac(level)} stroke={Math.round(size / 9)} track={dark ? brand.cacauLine : undefined}>
        <T style={{ fontFamily: fonts.display, fontSize: size * 0.38, color: dark ? brand.creme : t.text }}>{level.number}</T>
      </Ring>
      <View>
        <T style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 21, color: dark ? brand.creme : undefined }}>{level.label}</T>
        <T style={{ fontFamily: fonts.semibold, fontSize: 12, color: dark ? brand.heroAccent : undefined }} tone="muted">Fase {level.tier}</T>
      </View>
    </View>
  );
}
