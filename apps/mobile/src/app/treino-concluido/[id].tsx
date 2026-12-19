import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useActivity } from '@/api/hooks';
import { Button } from '@/components/Button';
import { ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, Hero, IconTile, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { longDate, num, plural } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** After "Concluir treino": summary, today's records, then publish to the feed or make a transparent sticker for stories. */
export default function TreinoConcluido() {
  const t = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useActivity(id);
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><ErrorState error={q.error ?? new Error('Treino não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  const a = q.data;
  const [head, ...rest] = a.title.split(' · ');
  const sub = [rest.join(' · ') || null, longDate(a.startedAt.slice(0, 10)).toLowerCase()].filter(Boolean).join(' · ');
  const mins = Math.max(1, Math.round(a.durationS / 60));
  const stats = [
    { label: 'TEMPO', value: mins >= 60 ? `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}` : String(mins), unit: mins >= 60 ? '' : 'min' },
    { label: 'SÉRIES', value: a.setsCount != null ? num(a.setsCount) : '—', unit: '' },
    { label: 'VOLUME', value: a.volumeKg != null ? num(a.volumeKg) : '—', unit: a.volumeKg != null ? 'kg' : '' },
  ];
  const records = a.records ?? [];
  const c = a.completion;
  const partial = !!c && c.done < c.total;
  return (
    <Screen gap={16}>
      <TopBar title="RESUMO" back="/(tabs)/inicio" />
      <Hero pad={24} gap={10} style={{ alignItems: 'center' }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 6, borderColor: brand.heroAccent, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
          <Icon name="check" size={40} strokeWidth={3} color={brand.heroAccent} />
        </View>
        <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: brand.creme, textAlign: 'center' }}>{partial ? `${head} registrado.` : `${head} concluído.`}</T>
        <T v="bodyS" color={brand.heroMuted} center>{sub}</T>
      </Hero>
      <Card pad={16} gap={0}>
        <Row gap={8}>
          {stats.map((s) => (
            <View key={s.label} style={{ flex: 1, gap: 2 }}>
              <T style={{ fontSize: 11, fontFamily: fonts.bold, color: t.muted, letterSpacing: 0.6 }}>{s.label}</T>
              <Row gap={4} style={{ alignItems: 'baseline' }}>
                <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: t.text }}>{s.value}</T>
                {s.unit ? <T style={{ fontFamily: fonts.bold, fontSize: 13, color: t.text }}>{s.unit}</T> : null}
              </Row>
            </View>
          ))}
        </Row>
      </Card>
      {partial && c ? (
        <Card pad={16} gap={12}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h2">Treino parcial</T>
            <T style={{ fontFamily: fonts.bold, fontSize: 12, color: t.brasaText }}>{`${c.done} de ${c.total} exercícios`}</T>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track }}>
            <View style={{ width: `${Math.round((c.done / c.total) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: brand.brasaSolid }} />
          </View>
          <T v="bodyS" tone="text2">Ficou registrado no seu histórico, com o que faltou.</T>
          {c.missing.map((m) => (
            <Row key={m.name} gap={12}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: m.setsDone ? brand.ouroSolid : t.track }} />
              <T style={{ flex: 1, fontFamily: fonts.medium, fontSize: 14 }}>{m.name}</T>
              <T v="caption" color={t.muted}>{m.setsDone ? `${m.setsDone} de ${m.setsTarget} séries` : 'não feito'}</T>
            </Row>
          ))}
        </Card>
      ) : null}
      {records.length ? (
        <Card pad={16} gap={12}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h2">Recordes de hoje</T>
            <T style={{ fontFamily: fonts.bold, fontSize: 12, color: t.brasaText }}>{plural(records.length, 'novo', 'novos')}</T>
          </Row>
          {records.map((r) => (
            <Row key={r.exercise} gap={12}>
              <IconTile name="trophy" size={36} radius={10} gradient />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{r.exercise}</T>
                <T v="caption" color={t.muted}>{`${num(r.loadKg)} kg${r.reps ? ` × ${r.reps}` : ''}`}</T>
              </View>
              {r.deltaKg != null ? (
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: brand.peach }}>
                  <T style={{ fontFamily: fonts.bold, fontSize: 11, color: brand.okText }}>{`+${num(r.deltaKg, 1)} kg`}</T>
                </View>
              ) : null}
            </Row>
          ))}
        </Card>
      ) : a.isPr && a.prLabel ? (
        <Card pad={16} gap={12}>
          <T v="h2">Recordes de hoje</T>
          <Row gap={12}><IconTile name="trophy" size={36} radius={10} gradient /><T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{a.prLabel}</T></Row>
        </Card>
      ) : null}
      <View style={{ gap: 10 }}>
        <Button title="Publicar no feed" icon="share" full onPress={() => router.replace({ pathname: '/publicar', params: { activityId: String(a.id) } })} />
        <Button title="Imagem para os stories" icon="image" kind="outline" full onPress={() => router.push({ pathname: '/adesivo/[id]', params: { id: String(a.id) } })} />
        <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)/inicio')} style={{ alignSelf: 'center', padding: 10 }}>
          <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>Salvar sem publicar</T>
        </Pressable>
      </View>
    </Screen>
  );
}
