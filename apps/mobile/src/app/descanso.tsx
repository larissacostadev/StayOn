import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { cancelRestEnd, scheduleRestEnd } from '@/lib/restAlert';
import { restLabel } from '@/lib/workout';
import { brand, fonts } from '@/theme/tokens';

const MAX = 300; // descanso de até 5 min
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Descanso() {
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ seconds: string; label: string; next: string; detail: string; mediaUrl: string; coach: string }>();
  const planned = Math.min(MAX, Math.max(15, Number(p.seconds) || 60));
  const [total, setTotal] = useState(planned);
  const endAt = useRef(0);
  if (!endAt.current) endAt.current = Date.now() + planned * 1000; // eslint-disable-line react-hooks/purity
  const [left, setLeft] = useState(planned);
  const fired = useRef(false);

  useEffect(() => {
    const tick = () => {
      const l = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(l);
      if (l === 0 && !fired.current) {
        fired.current = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    };
    const id = setInterval(tick, 250);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  // Alert at the end of the rest, also with the phone locked; follows +/- and is cancelled on leaving.
  useEffect(() => {
    scheduleRestEnd(endAt.current, p.next || 'Próxima série', p.label || '');
  }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { cancelRestEnd(); }, []);

  const adjust = (d: number) => {
    const nextTotal = Math.min(MAX, Math.max(0, total + d));
    const realD = nextTotal - total;
    const nextLeft = Math.min(MAX, Math.max(0, left + realD));
    endAt.current = Date.now() + nextLeft * 1000;
    fired.current = nextLeft === 0;
    setTotal(nextTotal); setLeft(nextLeft);
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <LinearGradient colors={brand.cacau} style={{ flex: 1, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20, paddingHorizontal: 20, gap: 22 }}>
      <Row gap={8}>
        <T v="label" color={brand.heroAccent} style={{ flex: 1, fontSize: 13 }}>DESCANSO · {p.label}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: brand.cacauLine, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" size={22} color={brand.creme} />
        </Pressable>
      </Row>
      <View style={{ alignItems: 'center', paddingVertical: 10 }}>
        <Ring size={270} frac={total ? left / total : 0} track={brand.cacauLine} stroke={7} label={`${left} segundos restantes de ${restLabel(total)}`}>
          <T style={{ fontFamily: fonts.display, fontSize: 86, lineHeight: 84, color: brand.creme }} accessibilityLiveRegion="polite">{left === 0 ? 'BORA' : fmt(left)}</T>
          <T style={{ fontSize: 14, color: brand.heroMuted }}>de {fmt(total)}</T>
        </Ring>
      </View>
      <Row gap={8}>
        {([['−15 s', -15], ['+15 s', 15], ['+1 min', 60]] as const).map(([l, d]) => (
          <Pressable key={l} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Diminuir 15 segundos' : d === 15 ? 'Aumentar 15 segundos' : 'Aumentar 1 minuto'} onPress={() => adjust(d)}
            disabled={(d > 0 && total >= MAX) || (d < 0 && left === 0)}
            style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 999, backgroundColor: brand.cacauLine, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : (d > 0 && total >= MAX) ? 0.45 : 1 })}>
            <T style={{ fontFamily: fonts.bold, fontSize: 16, color: brand.creme }}>{l}</T>
          </Pressable>
        ))}
      </Row>
      <T v="caption" color={brand.heroMuted} center>Ajuste até 5 min.{p.coach ? ` O tempo padrão foi definido por ${p.coach}.` : ''}</T>
      {p.next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: 'rgba(255, 243, 227, 0.06)', borderWidth: 1, borderColor: 'rgba(255, 243, 227, 0.1)' }}>
          <ExerciseThumb url={p.mediaUrl || null} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label" color={brand.heroAccent}>PRÓXIMA</T>
            <T style={{ fontFamily: fonts.bold, fontSize: 16, color: brand.creme }}>{p.next}</T>
            <T v="caption" color={brand.heroMuted}>{p.detail}</T>
          </View>
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      <Button title={left === 0 ? 'Bora para a próxima' : 'Pular descanso'} full onPress={() => router.back()} />
    </LinearGradient>
  );
}
