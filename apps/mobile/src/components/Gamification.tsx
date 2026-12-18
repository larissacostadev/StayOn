import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Ring } from './Ring';
import { T } from './Text';

export const LEVELS: [string, number][] = [['Iniciante', 0.25], ['Intermediário', 0.5], ['Avançado', 0.75], ['Performance', 1]];
export const levelFrac = (name: string) => LEVELS.find(([n]) => n === name)?.[1] ?? 0.25;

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
        <Icon name={icon} size={size * 0.32} color="#FFC23D" strokeWidth={2.2} />
      </LinearGradient>
    </Ring>
  );
}

export function LevelBadge({ level, size = 44, dark }: { level: string; size?: number; dark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ring size={size} frac={levelFrac(level)} stroke={13} track={dark ? brand.cacauLine : undefined} />
      <View>
        <T style={{ fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.6, color: dark ? '#FFC23D' : undefined }} tone="muted">NÍVEL</T>
        <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: dark ? '#FFF3E3' : undefined }}>{level.toUpperCase()}</T>
      </View>
    </View>
  );
}
