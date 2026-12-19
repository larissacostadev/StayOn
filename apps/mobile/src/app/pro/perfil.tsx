import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useUpdateProfile, useUploadAvatar } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Label, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { fromLibrary } from '@/lib/media';
import { useProStep } from '@/lib/pro';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function PerfilPublico() {
  const t = useTheme();
  const toast = useToast();
  const { me, pp, submit, saving } = useProStep();
  const upd = useUpdateProfile();
  const upload = useUploadAvatar();
  const p = me.data?.profile;
  const [name, setName] = useState('');
  const [years, setYears] = useState('');
  const [about, setAbout] = useState('');
  useEffect(() => { if (p) { setName(p.displayName); setYears(pp.years != null ? String(pp.years) : ''); setAbout(pp.about ?? p.bio ?? ''); } }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const photo = async () => { const [m] = await fromLibrary(['images'], { square: true }); if (m) upload.mutate(m, { onError: (e) => toast(e.message, 'error') }); };
  const next = async () => {
    if (name.trim().length < 2) return toast('Digite o nome de exibição.', 'error');
    try { await upd.mutateAsync({ displayName: name.trim(), bio: about.trim().slice(0, 150) }); } catch (e) { return toast((e as Error).message, 'error'); }
    submit({ years: Number(years) || 0, about: about.trim() }, () => router.push('/pro/servicos'));
  };
  const specs = (pp.specialties ?? []).slice(0, 3);
  const fmt = { online: 'Online', presencial: 'Presencial', ambos: 'Online e presencial' }[pp.format ?? 'ambos'];
  return (
    <OB step={4} total={7} footer={<Button title="Continuar" full loading={saving || upd.isPending} onPress={next} />}>
      <Title sub="É a sua vitrine dentro do StayOn.">SEU PERFIL PÚBLICO</Title>
      <Row gap={14}>
        <Pressable accessibilityRole="button" accessibilityLabel="Escolher foto de perfil" accessibilityState={{ busy: upload.isPending }} disabled={upload.isPending} onPress={photo}>
          {p?.avatarUrl ? <Avatar initials={p.initials} url={p.avatarUrl} size={96} /> : (
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: t.placeholder, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Icon name="camera" size={22} color={t.muted} /><T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="muted">Sua foto</T>
            </View>
          )}
          {upload.isPending ? <View style={{ position: 'absolute', top: 0, left: 0, width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(32,13,6,0.35)', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#FFFFFF" /></View> : null}
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Foto de perfil</T>
          <T v="caption" tone="text2">Rosto visível, de preferência treinando. Perfis com foto recebem mais contatos.</T>
        </View>
      </Row>
      <Field label="Nome de exibição" value={name} onChangeText={setName} />
      <Field label="Anos de experiência" value={years} onChangeText={(v) => setYears(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" />
      <View style={{ gap: 6 }}>
        <Field label="Sobre você" value={about} onChangeText={setAbout} multiline maxLength={300} />
        <T style={{ fontSize: 12, textAlign: 'right' }} tone="muted">{about.length} de 300 caracteres</T>
      </View>
      <View style={{ gap: 10, padding: 16, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
        <Label>ASSIM OS CLIENTES TE VEEM</Label>
        <Row gap={12}>
          {p ? <Avatar initials={p.initials} url={p.avatarUrl} tone={p.avatarTone} size={52} /> : null}
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{name || 'Seu nome'}</T>
            <T v="caption" tone="muted">{[p?.proTitle ?? 'Profissional', pp.city].filter(Boolean).join(' · ')}</T>
          </View>
        </Row>
        {specs.length ? <Row gap={6} wrap>{specs.map((s) => <View key={s} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.surface2 }}><T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{s}</T></View>)}</Row> : null}
        <T v="caption" tone="text2">{fmt}{pp.slots != null ? ` · ${pp.slots} vagas` : ''}</T>
      </View>
    </OB>
  );
}
