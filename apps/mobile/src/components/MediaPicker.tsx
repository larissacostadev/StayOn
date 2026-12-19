import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { fromCamera, fromLibrary, type PickedMedia } from '@/lib/media';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { Label, Row } from './Layout';
import { T } from './Text';

export type MediaItem = { key: string; uri: string; type: 'image' | 'video'; existingId?: number; picked?: PickedMedia };
const MAX = 5;
let n = 0;

/** "Fotos e vídeos" block: the photos big, full width; with more than one, a carousel to swipe with dots. */
export function MediaPicker({ items, onChange }: { items: MediaItem[]; onChange: (items: MediaItem[]) => void }) {
  const t = useTheme();
  const add = (list: PickedMedia[]) => onChange([...items, ...list.map((p) => ({ key: `m${++n}`, uri: p.uri, type: p.type, picked: p }))].slice(0, MAX));
  const ask = (kind: 'images' | 'videos') => {
    if (items.length >= MAX) return Alert.alert('Limite de mídias', `Cada publicação aceita até ${MAX} fotos ou vídeos.`);
    Alert.alert(kind === 'images' ? 'Adicionar foto' : 'Adicionar vídeo', undefined, [
      { text: kind === 'images' ? 'Tirar foto' : 'Gravar vídeo', onPress: async () => { const m = await fromCamera(kind); if (m) add([m]); } },
      { text: 'Escolher da galeria', onPress: async () => add(await fromLibrary([kind], { limit: MAX - items.length })) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };
  const remove = (key: string) => onChange(items.filter((i) => i.key !== key));
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const h = Math.round(w * 1.1);
  const at = Math.min(page, Math.max(0, items.length - 1));
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { if (w) setPage(Math.round(e.nativeEvent.contentOffset.x / w)); };
  const go = (i: number) => { scroller.current?.scrollTo({ x: i * w, animated: true }); setPage(i); };
  const btn = (kind: 'images' | 'videos') => (
    <Pressable accessibilityRole="button" onPress={() => ask(kind)} style={{ flex: 1, height: 52, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.borderStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <Icon name={kind === 'images' ? 'camera' : 'video'} size={20} color={t.text} />
      <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>{items.length ? (kind === 'images' ? 'Mais fotos' : 'Vídeo') : kind === 'images' ? 'Foto' : 'Vídeo'}</T>
    </Pressable>
  );
  const slide = (m: MediaItem, i: number) => (
    <View key={m.key} style={{ width: w, height: h }}>
      {m.type === 'video' ? (
        <View style={{ flex: 1, borderRadius: 22, backgroundColor: brand.darkSurface2, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="video" size={44} color={brand.heroAccent} />
          <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: brand.creme }}>Vídeo</T>
        </View>
      ) : <Image source={{ uri: m.uri }} style={{ width: w, height: h, borderRadius: 22 }} contentFit="cover" accessibilityLabel={`Foto ${i + 1} de ${items.length}`} />}
      <Pressable accessibilityRole="button" accessibilityLabel={`Remover mídia ${i + 1}`} hitSlop={8} onPress={() => { remove(m.key); if (i > 0 && i >= items.length - 1) setPage(i - 1); }}
        style={{ position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(32,13,6,0.7)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="x" size={17} color={brand.creme} strokeWidth={2.6} />
      </Pressable>
      {items.length > 1 ? (
        <View style={{ position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(32,13,6,0.7)' }}>
          <T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.creme }}>{i + 1}/{items.length}</T>
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={{ gap: 10 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      <Label>FOTOS E VÍDEOS</Label>
      {!w ? null : items.length ? (
        <View style={{ gap: 10 }}>
          <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}
            style={{ width: w, height: h, borderRadius: 22 }} accessibilityLabel="Fotos da publicação. Deslize para o lado">
            {items.map(slide)}
          </ScrollView>
          {items.length > 1 ? (
            <Row gap={6} style={{ justifyContent: 'center' }}>
              {items.map((m, i) => (
                <Pressable key={m.key} accessibilityRole="button" accessibilityLabel={`Ver mídia ${i + 1}`} hitSlop={6} onPress={() => go(i)}
                  style={{ width: i === at ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === at ? brand.ouroDeep : t.borderStrong }} />
              ))}
            </Row>
          ) : null}
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Adicionar foto" onPress={() => ask('images')}
          style={{ width: w, height: Math.round(w * 0.75), borderRadius: 22, backgroundColor: t.placeholder, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.borderStrong, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="image" size={36} color={t.muted} />
          <T style={{ fontSize: 15, fontFamily: fonts.semibold }} tone="muted">Toque para pôr sua foto</T>
          <T v="caption" tone="muted">Até {MAX} fotos ou vídeos</T>
        </Pressable>
      )}
      {items.length < MAX ? <View style={{ flexDirection: 'row', gap: 10 }}>{btn('images')}{btn('videos')}</View> : null}
    </View>
  );
}
