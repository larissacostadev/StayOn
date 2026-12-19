import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Linking, Pressable, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useActivity } from '@/api/hooks';
import type { Activity } from '@/api/types';
import { Chip } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { GradientBox, Row, Screen, TopBar } from '@/components/Layout';
import { Logo } from '@/components/Logo';
import { T } from '@/components/Text';
import { duration, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Layout = 'vertical' | 'horizontal' | 'compacto';
type Ink = 'branco' | 'cacau' | 'ouro';
const INK = (): Record<Ink, { main: string; accent: string; track: string; shadow: boolean }> => ({
  branco: { main: '#FFFFFF', accent: brand.heroAccent, track: 'rgba(255,255,255,0.35)', shadow: true },
  cacau: { main: brand.cacauText, accent: '#8A3A12', track: 'rgba(46,20,10,0.3)', shadow: false },
  ouro: { main: brand.heroAccent, accent: '#FFFFFF', track: 'rgba(255,194,61,0.35)', shadow: true },
});
const shadowOn = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 };

function statsOf(a: Activity) {
  return [
    { label: 'TEMPO', value: duration(a.durationS) },
    a.setsCount != null ? { label: 'SÉRIES', value: num(a.setsCount) } : null,
    a.volumeKg != null ? { label: 'VOLUME', value: `${num(a.volumeKg)} kg` } : null,
  ].filter(Boolean) as { label: string; value: string }[];
}

function Sticker({ a, layout, ink = 'branco' }: { a: Activity; layout: Layout; ink?: Ink }) {
  const c = INK()[ink];
  const shadow = c.shadow ? shadowOn : {};
  const stats = statsOf(a);
  const title = a.title;
  const stat = (s: { label: string; value: string }, big = 34) => (
    <View key={s.label} style={{ gap: 2 }}>
      <T style={{ fontSize: 11, fontFamily: fonts.bold, letterSpacing: 1, color: c.accent, textAlign: 'center', ...shadow }}>{s.label}</T>
      <T style={{ fontFamily: fonts.display, fontSize: big, lineHeight: big + 2, color: c.main, textAlign: 'center', ...shadow }}>{s.value}</T>
    </View>
  );
  if (layout === 'compacto') {
    return (
      <Row gap={10}>
        <View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 4, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontFamily: fonts.display, fontSize: 20, color: c.main, ...shadow }}>{a.setsCount ?? Math.round(a.durationS / 60)}</T>
        </View>
        <View style={{ gap: 2 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 20, color: c.accent, ...shadow }}>TREINO ON</T>
          <T style={{ fontSize: 12, fontFamily: fonts.semibold, color: c.main, ...shadow }}>{stats.map((x) => x.value).join(' · ')}</T>
          <Logo height={14} color={c.main} track={c.track} />
        </View>
      </Row>
    );
  }
  if (layout === 'horizontal') {
    return (
      <View style={{ gap: 10, alignItems: 'flex-start' }}>
        <T style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: c.accent, ...shadow }}>{title}</T>
        <Row gap={22}>{stats.map((s) => stat(s, 28))}</Row>
        <Logo height={20} color={c.main} track={c.track} />
      </View>
    );
  }
  return (
    <View style={{ gap: 10, alignItems: 'center' }}>
      <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: c.accent, textAlign: 'center', ...shadow }}>{title}</T>
      {stats.map((s) => <View key={s.label} style={{ alignItems: 'center' }}>{stat(s, 40)}</View>)}
      <Logo height={22} color={c.main} track={c.track} />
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
  const [ink, setInk] = useState<Ink>('branco');
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <Screen><TopBar title="COMPARTILHAR" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="COMPARTILHAR" /><ErrorState error={q.error ?? new Error('Treino não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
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
  const stories = () => run(async () => {
    const b64 = await captureRef(ref, { format: 'png', quality: 1, result: 'base64' });
    await Clipboard.setImageAsync(b64);
    const url = 'instagram://story-camera';
    if (await Linking.canOpenURL(url).catch(() => false)) { await Linking.openURL(url); toast('Imagem copiada. No Instagram, cole por cima da sua foto.'); }
    else toast('Imagem copiada. Abra os stories e cole por cima da sua foto.');
  });
  const action = (icon: IconName, label: string, onPress: () => void, primary = false) => (
    <Pressable key={label} accessibilityRole="button" disabled={busy} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6, opacity: busy ? 0.6 : 1 }}>
      {primary ? <GradientBox style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} /></GradientBox>
        : <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={t.text} /></View>}
      <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{label}</T>
    </Pressable>
  );
  const badge = (text: string, icon?: IconName) => (
    <Row gap={5} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,243,227,0.92)' }}>
      {icon ? <Icon name={icon} size={12} color={brand.cacauText} /> : null}
      <T style={{ fontSize: 11, fontFamily: fonts.bold, color: brand.cacauText }}>{text}</T>
    </Row>
  );
  const LAYOUTS: [Layout, string][] = [['vertical', 'Vertical'], ['horizontal', 'Horizontal'], ['compacto', 'Compacto']];
  const INKS: [Ink, string][] = [['branco', 'Branco'], ['cacau', 'Cacau'], ['ouro', 'Ouro']];
  const bg = ink === 'cacau' ? ([brand.peach, brand.lavender] as const) : brand.cacau;

  return (
    <Screen bottom={<Row gap={6}>{action('camera', 'Stories', stories, true)}{action('plan', 'Copiar', copy)}{action('download', 'Salvar', save)}{action('share', 'Mais', share)}</Row>}>
      <TopBar title="COMPARTILHAR" />
      <LinearGradient colors={bg} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ minHeight: 300, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingVertical: 36 }}>
        <View style={{ position: 'absolute', top: 10, right: 10 }}>{badge('Sua foto aqui')}</View>
        <View style={{ position: 'absolute', bottom: 10, left: 10 }}>{badge('Fundo transparente · PNG', 'image')}</View>
        <View ref={ref} collapsable={false} style={{ padding: 18, backgroundColor: 'transparent' }} accessibilityLabel="Prévia da imagem sem fundo">
          <Sticker a={a} layout={layout} ink={ink} />
        </View>
      </LinearGradient>
      <View style={{ gap: 8 }}>
        <T v="label" tone="muted">MODELO</T>
        <Row gap={8}>
          {LAYOUTS.map(([k, label]) => (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: layout === k }} accessibilityLabel={label} onPress={() => setLayout(k)}
              style={{ flex: 1, gap: 6, padding: 6, paddingBottom: 8, borderRadius: 16, backgroundColor: t.surface, borderWidth: layout === k ? 2 : 1, borderColor: layout === k ? brand.ouroDeep : t.border, alignItems: 'center' }}>
              <LinearGradient colors={brand.cacau} style={{ width: '100%', height: 64, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ transform: [{ scale: k === 'vertical' ? 0.22 : 0.3 }] }} pointerEvents="none"><Sticker a={a} layout={k} ink={ink === 'cacau' ? 'branco' : ink} /></View>
              </LinearGradient>
              <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{label}</T>
            </Pressable>
          ))}
        </Row>
      </View>
      <View style={{ gap: 8 }}>
        <T v="label" tone="muted">COR DO TEXTO</T>
        <Row gap={8}>{INKS.map(([k, label]) => <Chip key={k} label={label} on={ink === k} onPress={() => setInk(k)} />)}</Row>
      </View>
      <T v="caption" tone="muted">A imagem sai sem fundo: no Instagram, cole por cima da sua foto ou vídeo do treino.</T>
    </Screen>
  );
}
