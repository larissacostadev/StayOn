import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

const TABS: Record<string, { icon: IconName; label: string }> = {
  inicio: { icon: 'home', label: 'Início' },
  plano: { icon: 'plan', label: 'Plano' },
  progresso: { icon: 'chart', label: 'Progresso' },
  perfil: { icon: 'user', label: 'Perfil' },
};

/** 5 items; the central "+" starts a workout from any screen. Active item in cacau with a brasa dot. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name]);
  const left = routes.slice(0, 2), right = routes.slice(2);
  const item = (r: (typeof routes)[number]) => {
    const meta = TABS[r.name];
    const focused = state.routes[state.index]?.key === r.key;
    const c = focused ? t.text : t.muted;
    return (
      <Pressable key={r.key} accessibilityRole="tab" accessibilityLabel={meta.label} accessibilityState={{ selected: focused }}
        onPress={() => { const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!focused && !e.defaultPrevented) navigateToTab(r.key); }}
        style={{ width: 64, alignItems: 'center', gap: 3 }}>
        <Icon name={meta.icon} size={24} color={c} strokeWidth={focused ? 2.2 : 1.8} />
        <T style={{ fontSize: 11, fontFamily: focused ? fonts.bold : fonts.medium, color: c }}>{meta.label}</T>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: focused ? brand.brasaSolid : 'transparent' }} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 10, paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 12) + 4,
      backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.border }}>
      {left.map(item)}
      <Pressable accessibilityRole="button" accessibilityLabel="Iniciar treino" onPress={() => router.push('/iniciar-treino')}
        style={{ marginTop: -26, width: 70, height: 70, borderRadius: 35, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <LinearGradient colors={brand.ouro} style={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center',
          shadowColor: '#FFA21A', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
          <Icon name="plus" size={28} color="#2E140A" strokeWidth={2.6} />
        </LinearGradient>
      </Pressable>
      {right.map(item)}
    </View>
  );
}
