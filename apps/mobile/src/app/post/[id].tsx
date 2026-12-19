import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { fileUrl } from '@/api/client';
import { useDeletePost, useEditPost, usePost } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Card, Screen, TopBar } from '@/components/Layout';
import { MediaPicker, type MediaItem } from '@/components/MediaPicker';
import { Stats3, activityStats } from '@/components/Social';
import { T } from '@/components/Text';

/** Edit your own post: title, text and photos/videos (add or remove). */
export default function EditarPost() {
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = usePost(id);
  const edit = useEditPost(id);
  const del = useDeletePost();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);
  useEffect(() => {
    if (!q.data) return;
    setTitle(q.data.title); setBody(q.data.body);
    setMedia(q.data.media.map((m) => ({ key: `e${m.id}`, existingId: m.id, uri: fileUrl(m.url)!, type: m.type === 'video' ? 'video' : 'image' })));
  }, [q.data]);

  if (q.isLoading) return <Screen><TopBar title="EDITAR PUBLICAÇÃO" /><Loading /></Screen>;
  if (q.isError && !q.data) return <Screen><TopBar title="EDITAR PUBLICAÇÃO" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const p = q.data!;
  if (!p.mine) return <Screen><TopBar title="EDITAR PUBLICAÇÃO" /><T v="body" tone="muted">Só quem publicou pode editar.</T></Screen>;

  const save = () => {
    const removeMediaIds = p.media.filter((m) => !media.some((x) => x.existingId === m.id)).map((m) => m.id);
    edit.mutate({ title: title.trim(), body: body.trim(), removeMediaIds, media: media.filter((m) => m.picked).map((m) => m.picked!) }, {
      onSuccess: () => { toast('Publicação atualizada.'); router.back(); },
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const remove = () => Alert.alert('Excluir publicação?', 'Ela sai do feed e do seu perfil. Não dá para desfazer.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: () => del.mutate(id, { onSuccess: () => { toast('Publicação excluída.'); router.back(); }, onError: (e) => toast(e.message, 'error') }) },
  ]);

  return (
    <Screen bottom={<Button title="Salvar alterações" icon="check" full loading={edit.isPending} onPress={save} />}>
      <TopBar title="EDITAR PUBLICAÇÃO" />
      {p.activity ? <Card gap={14}><Stats3 items={activityStats(p.activity)} /></Card> : null}
      <MediaPicker items={media} onChange={setMedia} />
      <Field label="Título" value={title} onChangeText={setTitle} maxLength={80} />
      <Field label="Texto" value={body} onChangeText={setBody} multiline maxLength={2000} />
      <Button title="Excluir publicação" kind="danger" icon="trash" full onPress={remove} />
    </Screen>
  );
}
