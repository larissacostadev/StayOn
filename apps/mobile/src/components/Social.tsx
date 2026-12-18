import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { fileUrl } from '@/api/client';
import { useDeletePost, useToggleLike } from '@/api/hooks';
import type { Post } from '@/api/types';
import { clock, km, num, pace, when } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from './Avatar';
import { IconButton } from './Button';
import { RouteMap } from './Charts';
import { Sheet, SheetOption, useToast } from './Feedback';
import { Medal } from './Gamification';
import { ACTIVITY, Icon, type IconName } from './Icon';
import { Badge, Card, GradientBox, Row, Stat } from './Layout';
import { T } from './Text';

/** Three key numbers for an activity, by type (run: distance/pace/time; bike: speed; gym: duration/sets/volume). */
export function activityStats(a: NonNullable<Post['activity']>): [string, string, string?][] {
  if (a.type === 'gym' || a.type === 'functional' || a.type === 'hyrox') {
    return [[a.durationS >= 3600 ? `${Math.floor(a.durationS / 3600)}h${String(Math.round((a.durationS % 3600) / 60)).padStart(2, '0')}` : `${Math.round(a.durationS / 60)}`, 'DURAÇÃO', a.durationS >= 3600 ? '' : ' min'],
      [a.setsCount != null ? String(a.setsCount) : '—', 'SÉRIES'], [a.volumeKg != null ? num(a.volumeKg) : num(a.calories), a.volumeKg != null ? 'VOLUME' : 'KCAL', a.volumeKg != null ? ' kg' : '']];
  }
  if (a.type === 'bike') return [[km(a.distanceM, 1), 'DISTÂNCIA', ' km'], [num(a.speedKmh, 1), 'VELOC. MÉD.', ' km/h'], [a.elevationGainM != null ? `+${num(a.elevationGainM)}` : clock(a.durationS), a.elevationGainM != null ? 'ELEVAÇÃO' : 'TEMPO', a.elevationGainM != null ? ' m' : '']];
  if (a.distanceM) return [[km(a.distanceM), 'DISTÂNCIA', ' km'], [pace(a.paceSPerKm), 'PACE', '/km'], [clock(a.durationS), 'TEMPO']];
  return [[clock(a.durationS), 'TEMPO'], [num(a.calories), 'KCAL'], [num(a.avgHr), 'BPM']];
}

export function Stats3({ items, size = 24, color, labelColor }: { items: [string, string, string?][]; size?: number; color?: string; labelColor?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {items.map(([v, l, u], i) => <View key={i} style={{ flex: 1, minWidth: 0 }}><Stat value={v} label={l} unit={u} size={size} color={color} labelColor={labelColor} /></View>)}
    </View>
  );
}

