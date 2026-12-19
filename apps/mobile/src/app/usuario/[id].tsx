import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { fileUrl } from '@/api/client';
import { useFollow, useUser, useUserMedia, useUserPosts, useUserSummary } from '@/api/hooks';
import type { PublicProfile, UserSummary } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { useMessageTo } from '@/components/Common';
import { Chip } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Medal } from '@/components/Gamification';
import { ACTIVITY, Icon, type IconName } from '@/components/Icon';
import { Badge, Card, H2, Hero, Row, Screen } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { PostCard } from '@/components/Social';
import { T } from '@/components/Text';
import { clock, ddmm, duration, km, num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'Atividades' | 'Galeria' | 'Mais';

export default function PerfilUsuario() {
  const t = useTheme();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const u = useUser(id);
  const follow = useFollow(id);
  const msg = useMessageTo();
  const [tab, setTab] = useState<Tab>('Atividades');
  const [menu, setMenu] = useState(false);
  if (u.isLoading) return <Screen><Loading /></Screen>;
  if (u.isError && !u.data) return <Screen><ErrorState error={u.error} onRetry={() => u.refetch()} /></Screen>;
  const p = u.data!;
  if (p.isMe) return <Redirect href="/perfil" />;
  const first = p.name.split(' ')[0];
  const mods = p.modalities.map((m) => ACTIVITY[m]?.label ?? m).slice(0, 2).join(' · ');
  const toggleFollow = () => follow.mutate(p.isFollowing, { onSuccess: () => toast(p.isFollowing ? `Você deixou de seguir ${first}.` : `Agora você segue ${first}.`), onError: (e) => toast(e.message, 'error') });

  return (
    <Screen refreshing={u.isRefetching} onRefresh={() => u.refetch()} gap={16}>
      <Row gap={6}>
        <IconButton name="chev-l" label="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))} />
        <View style={{ flex: 1 }} />
        <IconButton name="bell" label={`Avisar quando ${first} publicar`} onPress={() => toast('Avisos de publicação chegam com as notificações push, ainda não ligadas.')} />
        <IconButton name="share" label="Compartilhar perfil" onPress={() => Share.share({ message: `${p.name} no StayOn: @${p.username}` }).catch(() => {})} />
        <IconButton name="more" label="Mais opções" onPress={() => setMenu(true)} />
      </Row>
      <Row gap={12}>
        <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={60} ring={1} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 26 }} numberOfLines={1} adjustsFontSizeToFit>{p.name}</T>
          <T style={{ fontSize: 13 }} tone="muted">@{p.username}{p.city ? ` · ${p.city}` : ''}</T>
          <Row gap={6} wrap>
            {p.level ? <Badge text={p.level} gradient={brand.ouro} /> : null}
            {mods ? <Badge text={mods} /> : null}
          </Row>
        </View>
      </Row>
      {p.bio ? <T v="bodyS">{p.bio}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {([[p.counts.activities, 'Atividades'], [p.counts.followers, 'Seguidores'], [p.counts.following, 'Seguindo']] as const).map(([v, l], i) => (
          <View key={l} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            {i ? <View style={{ width: 1, height: 28, backgroundColor: t.borderStrong }} /> : null}
            <View style={{ flex: 1, alignItems: 'center', gap: 1 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22 }}>{num(v)}</T>
              <T style={{ fontSize: 12 }} tone="muted">{l}</T>
            </View>
          </View>
        ))}
      </View>
      <Row gap={8}>
        <Button title={p.isFollowing ? 'Seguindo' : 'Seguir'} kind={p.isFollowing ? 'ghost' : 'primary'} icon={p.isFollowing ? 'check' : 'plus'} size="m" full loading={follow.isPending} onPress={toggleFollow} />
        <Button title="Mensagem" kind="outline" icon="comment" size="m" full onPress={() => msg(id)} />
      </Row>
      {p.mutual.length ? (
        <Row gap={8}>
          <Row gap={0}>{p.mutual.map((m, i) => <View key={m.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 13, borderWidth: 2, borderColor: t.bg }}><Avatar initials={m.initials} url={m.avatarUrl} tone={m.avatarTone} size={22} /></View>)}</Row>
          <T style={{ fontSize: 12, flex: 1 }} tone="text2">
            {p.mutual.map((m) => m.name.split(' ')[0]).join(', ')}{p.mutualCount > p.mutual.length ? ` e mais ${p.mutualCount - p.mutual.length} que você segue` : ' também seguem'}
          </T>
        </Row>
      ) : null}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginHorizontal: -20, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: t.borderStrong }}>
        {(['Atividades', 'Galeria', 'Mais'] as Tab[]).map((k) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: tab === k ? brand.ouroDeep : 'transparent', marginBottom: -1 }}>
            <T style={{ fontSize: 15, fontFamily: tab === k ? fonts.bold : fonts.medium, color: tab === k ? t.text : t.muted }}>{k}</T>
          </Pressable>
        ))}
      </View>
      {p.private ? (
        <EmptyHero icon="lock" title="PERFIL SÓ PARA SEGUIDORES" sub={`Siga ${first} para ver as atividades e as fotos.`} />
      ) : tab === 'Atividades' ? <Atividades id={id} /> : tab === 'Galeria' ? <Galeria id={id} /> : <Mais p={p} />}
      <Sheet visible={menu} onClose={() => setMenu(false)} title={p.name}>
        {p.isFollowing ? <SheetOption icon="users" title="Deixar de seguir" danger onPress={() => { setMenu(false); toggleFollow(); }} /> : <SheetOption icon="plus" title="Seguir" onPress={() => { setMenu(false); toggleFollow(); }} />}
        <SheetOption icon="comment" title="Enviar mensagem" onPress={() => { setMenu(false); msg(id); }} />
      </Sheet>
    </Screen>
  );
}

