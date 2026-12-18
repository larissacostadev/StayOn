import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCreateActivity, useMeasurements } from '@/api/hooks';
import { RouteMap } from '@/components/Charts';
import { useToast } from '@/components/Feedback';
import { ACTIVITY, Icon } from '@/components/Icon';
import { GradientBox, ProgressBar, Row } from '@/components/Layout';
import { T } from '@/components/Text';
import { clock, num, pace } from '@/lib/format';
import { downsample, estimateKcal, haversine, type Pt } from '@/lib/geo';
import { brand, fonts } from '@/theme/tokens';

const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
type GpsState = 'off' | 'asking' | 'denied' | 'searching' | 'ok';

export default function TreinoAoVivo() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const p = useLocalSearchParams<{ type?: string; gps?: string; goalKm?: string; title?: string }>();
  const type = p.type && ACTIVITY[p.type] ? p.type : 'run';
  const useGps = p.gps !== '0' && ['run', 'walk', 'bike'].includes(type);
  const goalM = p.goalKm ? Number(p.goalKm) * 1000 : null;
  const label = ACTIVITY[type].label;
  const create = useCreateActivity();
  const measures = useMeasurements();
  const weight = measures.data?.find((m) => m.weightKg != null)?.weightKg ?? 70;

  const startedAt = useRef(new Date());
  const [paused, setPaused] = useState(false);
  const [locked, setLocked] = useState(false);
  const activeMs = useRef(0);
  const lastTick = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [gps, setGps] = useState<GpsState>(useGps ? 'asking' : 'off');
  const [points, setPoints] = useState<Pt[]>([]);
  const segments = useRef<Pt[][]>([[]]);
  const dist = useRef(0);
  const gain = useRef(0);
  const maxAlt = useRef<number | null>(null);
  const splits = useRef<number[]>([]); // seconds per completed km
  const lastSplitAt = useRef({ m: 0, s: 0 });
  const recent = useRef<{ m: number; s: number }[]>([]);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  // clock
  useEffect(() => {
    lastTick.current = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (!pausedRef.current) activeMs.current += now - lastTick.current;
      lastTick.current = now;
      setElapsed(Math.floor(activeMs.current / 1000));
    }, 500);
    return () => clearInterval(id);
  }, []);

  // GPS (foreground only — Expo Go cannot track in background)
  useEffect(() => {
    if (!useGps) return;
    let sub: Location.LocationSubscription | null = null;
    let alive = true;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!alive) return;
      if (perm.status !== 'granted') { setGps('denied'); return; }
      setGps('searching');
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 4, timeInterval: 1000 }, (loc) => {
        const c = loc.coords;
        if (c.accuracy != null && c.accuracy > 35) return; // too imprecise
        setGps('ok');
        if (pausedRef.current) return;
        const pt: Pt = { lat: c.latitude, lng: c.longitude, alt: c.altitude, t: loc.timestamp };
        const seg = segments.current[segments.current.length - 1];
        const prev = seg[seg.length - 1];
        if (prev) {
          const d = haversine(prev, pt);
          if (d < 2) return; // jitter while standing still
          if (d / Math.max(1, (pt.t - prev.t) / 1000) > 25) return; // impossible jump
          dist.current += d;
          if (prev.alt != null && pt.alt != null && pt.alt - prev.alt > 1) gain.current += pt.alt - prev.alt;
        }
        if (pt.alt != null) maxAlt.current = Math.max(maxAlt.current ?? -Infinity, pt.alt);
        seg.push(pt);
        const s = activeMs.current / 1000;
        recent.current = [...recent.current, { m: dist.current, s }].filter((r) => s - r.s <= 30);
        while (dist.current - lastSplitAt.current.m >= 1000) {
          splits.current.push(Math.round(s - lastSplitAt.current.s));
          lastSplitAt.current = { m: lastSplitAt.current.m + 1000, s };
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        setPoints((l) => [...l, pt]);
      });
    })().catch(() => setGps('denied'));
    const st = AppState.addEventListener('change', (s) => { if (s !== 'active' && !pausedRef.current) toast('Com o app em segundo plano o GPS para. Mantenha a tela aberta.'); });
    return () => { alive = false; sub?.remove(); st.remove(); };
  }, [useGps, toast]);

  const togglePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!paused) segments.current.push([]); // don't draw a line across the pause
    setPaused((v) => !v);
  };

  const d = dist.current;
  const r = recent.current;
  const curPace = r.length > 1 && r[r.length - 1].m - r[0].m > 20 ? (r[r.length - 1].s - r[0].s) / ((r[r.length - 1].m - r[0].m) / 1000) : null;
  const avgPace = d > 50 ? elapsed / (d / 1000) : null;
  const kcal = estimateKcal(type, d, elapsed, weight);
  const routePts = points.map((x) => ({ lat: x.lat, lng: x.lng }));

  const finish = () => {
    const title = p.title || `${label} de ${WEEK[startedAt.current.getDay()]}`;
    const route = downsample(segments.current.flat(), 800).map((x) => [x.lat, x.lng] as [number, number]);
    const pad = (n: number) => String(n).padStart(2, '0');
    const s = startedAt.current;
    create.mutate({
      type, title, durationS: Math.max(1, elapsed), startedAt: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())} ${pad(s.getHours())}:${pad(s.getMinutes())}:${pad(s.getSeconds())}`,
      distanceM: useGps ? Math.round(d) : null, calories: kcal, elevationGainM: useGps && gain.current ? Math.round(gain.current) : null,
      elevationMaxM: maxAlt.current != null && Number.isFinite(maxAlt.current) ? Math.round(maxAlt.current) : null, route: route.length > 1 ? route : undefined,
    }, {
      onSuccess: (a) => router.replace({ pathname: '/publicar', params: { activityId: String(a.id) } }),
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const askFinish = () => {
    if (locked) return toast('Tela bloqueada. Toque no cadeado para desbloquear.');
    setPaused(true);
    Alert.alert('Finalizar treino?', elapsed < 30 ? 'O treino tem menos de 30 segundos.' : `${clock(elapsed)}${useGps ? ` · ${num(d / 1000, 2)} km` : ''}`, [
      { text: 'Continuar', style: 'cancel', onPress: () => setPaused(false) },
      { text: 'Descartar', style: 'destructive', onPress: () => router.back() },
      { text: 'Finalizar', onPress: finish },
    ]);
  };

  const gpsLabel = { off: '', asking: 'Pedindo acesso ao GPS…', denied: 'GPS sem permissão. O treino registra só o tempo.', searching: 'Procurando sinal de GPS…', ok: '' }[gps];
  const cell = (v: string, l: string, u = '') => (
    <View style={{ flex: 1, gap: 4, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255, 243, 227, 0.06)', borderWidth: 1, borderColor: 'rgba(255, 243, 227, 0.1)' }}>
      <T style={{ fontSize: 11, fontFamily: fonts.bold, letterSpacing: 0.7, color: brand.heroMuted }}>{l}</T>
      <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: brand.creme }}>{v}<T style={{ fontFamily: fonts.display, fontSize: 15, color: brand.creme }}>{u}</T></T>
    </View>
  );

  return (
    <LinearGradient colors={brand.cacau} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 18 }} scrollEnabled={!locked}>
        <Row gap={8}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: brand.cacauLine }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: paused ? brand.heroFaint : brand.accent }} />
            <T style={{ fontSize: 13, fontFamily: fonts.bold, color: brand.heroAccent }}>{label} · {paused ? 'pausado' : 'ao vivo'}</T>
          </View>
          <View style={{ flex: 1 }} />
          <Row gap={6}><Icon name="watch" size={18} color={brand.heroMuted} /><T v="caption" color={brand.heroMuted}>Sem relógio</T></Row>
        </Row>
        {useGps ? <RouteMap height={200} dark points={routePts} label={gps === 'ok' ? 'Percurso em andamento' : gpsLabel} /> : null}
        {gpsLabel ? <T v="caption" color={brand.heroMuted} center>{gpsLabel}</T> : null}
        <View style={{ alignItems: 'center', gap: 4 }}>
          <T v="label" color={brand.heroAccent}>TEMPO</T>
          <T style={{ fontFamily: fonts.display, fontSize: 92, lineHeight: 92, color: brand.creme }} accessibilityLabel={`Tempo ${clock(elapsed)}`}>{clock(elapsed)}</T>
        </View>
        <View style={{ gap: 10 }}>
          {useGps ? (
            <Row gap={10}>
              {cell(num(d / 1000, 2), 'DISTÂNCIA', ' km')}
              {type === 'bike' ? cell(elapsed ? num((d / 1000) / (elapsed / 3600), 1) : '0', 'VELOCIDADE', ' km/h') : cell(pace(curPace ?? avgPace), 'PACE ATUAL', '/km')}
            </Row>
          ) : null}
          <Row gap={10}>
            {cell('—', 'BPM')}
            {cell(num(kcal), 'KCAL (EST.)')}
          </Row>
        </View>
        {useGps && goalM ? (
          <View style={{ gap: 8 }}>
            <Row>
              <T style={{ flex: 1, fontSize: 13, fontFamily: fonts.semibold, color: brand.heroMuted }}>Meta {num(goalM / 1000)} km</T>
              <T style={{ fontSize: 13, fontFamily: fonts.bold, color: brand.heroAccent }}>{Math.min(100, Math.round((d / goalM) * 100))}%</T>
            </Row>
            <ProgressBar frac={d / goalM} track={brand.cacauLine} />
          </View>
        ) : null}
        {splits.current.length ? (
          <View style={{ gap: 10 }}>
            <T v="label" color={brand.heroAccent}>PARCIAIS</T>
            {splits.current.map((s, i) => (
              <Row key={i} gap={10}>
                <T style={{ width: 40, fontSize: 13, color: brand.heroMuted }}>KM {i + 1}</T>
                <View style={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: brand.cacauLine, overflow: 'hidden' }}>
                  <GradientBox style={{ width: `${Math.round((Math.min(...splits.current) / s) * 100)}%`, height: '100%', borderRadius: 999 }} />
                </View>
                <T style={{ width: 52, textAlign: 'right', fontFamily: fonts.displayBold, fontSize: 16, color: brand.creme }}>{pace(s)}</T>
              </Row>
            ))}
          </View>
        ) : null}
        <Row gap={24} style={{ justifyContent: 'center', marginTop: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={locked ? 'Desbloquear tela' : 'Bloquear tela'} onPress={() => setLocked((v) => !v)}
            style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: locked ? brand.heroAccent : brand.cacauLine, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock" size={24} color={locked ? brand.cacauText : brand.creme} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={paused ? 'Retomar' : 'Pausar'} disabled={locked} onPress={togglePause} style={{ opacity: locked ? 0.5 : 1 }}>
            <GradientBox style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={paused ? 'play' : 'pause'} size={36} strokeWidth={3.2} />
            </GradientBox>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Finalizar treino" onPress={askFinish} disabled={create.isPending} style={{ opacity: locked ? 0.5 : 1 }}>
            <GradientBox colors={brand.brasa} style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="stop" size={22} color="#FFFFFF" />
            </GradientBox>
          </Pressable>
        </Row>
        <T v="caption" color={brand.heroMuted} center>{locked ? 'Tela bloqueada. Toque no cadeado para liberar.' : 'Toque no quadrado para finalizar'}</T>
      </ScrollView>
    </LinearGradient>
  );
}

