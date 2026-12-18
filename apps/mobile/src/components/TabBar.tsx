import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';

const TABS: Record<string, { icon: IconName; label: string }> = {
  inicio: { icon: 'home', label: 'Início' },
  plano: { icon: 'plan', label: 'Plano' },
  progresso: { icon: 'chart', label: 'Progresso' },
  perfil: { icon: 'user', label: 'Perfil' },
};

/**
 * Floating glass pill: 4 tabs plus the central "+" (start a workout). The active tab is a filled ink circle,
 * the others are bare icons; labels stay for screen readers.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name]);
  const left = routes.slice(0, 2), right = routes.slice(2);
  const item = (r: (typeof routes)[number]) => {
    const meta = TABS[r.name];
    const focused = state.routes[state.index]?.key === r.key;
    return (
      <Pressable key={r.key} accessibilityRole="tab" accessibilityLabel={meta.label} accessibilityState={{ selected: focused }}
        onPress={() => { const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!focused && !e.defaultPrevented) navigateToTab(r.key); }}
        style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? t.text : 'transparent' }}>
        <Icon name={meta.icon} size={22} color={focused ? t.bg : t.text} strokeWidth={focused ? 2.2 : 1.8} />
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: Math.max(insets.bottom, 12) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, borderRadius: 999, backgroundColor: t.tabBar,
        borderWidth: 1, borderColor: t.mode === 'light' ? '#FFFFFF' : t.border,
        shadowColor: brand.deep, shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
        {left.map(item)}
        <Pressable accessibilityRole="button" accessibilityLabel="Iniciar treino" onPress={() => router.push('/iniciar-treino')}>
          <LinearGradient colors={brand.ouro} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={26} color={brand.cacauText} strokeWidth={2.6} />
          </LinearGradient>
        </Pressable>
        {right.map(item)}
      </View>
    </View>
  );
}