export function PostActions({ post, compact }: { post: Post; compact?: boolean }) {
  const t = useTheme();
  const like = useToggleLike();
  const kud = (
    <View style={{ height: 40, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="flame" size={18} color="#2A1720" />
      <T style={{ fontFamily: fonts.bold, fontSize: 14, color: post.liked ? '#2A1720' : t.text }}>Tá on · {post.likes}</T>
    </View>
  );
  return (
    <Row gap={4}>
      <Pressable accessibilityRole="button" accessibilityLabel={post.liked ? 'Remover Tá on' : 'Dar Tá on'} accessibilityState={{ selected: post.liked }}
        onPress={() => like.mutate({ id: post.id, liked: post.liked })} style={{ borderRadius: 999, overflow: 'hidden', backgroundColor: post.liked ? undefined : t.surface2 }}>
        {post.liked ? <GradientBox>{kud}</GradientBox> : <View>{kud}</View>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${post.comments} comentários`} onPress={() => router.push(`/comentarios/${post.id}`)}
        style={{ height: 40, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="comment" size={18} color={t.text} />
        <T style={{ fontFamily: fonts.semibold, fontSize: 14 }}>{post.comments}</T>
      </Pressable>
      <View style={{ flex: 1 }} />
      {!compact && post.activity && post.mine ? <IconButton name="share" label="Compartilhar nos stories" bordered={false} bg="transparent" onPress={() => router.push(`/compartilhar/${post.activity!.id}`)} /> : null}
    </Row>
  );
}

/** Photo, or a video tile that opens the video in the system player. */
function MediaTile({ m, style }: { m: Post['media'][number]; style: { width?: '100%'; flex?: number; aspectRatio: number; borderRadius: number } }) {
  const t = useTheme();
  const uri = fileUrl(m.url)!;
  if (m.type === 'video') {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Assistir vídeo do treino" onPress={() => Linking.openURL(uri)}
        style={[style, { backgroundColor: '#311A29', alignItems: 'center', justifyContent: 'center' }]}>
        <GradientBox style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}><Icon name="play" size={24} /></GradientBox>
      </Pressable>
    );
  }
  return <Image source={{ uri }} style={[style, { backgroundColor: t.placeholder }]} contentFit="cover" accessibilityLabel="Foto do treino" />;
}

/** Swipeable carousel of the post's photos and videos, one per page, with dots and a "2/4" counter. */
function MediaCarousel({ media }: { media: Post['media'] }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  if (media.length === 1) return <MediaTile m={media[0]} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: 22 }} />;
  return (
    <View style={{ gap: 10 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ borderRadius: 22, overflow: 'hidden' }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} accessibilityLabel={`Fotos do treino, ${media.length} itens`}
          onMomentumScrollEnd={(e) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w))}
          onScroll={(e) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w))} scrollEventThrottle={32}>
          {media.map((m) => <View key={m.id} style={{ width: w || 1 }}><MediaTile m={m} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: 0 }} /></View>)}
        </ScrollView>
        <View style={{ position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(42,23,32,0.6)' }}>
          <T style={{ fontFamily: fonts.medium, fontSize: 12, color: '#FFFFFF' }}>{`${i + 1}/${media.length}`}</T>
        </View>
      </View>
      <Row gap={6} style={{ justifyContent: 'center' }}>
        {media.map((m, k) => <View key={m.id} style={{ width: k === i ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: k === i ? brand.brasaSolid : t.track }} />)}
      </Row>
    </View>
  );
}

export function PostCard({ post, hideAuthor }: { post: Post; hideAuthor?: boolean }) {
  const t = useTheme();
  const toast = useToast();
  const del = useDeletePost();
  const [menu, setMenu] = useState(false);
  const a = post.activity;
  const meta = [when(post.createdAt), a?.place || (a ? undefined : post.kind === 'achievement' ? 'Conquista' : undefined)].filter(Boolean).join(' · ');
  const showMap = a && (a.type === 'run' || a.type === 'walk' || a.type === 'bike') && !post.media.length && (a.route?.length ?? 0) > 1;
  const confirmDelete = () => {
    setMenu(false);
    Alert.alert('Excluir publicação?', 'Ela sai do feed e do seu perfil. Não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => del.mutate(post.id, { onSuccess: () => toast('Publicação excluída.'), onError: (e) => toast(e.message, 'error') }) },
    ]);
  };
  return (
    <Card pad={20} gap={14}>
      {!hideAuthor && (
        <Row gap={12}>
          <Pressable accessibilityRole="link" accessibilityLabel={`Perfil de ${post.author.name}`} onPress={() => router.push(post.mine ? '/perfil' : `/usuario/${post.author.id}`)}>
            <Avatar initials={post.author.initials} url={post.author.avatarUrl} tone={post.author.avatarTone} size={42} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Row gap={8}>
              <Pressable onPress={() => router.push(post.mine ? '/perfil' : `/usuario/${post.author.id}`)}><T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{post.author.name}</T></Pressable>
              {post.author.level ? <Badge text={post.author.level} /> : null}
            </Row>
            <T v="caption" tone="muted" numberOfLines={1}>{meta}</T>
          </View>
          {post.mine ? <IconButton name="more" label="Opções da publicação" bordered={false} bg="transparent" onPress={() => setMenu(true)} /> : null}
        </Row>
      )}
      {post.kind === 'achievement' && post.achievement ? (
        <Row gap={16}>
          <Medal icon={post.achievement.icon as IconName} label={post.achievement.title} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="h2">{post.achievement.title}</T>
            <T v="bodyS" tone="text2">{post.body}</T>
          </View>
        </Row>
      ) : (
        <>
          {post.title ? (
            <View style={{ gap: 2 }}>
              <T v="h2" style={{ fontSize: 22 }}>{post.title}</T>
              {hideAuthor && meta ? <T v="caption" tone="muted" numberOfLines={1}>{[meta, a ? ACTIVITY[a.type]?.label.toLowerCase() : null].filter(Boolean).join(' · ')}</T> : null}
            </View>
          ) : null}
          {post.body ? <T v="body" style={{ fontSize: 15 }}>{post.body}</T> : null}
          {post.media.length > 0 && <MediaCarousel media={post.media} />}
          {a ? <Stats3 items={activityStats(a)} /> : null}
          {showMap ? <View style={{ marginHorizontal: -20 }}><RouteMap height={170} radius={0} points={a?.route?.map(([lat, lng]) => ({ lat, lng }))} label={`Mapa de ${post.title}`} /></View> : null}
          {a?.completion && a.completion.done < a.completion.total ? (
            <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: t.surface2 }}>
              <T style={{ fontFamily: fonts.medium, fontSize: 13, color: t.text2 }}>{`Treino parcial · ${a.completion.done} de ${a.completion.total} exercícios`}</T>
            </View>
          ) : null}
          {a?.isPr && a.prLabel ? (
            <GradientBox style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="trophy" size={16} color="#2A1720" />
              <T style={{ fontFamily: fonts.bold, fontSize: 13, color: '#2A1720' }}>Novo recorde: {a.prLabel}</T>
            </GradientBox>
          ) : null}
        </>
      )}
      <PostActions post={post} />
      <Sheet visible={menu} onClose={() => setMenu(false)} title="Sua publicação">
        <SheetOption icon="edit" title="Editar publicação" sub="Título, texto e fotos" onPress={() => { setMenu(false); router.push(`/post/${post.id}`); }} />
        {a ? <SheetOption icon="share" title="Compartilhar nos stories" onPress={() => { setMenu(false); router.push(`/compartilhar/${a.id}`); }} /> : null}
        <SheetOption icon="trash" title="Excluir publicação" danger onPress={confirmDelete} />
      </Sheet>
    </Card>
  );
}

