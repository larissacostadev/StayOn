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
  const fg = kind === 'primary' ? '#2E140A' : kind === 'dark' ? '#FFF3E3' : kind === 'brasa' ? '#FFFFFF' : kind === 'danger' ? t.brasaText : t.text;
  const grad = kind === 'primary' ? brand.ouro : kind === 'dark' ? brand.cacau : kind === 'brasa' ? brand.brasa : null;
  const bg = kind === 'ghost' ? t.surface2 : 'transparent';
  const content = (
    <View style={{ height: h, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <T style={{ fontFamily: fonts.semibold, fontSize: 16, color: fg }} numberOfLines={1}>{title}</T>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }}
      style={({ pressed }) => [{ borderRadius: 999, overflow: 'hidden', opacity: disabled ? 0.45 : pressed ? 0.85 : 1, alignSelf: full ? 'stretch' : 'auto', backgroundColor: bg,
        borderWidth: kind === 'outline' || kind === 'danger' ? 1.5 : 0, borderColor: kind === 'danger' ? '#F2C2C2' : t.borderStrong, transform: [{ scale: pressed ? 0.98 : 1 }] }, full && { flexGrow: 1 }, style]}>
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
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? t.surface,
        borderWidth: bordered ? 1 : 0, borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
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
