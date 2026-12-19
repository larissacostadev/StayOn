import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useActivity, useCreatePost, useUpdateActivity } from '@/api/hooks';
import { Button } from '@/components/Button';
import { RouteMap } from '@/components/Charts';
import { Field } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Hero, Screen, TopBar } from '@/components/Layout';
import { MediaPicker, type MediaItem } from '@/components/MediaPicker';
import { Ring } from '@/components/Ring';
import { Select } from '@/components/Select';
import { Stats3, activityStats } from '@/components/Social';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';

type Vis = 'followers' | 'coach' | 'private';

export default function Publicar() {
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ activityId: string }>().activityId);
  const a = useActivity(id);
  const update = useUpdateActivity(id);
  const create = useCreatePost();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [vis, setVis] = useState<Vis>('followers');
  const [media, setMedia] = useState<MediaItem[]>([]);
  useEffect(() => { if (a.data) { setTitle(a.data.title); setBody(a.data.description); setVis(a.data.visibility as Vis); } }, [a.data]);

  if (a.isLoading) return <Screen><TopBar title="RESUMO" /><Loading /></Screen>;
  if (a.isError && !a.data) return <Screen><TopBar title="RESUMO" /><ErrorState error={a.error} onRetry={() => a.refetch()} /></Screen>;
  const act = a.data!;
  const outdoor = act.distanceM != null;
  const extra: [string, string, string?][] = outdoor
    ? [[num(act.calories), 'CALORIAS', ' kcal'], [act.elevationGainM != null ? `+${num(act.elevationGainM)}` : '—', 'ELEVAÇÃO', act.elevationGainM != null ? ' m' : ''], [act.elevationMaxM != null ? num(act.elevationMaxM) : '—', 'ELEV. MÁX.', act.elevationMaxM != null ? ' m' : '']]
    : [[num(act.calories), 'CALORIAS', ' kcal']];
  const saveDetails = () => update.mutateAsync({ title: title.trim() || act.title, description: body.trim(), visibility: vis });

  const publish = async () => {
    try {
      await saveDetails();
      await create.mutateAsync({ title: title.trim() || act.title, body: body.trim(), activityId: id, media: media.map((m) => m.picked!).filter(Boolean) });
      toast('Treino publicado no feed.');
      router.dismissTo('/inicio');
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const saveOnly = async () => {
    try { await saveDetails(); toast('Treino salvo.'); router.dismissTo('/inicio'); } catch (e) { toast((e as Error).message, 'error'); }
  };
  const busy = create.isPending || update.isPending;

  return (
    <Screen>
      <TopBar title="RESUMO" onBack={() => router.dismissTo('/inicio')} />
      <Hero pad={24} gap={12} style={{ alignItems: 'center' }}>
        <Ring size={120} frac={1} track={brand.cacauLine} stroke={12} label="Treino concluído"><Icon name="check" size={46} color={brand.heroAccent} strokeWidth={3} /></Ring>
        <T style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 38, color: brand.creme, textAlign: 'center' }}>MANDOU BEM.{'\n'}TREINO ON.</T>
        {act.isPr && act.prLabel ? (
          <GradientBox style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
            <Icon name="trophy" size={16} />
            <T style={{ fontSize: 13, fontFamily: fonts.bold, color: brand.cacauText }}>Novo recorde pessoal: {act.prLabel}</T>
          </GradientBox>
        ) : null}
      </Hero>
      <Card gap={18}>
        <Stats3 items={activityStats(act)} />
        <Stats3 items={extra} />
      </Card>
      {act.route && act.route.length > 1 ? <RouteMap height={150} points={act.route.map(([lat, lng]) => ({ lat, lng }))} label="Percurso concluído" /> : null}
      <MediaPicker items={media} onChange={setMedia} />
      <Field label="Título" value={title} onChangeText={setTitle} maxLength={80} />
      <Field label="Como foi?" value={body} onChangeText={setBody} multiline maxLength={1000} placeholder="Conte como foi o treino" />
      <Select label="Quem pode ver" value={vis} onChange={setVis} options={[
        { key: 'followers', label: 'Seguidores', sub: 'Aparece no feed de quem segue você' },
        { key: 'coach', label: 'Só meu personal', sub: 'Fica no seu histórico e no painel do profissional' },
        { key: 'private', label: 'Só eu', sub: 'Fica só no seu histórico' },
      ]} />
      <View style={{ gap: 10 }}>
        <Button title={vis === 'followers' ? 'Publicar no feed' : 'Salvar treino'} icon={vis === 'followers' ? 'share' : 'check'} full loading={busy} onPress={vis === 'followers' ? publish : saveOnly} />
        <Button title="Compartilhar nos stories" kind="outline" icon="camera" full onPress={async () => { await saveDetails().catch(() => {}); router.push(`/compartilhar/${id}`); }} />
        {vis === 'followers' ? (
          <Pressable accessibilityRole="button" onPress={saveOnly} style={{ padding: 10, alignItems: 'center' }}>
            <T style={{ fontSize: 15, fontFamily: fonts.semibold }} tone="text2">Salvar sem publicar</T>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

