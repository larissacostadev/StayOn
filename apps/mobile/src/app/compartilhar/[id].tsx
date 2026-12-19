import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useActivity } from '@/api/hooks';
import type { Activity } from '@/api/types';
import { RouteMap } from '@/components/Charts';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { GradientBox, Label, Row, Screen, TopBar } from '@/components/Layout';
import { Logo } from '@/components/Logo';
import { T } from '@/components/Text';
import { clock, duration, km, num, pace } from '@/lib/format';
import { fromLibrary } from '@/lib/media';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Field = { key: string; label: string; value: string; unit: string; available: boolean };
type Template = 'photo' | 'map' | 'numbers' | 'record';

function fieldsFor(a: Activity): Field[] {
  const has = (v: unknown) => v != null;
  if (a.type === 'gym' || a.type === 'functional' || a.type === 'hyrox') {
    return [
      { key: 'time', label: 'TEMPO', value: duration(a.durationS), unit: '', available: true },
      { key: 'sets', label: 'SÉRIES', value: num(a.setsCount), unit: '', available: has(a.setsCount) },
      { key: 'volume', label: 'VOLUME', value: num(a.volumeKg), unit: 'kg', available: has(a.volumeKg) },
      { key: 'kcal', label: 'CALORIAS', value: num(a.calories), unit: 'kcal', available: has(a.calories) },
      { key: 'hr', label: 'BATIMENTOS', value: num(a.avgHr), unit: 'bpm', available: has(a.avgHr) },
    ];
  }
  return [
    { key: 'dist', label: 'DISTÂNCIA', value: km(a.distanceM), unit: 'km', available: has(a.distanceM) },
    a.type === 'bike'
      ? { key: 'speed', label: 'VELOCIDADE', value: num(a.speedKmh, 1), unit: 'km/h', available: has(a.speedKmh) }
      : { key: 'pace', label: 'PACE', value: pace(a.paceSPerKm), unit: '/km', available: has(a.paceSPerKm) },
    { key: 'time', label: 'TEMPO', value: clock(a.durationS), unit: '', available: true },
    { key: 'kcal', label: 'CALORIAS', value: num(a.calories), unit: 'kcal', available: has(a.calories) },
    { key: 'gain', label: 'ELEVAÇÃO', value: a.elevationGainM != null ? `+${num(a.elevationGainM)}` : '—', unit: 'm', available: has(a.elevationGainM) },
    { key: 'max', label: 'ELEV. MÁX.', value: num(a.elevationMaxM), unit: 'm', available: has(a.elevationMaxM) },
    { key: 'hr', label: 'BATIMENTOS', value: num(a.avgHr), unit: 'bpm', available: has(a.avgHr) },
  ];
}
const LABEL_NAME: Record<string, string> = { dist: 'Distância', pace: 'Pace', speed: 'Velocidade', time: 'Tempo', kcal: 'Calorias', gain: 'Elevação', max: 'Elevação máx.', hr: 'Batimentos', sets: 'Séries', volume: 'Volume' };