function Atividades({ id }: { id: number }) {
  const q = useUserPosts(id);
  if (q.isLoading) return <Loading />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const posts = q.data ?? [];
  return posts.length ? <>{posts.map((p) => <PostCard key={p.id} post={p} hideAuthor />)}</> : <EmptyHero icon="run" title="NENHUMA ATIVIDADE" sub="As atividades publicadas aparecem aqui." />;
}

function Galeria({ id }: { id: number }) {
  const t = useTheme();
  const q = useUserMedia(id);
  const [f, setF] = useState<'all' | 'image' | 'video'>('all');
  if (q.isLoading) return <Loading />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const items = (q.data ?? []).filter((m) => f === 'all' || (f === 'video' ? m.type === 'video' : m.type !== 'video'));
  return (
    <>
      <Row gap={8}>
        <Chip label="Tudo" on={f === 'all'} onPress={() => setF('all')} />
        <Chip label="Fotos" icon="image" on={f === 'image'} onPress={() => setF('image')} />
        <Chip label="Vídeos" icon="video" on={f === 'video'} onPress={() => setF('video')} />
      </Row>
      {items.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginHorizontal: -20 }}>
          {items.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={m.type === 'video' ? 'Vídeo' : 'Foto'} onPress={() => router.push(`/comentarios/${m.postId}`)} style={{ width: '32.8%', aspectRatio: 1 }}>
              {m.type === 'video' ? (
                <View style={{ flex: 1, backgroundColor: t.placeholder, alignItems: 'center', justifyContent: 'center' }}><Icon name="video" size={22} color={t.muted} /></View>
              ) : <Image source={{ uri: fileUrl(m.url)! }} style={{ flex: 1 }} contentFit="cover" />}
            </Pressable>
          ))}
        </View>
      ) : <EmptyHero icon="image" title="SEM FOTOS AINDA" sub="Fotos e vídeos dos treinos aparecem aqui." />}
    </>
  );
}

