import { Alert, Pressable, View } from 'react-native';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { T } from './Text';

export function OrDivider({ label = 'ou' }: { label?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: t.borderStrong }} />
      <T style={{ fontSize: 13 }} tone="muted">{label}</T>
      <View style={{ flex: 1, height: 1, backgroundColor: t.borderStrong }} />
    </View>
  );
}

/** Apple / Google buttons. Not available yet: Apple needs a paid developer account and Google a native build of the app. */
export function SocialButtons() {
  const t = useTheme();
  const tap = (who: string) => Alert.alert(`Continuar com ${who}`, 'Ainda não está disponível nesta versão do app. Use o cadastro por e-mail.');
  return (
    <View style={{ gap: 10 }}>
      {['Apple', 'Google'].map((w) => (
        <Pressable key={w} accessibilityRole="button" onPress={() => tap(w)} style={{ height: 52, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>Continuar com {w}</T>
        </Pressable>
      ))}
    </View>
  );
}
