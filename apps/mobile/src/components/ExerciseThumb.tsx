import { Image } from 'expo-image';
import { View } from 'react-native';
import { fileUrl } from '@/api/client';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { T } from './Text';

/**
 * Exercise media slot. The library ships without official videos or GIFs, so when an exercise has
 * no media we show a neutral placeholder instead of inventing one.
 */
export function ExerciseThumb({ url, size = 64, big, name }: { url?: string | null; size?: number; big?: boolean; name?: string }) {
  const t = useTheme();
  const src = fileUrl(url);
  const style = big ? { width: '100%' as const, aspectRatio: 4 / 3, borderRadius: 24 } : { width: size, height: size, borderRadius: 16 };
  if (src) return <Image source={{ uri: src }} style={[style, { backgroundColor: t.placeholder }]} contentFit="cover" accessibilityLabel={name ? `Execução de ${name}` : undefined} />;
  return (
    <View style={[style, { backgroundColor: t.placeholder, alignItems: 'center', justifyContent: 'center', gap: 6 }]} accessibilityLabel={name ? `${name}: sem vídeo cadastrado` : undefined}>
      <Icon name="dumbbell" size={big ? 36 : size * 0.36} color={t.muted} />
      {big ? <T style={{ fontSize: 14, fontFamily: fonts.semibold, color: t.muted, textAlign: 'center', paddingHorizontal: 20 }}>Vídeo da execução ainda não cadastrado</T> : null}
    </View>
  );
}
