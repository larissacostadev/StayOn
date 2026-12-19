import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { useAddComment, useComments, useDeleteComment, useEditComment, useMe, usePost } from '@/api/hooks';
import type { Comment } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button, IconButton } from '@/components/Button';
import { EmptyHero, ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Label, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { ago, km, pace } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Comentarios() {
  const t = useTheme();
  const toast = useToast();
  const postId = Number(useLocalSearchParams<{ id: string }>().id);
  const post = usePost(postId);
  const list = useComments(postId);
  const me = useMe();
  const add = useAddComment(postId);
  const edit = useEditComment(postId);
  const del = useDeleteComment(postId);
  const [text, setText] = useState('');
  const [menu, setMenu] = useState<Comment | null>(null);
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);
  const input = useRef<TextInputInstance>(null);

  const send = () => {
    const body = text.trim();
    if (!body) return;
    add.mutate(body, { onSuccess: () => setText(''), onError: (e) => toast(e.message, 'error') });
  };
  const saveEdit = () => {
    if (!editing || !editing.body.trim()) return;
    edit.mutate({ id: editing.id, body: editing.body.trim() }, { onSuccess: () => { setEditing(null); toast('Comentário editado.'); }, onError: (e) => toast(e.message, 'error') });
  };
  const remove = (c: Comment) => {
    setMenu(null);
    Alert.alert('Apagar comentário?', 'Não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => del.mutate(c.id, { onSuccess: () => toast('Comentário apagado.'), onError: (e) => toast(e.message, 'error') }) },
    ]);
  };
  const p = post.data;
  const a = p?.activity;
  const summary = p ? [p.author.name, a?.distanceM ? `${km(a.distanceM)} km` : null, a?.paceSPerKm ? `${pace(a.paceSPerKm)}/km` : null].filter(Boolean).join(' · ') : '';
  const myAvatar = me.data?.profile;

  return (
    <Screen bottom={
      <Row gap={8}>
        {myAvatar ? <Avatar initials={myAvatar.initials} url={myAvatar.avatarUrl} tone={myAvatar.avatarTone} size={40} /> : null}
        <TextInput ref={input} value={text} onChangeText={setText} placeholder="Escreva um comentário" placeholderTextColor={t.faint} accessibilityLabel="Comentário" multiline maxLength={500}
          style={{ flex: 1, minHeight: 50, maxHeight: 120, borderRadius: 25, backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, fontFamily: fonts.body, fontSize: 15, color: t.text }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Enviar comentário" disabled={!text.trim() || add.isPending} onPress={send} style={{ opacity: text.trim() ? 1 : 0.5 }}>
          <GradientBox style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}><Icon name="nav" size={22} /></GradientBox>
        </Pressable>
      </Row>
    }>
      <TopBar title="COMENTÁRIOS" />
      {p ? (
        <Pressable accessibilityRole="link" onPress={() => router.push(p.mine ? '/perfil' : `/usuario/${p.author.id}`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
          <Avatar initials={p.author.initials} url={p.author.avatarUrl} tone={p.author.avatarTone} size={40} />
          <View style={{ flex: 1, gap: 1 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 14 }} numberOfLines={1}>{p.title || p.achievement?.title || 'Publicação'}</T>
            <T style={{ fontSize: 12 }} tone="muted" numberOfLines={1}>{summary}</T>
          </View>
          <Icon name="chev-r" size={18} color={t.text} />
        </Pressable>
      ) : null}
      {list.isLoading ? <Loading /> : (list.isError && !list.data) ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data?.length ? (
        <View style={{ gap: 2 }}>
          {list.data.map((c) => editing?.id === c.id ? (
            <Card key={c.id} pad={16} gap={12}>
              <Label>EDITANDO SEU COMENTÁRIO</Label>
              <TextInput value={editing.body} onChangeText={(v) => setEditing({ id: c.id, body: v })} multiline autoFocus maxLength={500} accessibilityLabel="Editar comentário"
                style={{ minHeight: 70, borderRadius: 16, backgroundColor: t.surfaceSunk, borderWidth: 2, borderColor: brand.accent, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: t.text, textAlignVertical: 'top' }} />
              <Row gap={8} style={{ justifyContent: 'flex-end' }}>
                <Button title="Cancelar" kind="ghost" size="m" onPress={() => setEditing(null)} />
                <Button title="Salvar" size="m" loading={edit.isPending} disabled={!editing.body.trim()} onPress={saveEdit} />
              </Row>
            </Card>
          ) : (
            <View key={c.id} style={[{ flexDirection: 'row', gap: 10 }, c.mine ? { backgroundColor: t.surface2, borderRadius: 18, padding: 10 } : { paddingVertical: 10 }]}>
              <Pressable onPress={() => router.push(c.mine ? '/perfil' : `/usuario/${c.author.id}`)}><Avatar initials={c.author.initials} url={c.author.avatarUrl} tone={c.author.avatarTone} size={36} /></Pressable>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Row gap={6}>
                  <T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{c.mine ? 'Você' : c.author.name}</T>
                  <T style={{ fontSize: 12 }} tone="muted">{ago(c.createdAt)}{c.edited ? ' · editado' : ''}</T>
                  <View style={{ flex: 1 }} />
                  {c.mine ? <IconButton name="more" label="Opções do comentário" size={36} bordered={false} bg="transparent" onPress={() => setMenu(c)} /> : null}
                </Row>
                <T style={{ fontSize: 15, lineHeight: 22 }}>{c.body}</T>
                {!c.mine ? (
                  <Pressable accessibilityRole="button" onPress={() => { setText(`@${c.author.username} `); input.current?.focus(); }} hitSlop={6}>
                    <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Responder</T>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : <EmptyHero icon="comment" title="SEM COMENTÁRIOS AINDA" sub="Seja a primeira pessoa a comentar." />}
      <Sheet visible={!!menu} onClose={() => setMenu(null)}>
        <SheetOption icon="edit" title="Editar comentário" onPress={() => { setEditing({ id: menu!.id, body: menu!.body }); setMenu(null); }} />
        <SheetOption icon="plan" title="Copiar texto" onPress={() => { Clipboard.setStringAsync(menu!.body).then(() => toast('Texto copiado.')); setMenu(null); }} />
        <SheetOption icon="trash" title="Apagar comentário" danger onPress={() => remove(menu!)} />
        <Button title="Cancelar" kind="ghost" full style={{ marginTop: 6 }} onPress={() => setMenu(null)} />
      </Sheet>
    </Screen>
  );
}