function Mais({ p }: { p: PublicProfile }) {
  const t = useTheme();
  const s = useUserSummary(p.id);
  if (s.isLoading) return <Loading />;
  if (s.isError && !s.data) return <ErrorState error={s.error} onRetry={() => s.refetch()} />;
  const d = s.data!;
  return (
    <>
      <Hero radius={22} pad={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Ring size={64} frac={1} track={brand.cacauLine} stroke={12} label={`${d.weekStreak.current} semanas seguidas`}>
          <T style={{ fontFamily: fonts.display, fontSize: 22, color: brand.creme }}>{d.weekStreak.current}</T>
        </Ring>
        <View style={{ flex: 1, gap: 3 }}>
          <T style={{ fontSize: 11, fontFamily: fonts.bold, letterSpacing: 0.7, color: brand.heroAccent }}>SEMANAS SEGUIDAS ON</T>
          <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 21, color: brand.creme }}>{d.weekStreak.current} {d.weekStreak.current === 1 ? 'SEMANA' : 'SEMANAS'} SEM DESLIGAR</T>
          <T style={{ fontSize: 12, color: brand.heroMuted }}>Recorde: {d.weekStreak.best}</T>
        </View>
      </Hero>
      <Card pad={16} gap={12}>
        <H2 right={<T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="muted">{ddmm(d.weekStart)}–{ddmm(d.weekEnd)}</T>}>Esta semana</H2>
        {d.week.length ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {d.week.slice(0, 3).map((w) => <WeekTile key={w.type} w={w} />)}
          </View>
        ) : <T v="bodyS" tone="muted">Nenhum treino nesta semana ainda.</T>}
      </Card>
      {d.trophies.length ? (
        <Card pad={16} gap={12}>
          <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="muted">{d.trophies.length}</T>}>Troféus</H2>
          <Row gap={4}>
            {d.trophies.slice(0, 4).map((a) => (
              <View key={a.code} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <Medal size={56} icon={a.icon as IconName} label={a.title} />
                <T style={{ fontSize: 11, fontFamily: fonts.semibold, textAlign: 'center' }}>{a.title}</T>
              </View>
            ))}
          </Row>
        </Card>
      ) : null}
      <RecordsCard r={d.records} />
      {d.year.length ? (
        <Card pad={16} gap={4}>
          <H2>{`Em ${d.weekStart.slice(0, 4)}`}</H2>
          {d.year.map((y) => (
            <Row key={y.type} gap={8} style={{ minHeight: 36, borderBottomWidth: 1, borderBottomColor: t.divider }}>
              <T style={{ flex: 1, fontSize: 14 }} tone="text2">{ACTIVITY[y.type]?.label ?? y.type}</T>
              <T style={{ fontFamily: fonts.displayBold, fontSize: 18 }}>{y.dist ? `${km(y.dist, 0)} km` : `${y.n} ${y.n === 1 ? 'treino' : 'treinos'}`}</T>
            </Row>
          ))}
          <Row gap={8} style={{ minHeight: 36 }}>
            <T style={{ flex: 1, fontSize: 14 }} tone="text2">Tempo em movimento</T>
            <T style={{ fontFamily: fonts.displayBold, fontSize: 18 }}>{Math.round(d.year.reduce((a, y) => a + y.dur, 0) / 3600)} h</T>
          </Row>
        </Card>
      ) : null}
    </>
  );
}

function WeekTile({ w }: { w: UserSummary['week'][number] }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4, padding: 12, borderRadius: 16, backgroundColor: t.surfaceSunk }}>
      <Icon name={ACTIVITY[w.type]?.icon ?? 'plus'} size={18} color={t.text} />
      <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{ACTIVITY[w.type]?.label ?? w.type}</T>
      <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 21 }} numberOfLines={1}>{w.dist ? `${km(w.dist, 0)} km` : String(w.n)}</T>
      <T style={{ fontSize: 11 }} tone="muted">{w.n} · {duration(w.dur)}</T>
    </View>
  );
}

function RecordsCard({ r }: { r: UserSummary['records'] }) {
  const t = useTheme();
  const rows: [string, string][] = [];
  if (r.k5) rows.push(['5 km', clock(r.k5.time)]);
  if (r.k10) rows.push(['10 km', clock(r.k10.time)]);
  if (r.half) rows.push(['Meia maratona', clock(r.half.time)]);
  if (r.longest) rows.push(['Maior distância', `${km(r.longest.m, 1)} km`]);
  if (!rows.length) return null;
  return (
    <Card pad={16} gap={4}>
      <H2>Recordes</H2>
      {rows.map(([n, v]) => (
        <Row key={n} gap={8} style={{ minHeight: 36, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <T style={{ flex: 1, fontSize: 14 }}>{n}</T>
          <T style={{ fontFamily: fonts.displayBold, fontSize: 18 }}>{v}</T>
        </Row>
      ))}
    </Card>
  );
}
