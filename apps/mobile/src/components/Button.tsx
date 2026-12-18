import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

type Kind = 'primary' | 'dark' | 'outline' | 'ghost' | 'brasa' | 'danger';

export function Button({ title, onPress, kind = 'primary', icon, size = 'l', full, loading, disabled, style, accessibilityLabel }: {
  title: string; onPress?: () => void; kind?: Kind; icon?: IconName; size?: 'l' | 'm'; full?: boolean; loading?: boolean; disabled?: boolean; style?: ViewStyle; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const h = size === 'l' ? 52 : 44;
  // primary: sunrise → light violet pill with ink text (white fails contrast on the orange end); dark: ink pill (cloud on dark mode); ghost: soft glass.
  const fg = kind === 'primary' ? brand.cacauText : kind === 'brasa' ? '#FFFFFF' : kind === 'dark' ? t.bg : kind === 'danger' ? t.brasaText : t.text;
  const grad = kind === 'primary' ? brand.ouro : kind === 'brasa' ? brand.brasa : null;
  const bg = kind === 'ghost' ? (t.mode === 'light' ? 'rgba(255,255,255,0.75)' : t.surface2) : kind === 'dark' ? t.text : 'transparent';
  const content = (
    <View style={{ height: h, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <T style={{ fontFamily: fonts.medium, fontSize: 16, color: fg }} numberOfLines={1}>{title}</T>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={({ pressed }) => [{ borderRadius: 999, overflow: 'hidden', opacity: disabled ? 0.45 : pressed ? 0.85 : 1, alignSelf: full ? 'stretch' : 'auto', backgroundColor: bg,
        borderWidth: kind === 'outline' || kind === 'danger' || kind === 'ghost' ? 1 : 0, borderColor: kind === 'danger' ? brand.lavender2 : kind === 'ghost' ? (t.mode === 'light' ? '#FFFFFF' : t.border) : t.borderStrong,
        shadowColor: kind === 'primary' ? brand.accent : brand.deep, shadowOpacity: kind === 'primary' ? 0.3 : kind === 'ghost' && t.mode === 'light' ? 0.06 : 0, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
        transform: [{ scale: pressed ? 0.98 : 1 }] }, full && { flexGrow: 1 }, style]}>
      {grad ? <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }}>{content}</LinearGradient> : content}
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, size = 44, bg, color, bordered = true, badge }: {
  name: IconName; label: string; onPress?: () => void; size?: number; bg?: string; color?: string; bordered?: boolean; badge?: number | 'dot';
}) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? (t.mode === 'light' ? 'rgba(255,255,255,0.8)' : t.surface),
        borderWidth: bordered ? 1 : 0, borderColor: t.mode === 'light' ? '#FFFFFF' : t.border, opacity: pressed ? 0.7 : 1,
        shadowColor: brand.deep, shadowOpacity: t.mode === 'light' && !bg ? 0.08 : 0, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } })}>
      <Icon name={name} size={22} color={color ?? t.text} />
      {badge === 'dot' && <View style={{ position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: brand.brasaSolid, borderWidth: 2, borderColor: t.surface }} />}
      {typeof badge === 'number' && badge > 0 && (
        <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: brand.brasaSolid, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 11, color: '#FFF', lineHeight: 13 }}>{badge > 9 ? '9+' : badge}</T>
        </View>
      )}
    </Pressable>
  );
}
