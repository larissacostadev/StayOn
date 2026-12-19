import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ApiError } from '@/api/client';
import { useMe, useUpdatePersonal } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Field, Segmented } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brDate, isoFromBr } from '@/lib/format';
import { fonts } from '@/theme/tokens';

type Sex = 'Feminino' | 'Masculino' | 'Não dizer';
const maskDate = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};
const maskCep = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');

export default function DadosPessoais() {
  const toast = useToast();
  const me = useMe();
  const save = useUpdatePersonal();
  const [f, setF] = useState({ fullName: '', email: '', phone: '', birth: '', height: '', cep: '', number: '', street: '', complement: '', city: '' });
  const [sex, setSex] = useState<Sex>('Não dizer');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const p = me.data?.profile;
  useEffect(() => {
    if (!p) return;
    setF({ fullName: p.fullName ?? '', email: p.email, phone: p.phone ?? '', birth: brDate(p.birthDate), height: p.heightCm ? String(p.heightCm) : '',
      cep: p.address.cep ?? '', number: p.address.number ?? '', street: p.address.street ?? '', complement: p.address.complement ?? '', city: p.address.city ?? '' });
    setSex((p.sex as Sex) ?? 'Não dizer');
  }, [p]);
  if (me.isLoading) return <Screen><TopBar title="DADOS PESSOAIS" /><Loading /></Screen>;
  if (me.isError && !me.data) return <Screen><TopBar title="DADOS PESSOAIS" /><ErrorState error={me.error} onRetry={() => me.refetch()} /></Screen>;
  const set = (k: keyof typeof f, mask?: (v: string) => string) => (v: string) => setF((o) => ({ ...o, [k]: mask ? mask(v) : v }));

  const submit = () => {
    const e: Record<string, string> = {};
    if (f.fullName.trim().length < 3) e.fullName = 'Digite o nome completo';
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'E-mail inválido';
    const birth = f.birth ? isoFromBr(f.birth) : null;
    if (f.birth && !birth) e.birth = 'Use DD/MM/AAAA';
    const h = f.height ? Number(f.height) : null;
    if (h != null && (!Number.isFinite(h) || h < 100 || h > 250)) e.height = 'Entre 100 e 250 cm';
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate({
      fullName: f.fullName.trim(), email: f.email.trim(), phone: f.phone.trim() || null, birthDate: birth, sex, heightCm: h,
      address: { cep: f.cep, number: f.number.trim(), street: f.street.trim(), complement: f.complement.trim(), city: f.city.trim() },
    }, {
      onSuccess: () => { toast('Dados salvos.'); router.back(); },
      onError: (err) => {
        if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.path ?? '', d.message])));
        toast(err.message, 'error');
      },
    });
  };

  return (
    <Screen bottom={<Button title="Salvar dados" icon="check" full loading={save.isPending} onPress={submit} />}>
      <TopBar title="DADOS PESSOAIS" />
      <T v="bodyS" tone="text2">Só você vê estas informações. O seu profissional vê altura, peso e nascimento.</T>
      <Field label="Nome completo" value={f.fullName} onChangeText={set('fullName')} error={errors.fullName} textContentType="name" />
      <Field label="E-mail" value={f.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <Field label="Celular" value={f.phone} onChangeText={set('phone', maskPhone)} hint="Usado para recuperar a conta" keyboardType="phone-pad" textContentType="telephoneNumber" />
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field label="Nascimento" value={f.birth} onChangeText={set('birth', maskDate)} placeholder="DD/MM/AAAA" keyboardType="number-pad" error={errors.birth} containerStyle={{ flex: 1 }} />
        <Field label="Altura (cm)" value={f.height} onChangeText={set('height', (v) => v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" error={errors.height} containerStyle={{ flex: 1 }} />
      </Row>
      <View style={{ gap: 6 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Sexo para cálculos de saúde</T>
        <Segmented items={[{ key: 'Feminino', label: 'Feminino' }, { key: 'Masculino', label: 'Masculino' }, { key: 'Não dizer', label: 'Não dizer' }]} value={sex} onChange={setSex} />
      </View>
      <Card pad={16} gap={12}>
        <Row gap={12}>
          <GradientBox style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Icon name="box" size={20} /></GradientBox>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Endereço para medalhas</T>
            <T v="caption" tone="text2">Usado só para enviar as medalhas físicas dos desafios.</T>
          </View>
        </Row>
        <Row gap={10}>
          <Field label="CEP" value={f.cep} onChangeText={set('cep', maskCep)} keyboardType="number-pad" containerStyle={{ flex: 2 }} textContentType="postalCode" />
          <Field label="Número" value={f.number} onChangeText={set('number')} containerStyle={{ flex: 1 }} />
        </Row>
        <Field label="Rua" value={f.street} onChangeText={set('street')} textContentType="streetAddressLine1" />
        <Row gap={10}>
          <Field label="Complemento" value={f.complement} onChangeText={set('complement')} containerStyle={{ flex: 1 }} />
          <Field label="Cidade / UF" value={f.city} onChangeText={set('city')} containerStyle={{ flex: 1 }} />
        </Row>
      </Card>
    </Screen>
  );
}
