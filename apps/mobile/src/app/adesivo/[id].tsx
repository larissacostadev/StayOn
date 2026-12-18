import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Pressable, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useActivity } from '@/api/hooks';
import type { Activity } from '@/api/types';
import { Segmented } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { GradientBox, Row, Screen, TopBar } from '@/components/Layout';
import { Logo } from '@/components/Logo';
import { T } from '@/components/Text';
import { duration, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Layout = 'vertical' | 'horizontal' | 'compacto';
const shadow = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 };

function statsOf(a: Activity) {
  return [
    { label: 'TEMPO', value: duration(a.durationS) },
    a.setsCount != null ? { label: 'SÉRIES', value: num(a.setsCount) } : null,
    a.volumeKg != null ? { label: 'VOLUME', value: `${num(a.volumeKg)} kg` } : null,
  ].filter(Boolean) as { label: string; value: string }[];
}

function Sticker({ a, layout }: { a: Activity; layout: Layout }) {
  const stats = statsOf(a);
  const title = a.title.replace(/^Treino [A-Z] · /, '').toUpperCase();
  const stat = (s: { label: string; value: string }, big = 34) => (
    <View key={s.label} style={{ gap: 2 }}>
      <T style={{ fontSize: 11, fontFamily: fonts.bold, letterSpacing: 1, color: '#FFC23D', ...shadow }}>{s.label}</T>
      <T style={{ fontFamily: fonts.display, fontSize: big, lineHeight: big + 2, color: '#FFFFFF', ...shadow }}>{s.value}</T>
    </View>
  );
  if (layout === 'compacto') {
    return (
      <Row gap={10} style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: 'rgba(32,13,6,0.72)' }}>
        <Logo height={18} color="#FFF3E3" track={brand.cacauLine} />
        <T style={{ fontFamily: fonts.display, fontSize: 18, color: '#FFC23D' }}>{duration(a.durationS)}</T>
        {a.volumeKg != null ? <T style={{ fontFamily: fonts.display, fontSize: 18, color: '#FFFFFF' }}>{num(a.volumeKg)} KG</T> : null}
      </Row>
    );
  }
  if (layout === 'horizontal') {
    return (
      <View style={{ gap: 10, alignItems: 'flex-start' }}>
        <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: '#FFFFFF', ...shadow }}>{title}</T>
        <Row gap={22}>{stats.map((s) => stat(s, 30))}</Row>
        <Logo height={20} color="#FFFFFF" track="rgba(255,255,255,0.35)" />
      </View>
    );
  }
  return (
    <View style={{ gap: 14, alignItems: 'center' }}>
      <Logo height={24} color="#FFFFFF" track="rgba(255,255,255,0.35)" />
      <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: '#FFFFFF', textAlign: 'center', ...shadow }}>{title}</T>
      {stats.map((s) => <View key={s.label} style={{ alignItems: 'center' }}>{stat(s, 40)}</View>)}
    </View>
  );
}

/** Transparent PNG sticker to paste over a photo in Instagram stories (vertical, horizontal or compact). */
export default function Adesivo() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useActivity(id);
  const ref = useRef<HostInstance>(null);
  const [layout, setLayout] = useState<Layout>('vertical');
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <Screen><TopBar title="IMAGEM SEM FUNDO" /><Loading /></Screen>;
  if (q.isError || !q.data) return <Screen><TopBar title="IMAGEM SEM FUNDO" /><ErrorState error={q.error ?? new Error('Treino não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  const a = q.data;

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); } };
  const copy = () => run(async () => {
    const b64 = await captureRef(ref, { format: 'png', quality: 1, result: 'base64' });
    await Clipboard.setImageAsync(b64);
    toast('Imagem copiada. Cole nos stories por cima da sua foto.');
  });
  const save = () => run(async () => {
    const perm = await MediaLibrary.requestPermissionsAsync(true);
    if (!perm.granted) { toast('Sem acesso à galeria. Libere nos Ajustes.', 'error'); return; }
    await MediaLibrary.Asset.create(await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' }));
    toast('Imagem salva na galeria (PNG sem fundo).');
  });
  const share = () => run(async () => {
    if (!(await Sharing.isAvailableAsync())) { toast('Compartilhamento indisponível neste aparelho.', 'error'); return; }
    await Sharing.shareAsync(await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' }), { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Compartilhar imagem do treino' });
  });
  const action = (icon: IconName, label: string, onPress: () => void, primary = false) => (
    <Pressable key={label} accessibilityRole="button" disabled={busy} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6, opacity: busy ? 0.6 : 1 }}>
      {primary ? <GradientBox style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} /></GradientBox>
        : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color={t.text} /></View>}
      <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{label}</T>
    </Pressable>
  );

  // Checkerboard only in the preview, to show what is transparent. It is not part of the captured image.
  const cells = Array.from({ length: 14 * 22 }, (_, i) => i);
  return (
    <Screen bottom={<Row gap={6}>{action('plan', 'Copiar', copy, true)}{action('download', 'Salvar', save)}{action('share', 'Compartilhar', share)}</Row>}>
      <TopBar title="IMAGEM SEM FUNDO" />
      <Segmented items={[{ key: 'vertical', label: 'Vertical' }, { key: 'horizontal', label: 'Horizontal' }, { key: 'compacto', label: 'Compacto' }]} value={layout} onChange={setLayout} />
      <View style={{ alignSelf: 'center', width: 280, height: 440, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: 0, left: 0, flexDirection: 'row', flexWrap: 'wrap', width: 280 }} pointerEvents="none">
          {cells.map((i) => <View key={i} style={{ width: 20, height: 20, backgroundColor: (Math.floor(i / 14) + i) % 2 ? '#6B4A3A' : '#8C6A58' }} />)}
        </View>
        <View ref={ref} collapsable={false} style={{ padding: 18, backgroundColor: 'transparent' }} accessibilityLabel="Prévia da imagem sem fundo">
          <Sticker a={a} layout={layout} />
        </View>
      </View>
      <T v="caption" tone="muted" center>O quadriculado mostra a área transparente. Copie e cole nos stories por cima da sua foto.</T>
    </Screen>
  );
}
