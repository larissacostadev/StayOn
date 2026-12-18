import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useActivity } from '@/api/hooks';
import { Button } from '@/components/Button';
import { ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { GradientBox, Hero, Row, Screen } from '@/components/Layout';
import { T } from '@/components/Text';
import { duration, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';

/** After "Concluir treino": summary, then publish to the feed or make a transparent sticker for stories. */
export default function TreinoConcluido() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useActivity(id);
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.isError || !q.data) return <Screen><ErrorState error={q.error ?? new Error('Treino não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  const a = q.data;
  const stats = [
    { label: 'TEMPO', value: duration(a.durationS) },
    { label: 'SÉRIES', value: a.setsCount != null ? num(a.setsCount) : '—' },
    { label: 'VOLUME', value: a.volumeKg != null ? `${num(a.volumeKg)} kg` : '—' },
  ];
  return (
    <Screen bottom={
      <View style={{ gap: 8 }}>
        <Button title="Publicar no feed" icon="send" full onPress={() => router.replace({ pathname: '/publicar', params: { activityId: String(a.id) } })} />
        <Button title="Imagem sem fundo para os stories" icon="image" kind="ghost" full onPress={() => router.push({ pathname: '/adesivo/[id]', params: { id: String(a.id) } })} />
        <Button title="Agora não" kind="ghost" size="m" full onPress={() => router.replace('/(tabs)/inicio')} />
      </View>
    }>
      <Hero pad={24} gap={14} style={{ alignItems: 'center', marginTop: 24 }}>
        <GradientBox style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={46} strokeWidth={3} /></GradientBox>
        <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: '#FFF3E3', textAlign: 'center' }}>TREINO CONCLUÍDO</T>
        <T v="bodyS" color="#F2D9C2" center>{a.title}</T>
        {a.isPr && a.prLabel ? (
          <Row gap={6} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: brand.cacauLine }}>
            <Icon name="trophy" size={16} color="#FFC23D" /><T style={{ fontFamily: fonts.bold, fontSize: 13, color: '#FFC23D' }}>Novo recorde: {a.prLabel}</T>
          </Row>
        ) : null}
        <Row gap={8}>
          {stats.map((s) => (
            <View key={s.label} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 16, backgroundColor: brand.cacauLine }}>
              <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: '#FFC23D' }}>{s.value}</T>
              <T style={{ fontSize: 10, fontFamily: fonts.bold, color: '#F2D9C2', letterSpacing: 0.6 }}>{s.label}</T>
            </View>
          ))}
        </Row>
      </Hero>
    </Screen>
  );
}