export default function Compartilhar() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useActivity(id);
  const card = useRef<HostInstance>(null);
  const [tpl, setTpl] = useState<Template>('photo');
  const [photo, setPhoto] = useState<string | null>(null);
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [showMap, setShowMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const fields = useMemo(() => (q.data ? fieldsFor(q.data) : []), [q.data]);

  if (q.isLoading) return <Screen><TopBar title="COMPARTILHAR" /><Loading /></Screen>;
  if (q.isError && !q.data) return <Screen><TopBar title="COMPARTILHAR" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const a = q.data!;
  const route = a.route?.map(([lat, lng]) => ({ lat, lng })) ?? [];
  const shown = fields.filter((f) => f.available && !off[f.key]).slice(0, 6);
  const mapOn = (tpl === 'map' || showMap) && route.length > 1;

  const capture = async () => captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
  const share = async (dialogTitle: string) => {
    setBusy(true);
    try {
      const uri = await capture();
      if (!(await Sharing.isAvailableAsync())) return toast('Compartilhamento indisponível neste aparelho.', 'error');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle });
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) return toast('Sem acesso à galeria. Libere nos Ajustes.', 'error');
      await MediaLibrary.Asset.create(await capture());
      toast('Imagem salva na galeria.');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const pickPhoto = async () => { const [m] = await fromLibrary(['images']); if (m) { setPhoto(m.uri); setTpl('photo'); } };

  const templates: [Template, IconName, string][] = [['photo', 'image', 'Com foto'], ['map', 'pin', 'Com mapa'], ['numbers', 'chart', 'Só números'], ['record', 'trophy', 'Recorde']];
  const dest = (icon: IconName, label: string, onPress: () => void, primary = false) => (
    <Pressable key={label} accessibilityRole="button" disabled={busy} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6, opacity: busy ? 0.6 : 1 }}>
      {primary ? <GradientBox style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} /></GradientBox>
        : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color={t.text} /></View>}
      <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{label}</T>
    </Pressable>
  );

  return (
    <Screen bottom={
      <Row gap={6}>
        {dest('camera', 'Stories', () => share('Compartilhar nos stories'), true)}
        {dest('comment', 'WhatsApp', () => share('Enviar pelo WhatsApp'))}
        {dest('image', 'Salvar imagem', save)}
        {dest('share', 'Mais', () => share('Compartilhar treino'))}
      </Row>
    }>
      <TopBar title="COMPARTILHAR" />
      <View ref={card} collapsable={false} style={{ alignSelf: 'center', width: 250, height: 444, borderRadius: 24, overflow: 'hidden', backgroundColor: brand.darkSurface }}>
        {tpl === 'photo' ? (
          photo ? <Image source={{ uri: photo }} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" />
            : <Pressable onPress={pickPhoto} style={{ position: 'absolute', inset: 0, backgroundColor: brand.cacauLine, alignItems: 'center', paddingTop: 60, gap: 8 }}>
              <Icon name="image" size={28} color={brand.heroFaint} /><T style={{ fontSize: 12, fontFamily: fonts.semibold, color: brand.heroFaint }}>Toque para escolher a foto</T>
            </Pressable>
        ) : null}
        {mapOn ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: tpl === 'map' ? 260 : 200 }}><RouteMap height={tpl === 'map' ? 260 : 200} radius={0} dark points={route} /></View> : null}
        {tpl === 'record' ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 50, alignItems: 'center', gap: 10 }}>
            <GradientBox style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' }}><Icon name="trophy" size={46} /></GradientBox>
            <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 30, color: brand.creme, textAlign: 'center', paddingHorizontal: 18 }}>{a.isPr && a.prLabel ? `Novo PR\n${a.prLabel}` : 'TREINO ON'}</T>
          </View>
        ) : null}
        <LinearGradient pointerEvents="none" colors={['rgba(32,13,6,0)', 'rgba(32,13,6,0.9)', brand.cacauEnd]} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 300 }} />
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: 18, gap: 12 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 22, color: brand.creme }} numberOfLines={2}>{a.title}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
            {shown.map((f) => (
              <View key={f.key} style={{ width: '50%', gap: 2, paddingRight: 8 }}>
                <T style={{ fontSize: 9, fontFamily: fonts.bold, letterSpacing: 0.8, color: brand.heroAccent }}>{f.label}</T>
                <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 27, color: brand.creme }}>{f.value}{f.unit ? <T style={{ fontFamily: fonts.display, fontSize: 12, color: brand.creme }}> {f.unit}</T> : null}</T>
              </View>
            ))}
          </View>
          <Row style={{ justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,243,227,0.15)' }}>
            <Logo height={20} color={brand.creme} track={brand.cacauLine} />
            {a.isPr && a.prLabel ? <T style={{ fontSize: 10, fontFamily: fonts.bold, color: brand.heroAccent }}>NOVO PR · {a.prLabel.split(' em ')[0].toUpperCase()}</T> : null}
          </Row>
        </View>
      </View>
      <Row gap={8}>
        {templates.map(([k, icon, label]) => {
          const disabled = (k === 'map' && route.length < 2) || (k === 'record' && !a.isPr);
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: tpl === k, disabled }} disabled={disabled}
              onPress={() => (k === 'photo' && tpl === 'photo' ? pickPhoto() : setTpl(k))}
              style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, backgroundColor: t.surface, borderWidth: tpl === k ? 2 : 1, borderColor: tpl === k ? brand.ouroDeep : t.border, opacity: disabled ? 0.4 : 1 }}>
              <Icon name={icon} size={22} color={t.text} />
              <T style={{ fontSize: 13, fontFamily: fonts.semibold }}>{label}</T>
            </Pressable>
          );
        })}
      </Row>
      <View style={{ gap: 8 }}>
        <Label>O QUE APARECE NO CARD</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {fields.map((f) => {
            const on = f.available && !off[f.key];
            return (
              <Pressable key={f.key} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !f.available }} disabled={!f.available}
                onPress={() => setOff((o) => ({ ...o, [f.key]: !o[f.key] }))}
                style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: f.available ? 1 : 0.45,
                  backgroundColor: on ? t.chipOn : t.surface, borderWidth: on ? 0 : 1, borderColor: t.borderStrong }}>
                {on ? <Icon name="check" size={13} color={t.chipOnText} strokeWidth={3} /> : null}
                <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: on ? t.chipOnText : t.text2 }}>{LABEL_NAME[f.key]}</T>
              </Pressable>
            );
          })}
          {route.length > 1 ? (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: mapOn }} onPress={() => setShowMap((v) => !v)}
              style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: mapOn ? t.chipOn : t.surface, borderWidth: mapOn ? 0 : 1, borderColor: t.borderStrong }}>
              {mapOn ? <Icon name="check" size={13} color={t.chipOnText} strokeWidth={3} /> : null}
              <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: mapOn ? t.chipOnText : t.text2 }}>Mapa</T>
            </Pressable>
          ) : null}
        </View>
        <T style={{ fontSize: 12 }} tone="muted">Bike usa velocidade média em vez de pace. Musculação mostra séries, volume e tempo.</T>
      </View>
    </Screen>
  );
}
