import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { ApiError } from '@/api/client';
import { useMe, useRemoveAvatar, useUpdateProfile, useUploadAvatar, useUsernameAvailable } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip, Field, Switch } from '@/components/Controls';
import { ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Card, Divider, GradientBox, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fromCamera, fromLibrary, type PickedMedia } from '@/lib/media';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const MODS = ['run', 'gym', 'bike', 'walk', 'functional', 'hyrox', 'swim', 'yoga'];

export default function EditarPerfil() {
  const t = useTheme();
  const toast = useToast();
  const me = useMe();
  const save = useUpdateProfile();
  const upload = useUploadAvatar();
  const removeAv = useRemoveAvatar();
  const [f, setF] = useState({ displayName: '', username: '', bio: '', city: '' });
  const [mods, setMods] = useState<string[]>([]);
  const [showLevel, setShowLevel] = useState(true);
  const [showStreak, setShowStreak] = useState(true);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [editMods, setEditMods] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const p = me.data?.profile;
  useEffect(() => {
    if (!p) return;
    setF({ displayName: p.displayName, username: p.username, bio: p.bio, city: p.city });
    setMods(p.modalities); setShowLevel(p.showLevel); setShowStreak(p.showStreak);
  }, [p]);
  const uname = f.username.trim().toLowerCase();
  const unameValid = /^[a-z0-9._]{3,24}$/.test(uname);
  const avail = useUsernameAvailable(uname, !!p && unameValid && uname !== p.username);

  if (me.isLoading) return <Screen><TopBar title="EDITAR PERFIL" /><Loading /></Screen>;
  if ((me.isError && !me.data) || !p) return <Screen><TopBar title="EDITAR PERFIL" /><ErrorState error={me.error} onRetry={() => me.refetch()} /></Screen>;

  const pickPhoto = async (src: 'camera' | 'library') => {
    setPhotoSheet(false);
    const m: PickedMedia | null = src === 'camera' ? await fromCamera('images', { square: true }) : (await fromLibrary(['images'], { square: true }))[0] ?? null;
    if (!m) return;
    upload.mutate(m, { onSuccess: () => toast('Foto atualizada.'), onError: (e) => toast(e.message, 'error') });
  };
  const removePhoto = () => {
    setPhotoSheet(false);
    Alert.alert('Remover foto?', 'Seu perfil volta a mostrar as suas iniciais.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => removeAv.mutate(undefined, { onSuccess: () => toast('Foto removida.'), onError: (e) => toast(e.message, 'error') }) },
    ]);
  };
  const submit = () => {
    const e: Record<string, string> = {};
    if (f.displayName.trim().length < 2) e.displayName = 'Nome muito curto';
    if (!unameValid) e.username = 'Use de 3 a 24 letras, números, ponto ou _';
    else if (uname !== p.username && avail.data && !avail.data.available) e.username = 'Esse nome de usuário já está em uso';
    if (f.bio.length > 150) e.bio = 'Bio com no máximo 150 caracteres';
    if (!mods.length) e.mods = 'Escolha pelo menos uma modalidade';
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate({ displayName: f.displayName.trim(), username: uname, bio: f.bio.trim(), city: f.city.trim(), modalities: mods, showLevel, showStreak }, {
      onSuccess: () => { toast('Perfil atualizado.'); router.back(); },
      onError: (err) => { if (err instanceof ApiError && err.fieldError('username')) setErrors({ username: err.fieldError('username')! }); else toast(err.message, 'error'); },
    });
  };
  const usernameRight = uname !== p.username && unameValid ? (
    avail.isFetching ? null : avail.data ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: avail.data.available ? t.okBg : t.dangerBg, marginRight: 6 }}>
        <Icon name={avail.data.available ? 'check' : 'x'} size={13} color={avail.data.available ? t.okText : t.brasaText} strokeWidth={3} />
        <T style={{ fontSize: 12, fontFamily: fonts.bold, color: avail.data.available ? t.okText : t.brasaText }}>{avail.data.available ? 'Disponível' : 'Em uso'}</T>
      </View>
    ) : null
  ) : null;

  return (
    <Screen bottom={<Button title="Salvar alterações" icon="check" full loading={save.isPending} onPress={submit} />}>
      <TopBar title="EDITAR PERFIL" />
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Alterar foto de perfil" onPress={() => setPhotoSheet(true)}>
          <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={104} ring={me.data!.week.goal ? me.data!.week.done / me.data!.week.goal : 0} />
          <GradientBox style={{ position: 'absolute', right: 2, bottom: 2, width: 38, height: 38, borderRadius: 19, borderWidth: 3, borderColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="camera" size={20} />
          </GradientBox>
          {upload.isPending || removeAv.isPending ? <View style={{ position: 'absolute', inset: 0, borderRadius: 999, backgroundColor: 'rgba(32,13,6,0.35)' }} /> : null}
        </Pressable>
        <Row gap={10}>
          <Pressable onPress={() => setPhotoSheet(true)}><T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">{p.avatarUrl ? 'Alterar foto' : 'Adicionar foto'}</T></Pressable>
          {p.avatarUrl ? <><T tone="muted">·</T><Pressable onPress={removePhoto}><T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="text2">Remover</T></Pressable></> : null}
        </Row>
      </View>
      <Field label="Nome de exibição" value={f.displayName} onChangeText={(v) => setF((o) => ({ ...o, displayName: v }))} error={errors.displayName} maxLength={40} />
      <Field label="Nome de usuário" value={f.username} onChangeText={(v) => setF((o) => ({ ...o, username: v }))} autoCapitalize="none" autoCorrect={false}
        hint={`stayon.app/@${uname || 'voce'}`} error={errors.username} right={usernameRight} />
      <View style={{ gap: 6 }}>
        <Field label="Bio" value={f.bio} onChangeText={(v) => setF((o) => ({ ...o, bio: v }))} multiline maxLength={150} error={errors.bio} />
        <T style={{ alignSelf: 'flex-end', fontSize: 12 }} tone="muted">{f.bio.length} de 150</T>
      </View>
      <Field label="Cidade" value={f.city} onChangeText={(v) => setF((o) => ({ ...o, city: v }))} maxLength={60} />
      <View style={{ gap: 8 }}>
        <Row>
          <T style={{ flex: 1, fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Modalidades no perfil</T>
          <Pressable onPress={() => setEditMods((v) => !v)} hitSlop={8}><T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="brasa">{editMods ? 'Pronto' : 'Editar'}</T></Pressable>
        </Row>
        <Row gap={8} wrap>
          {(editMods ? MODS : mods).map((m) => (
            <Chip key={m} label={ACTIVITY[m]?.label ?? m} icon={ACTIVITY[m]?.icon} on={mods.includes(m)} onPress={editMods ? () => setMods((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m])) : undefined} />
          ))}
        </Row>
        {errors.mods ? <T v="caption" tone="brasa">{errors.mods}</T> : null}
      </View>
      <Card pad={16} gap={12}>
        <Row gap={12}>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Mostrar meu nível</T>
            <T v="caption" tone="text2">Aparece ao lado do nome: {p.level}.</T>
          </View>
          <Switch value={showLevel} onChange={setShowLevel} label="Mostrar meu nível" />
        </Row>
        <Divider />
        <Row gap={12}>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Mostrar sequência de semanas</T>
            <T v="caption" tone="text2">Seus seguidores veem quantas semanas você está on.</T>
          </View>
          <Switch value={showStreak} onChange={setShowStreak} label="Mostrar sequência" />
        </Row>
      </Card>
      <Sheet visible={photoSheet} onClose={() => setPhotoSheet(false)}>
        <Row gap={12} style={{ paddingBottom: 8 }}>
          <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 23 }}>FOTO DO PERFIL</T>
            <T v="caption" tone="muted">Aparece no feed, nos comentários e para o seu personal</T>
          </View>
        </Row>
        <SheetOption icon="camera" title="Tirar foto" sub="Usa a câmera do celular" onPress={() => pickPhoto('camera')} />
        <SheetOption icon="image" title="Escolher da galeria" sub="JPG, PNG ou HEIC até 10 MB" onPress={() => pickPhoto('library')} />
        {p.avatarUrl ? <SheetOption icon="trash" title="Remover foto" sub="Volta a mostrar as suas iniciais" danger onPress={removePhoto} /> : null}
        <Button title="Cancelar" kind="ghost" full style={{ marginTop: 10 }} onPress={() => setPhotoSheet(false)} />
      </Sheet>
    </Screen>
  );
}
