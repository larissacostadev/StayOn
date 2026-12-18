import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { fileUrl } from '@/api/client';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { T } from './Text';

/**
 * Exercise media slot. Library exercises ship with two photos (start and end position, Free Exercise DB,
 * public domain) that alternate like a short animation. Exercises without media show a neutral placeholder
 * instead of an invented image.
 */
export function ExerciseThumb({ url, frames, size = 64, big, name, radius }: { url?: string | null; frames?: string[]; size?: number; big?: boolean; name?: string; radius?: number }) {
  const t = useTheme();
  const list = (frames?.length ? frames : url ? [url] : []).map((f) => fileUrl(f)!).filter(Boolean);
  const [fade] = useState(() => new Animated.Value(0));
  const animate = list.length > 1;
  useEffect(() => {
    if (!animate) return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      const step = (to: number) => Animated.timing(fade, { toValue: to, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
      loop = Animated.loop(Animated.sequence([Animated.delay(800), step(1), Animated.delay(800), step(0)]));
      loop.start();
    });
    return () => { cancelled = true; loop?.stop(); };
  }, [animate, fade]);
  const style = big ? { width: '100%' as const, aspectRatio: 3 / 2, borderRadius: radius ?? 24 } : { width: size, height: size, borderRadius: radius ?? 16 };
  if (list.length) {
    return (
      <View style={[style, { overflow: 'hidden', backgroundColor: t.placeholder }]} accessible accessibilityRole="image" accessibilityLabel={name ? `Execução de ${name}` : 'Execução do exercício'}>
        <Image source={{ uri: list[0] }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
        {animate ? (
          <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: fade }}>
            <Image source={{ uri: list[1] }} style={{ flex: 1 }} contentFit="cover" />
          </Animated.View>
        ) : null}
        {big ? (
          <View style={{ position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(46,20,10,0.72)' }}>
            <T style={{ fontSize: 11, fontFamily: fonts.semibold, color: brand.creme }}>Foto: Free Exercise DB · domínio público</T>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={[style, { backgroundColor: t.placeholder, alignItems: 'center', justifyContent: 'center', gap: 6 }]} accessibilityLabel={name ? `${name}: sem imagem cadastrada` : undefined}>
      <Icon name="dumbbell" size={big ? 36 : size * 0.36} color={t.muted} />
      {big ? <T style={{ fontSize: 14, fontFamily: fonts.semibold, color: t.muted, textAlign: 'center', paddingHorizontal: 20 }}>Imagem da execução ainda não cadastrada</T> : null}
    </View>
  );
}
