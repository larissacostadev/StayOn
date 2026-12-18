import { Image } from 'expo-image';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { fromCamera, fromLibrary, type PickedMedia } from '@/lib/media';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { Label } from './Layout';
import { T } from './Text';

export type MediaItem = { key: string; uri: string; type: 'image' | 'video'; existingId?: number; picked?: PickedMedia };
const MAX = 5;
let n = 0;

/** "Fotos e vídeos" block: big first slot + Foto / Vídeo buttons; every item removable. */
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
  const first = items[0];
  const btn = (kind: 'images' | 'videos') => (
    <Pressable accessibilityRole="button" onPress={() => ask(kind)} style={{ height: 70, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.borderStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <Icon name={kind === 'images' ? 'camera' : 'video'} size={22} color={t.text} />
      <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>{kind === 'images' ? 'Foto' : 'Vídeo'}</T>
    </Pressable>
  );
  const thumb = (m: MediaItem, size: number, radius: number) => (
    <View key={m.key} style={{ width: size, height: size }}>
      {m.type === 'video' ? (
        <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: brand.darkSurface2, alignItems: 'center', justifyContent: 'center' }}><Icon name="video" size={size * 0.24} color={brand.heroAccent} /></View>
      ) : <Image source={{ uri: m.uri }} style={{ width: size, height: size, borderRadius: radius }} contentFit="cover" />}
      <Pressable accessibilityRole="button" accessibilityLabel="Remover mídia" hitSlop={8} onPress={() => remove(m.key)}
        style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(32,13,6,0.7)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="x" size={14} color={brand.creme} strokeWidth={2.6} />
      </Pressable>
    </View>
  );
  return (
    <View style={{ gap: 10 }}>
      <Label>FOTOS E VÍDEOS</Label>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {first ? thumb(first, 150, 18) : (
          <Pressable onPress={() => ask('images')} style={{ width: 150, height: 150, borderRadius: 18, backgroundColor: t.placeholder, alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontSize: 13, fontFamily: fonts.semibold, textAlign: 'center' }} tone="muted">Sua foto</T>
          </Pressable>
        )}
        <View style={{ flex: 1, gap: 10 }}>{btn('images')}{btn('videos')}</View>
      </View>
      {items.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{items.slice(1).map((m) => thumb(m, 72, 12))}</ScrollView>
      ) : null}
    </View>
  );
}
