import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field } from '@/components/Controls';
import { Icon } from '@/components/Icon';
import { GradientBox, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { fromCamera, fromLibrary } from '@/lib/media';
import { useProStep } from '@/lib/pro';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Registro() {
  const t = useTheme();
  const { pp, submit, saving } = useProStep();
  const nutri = pp.areas?.includes('nutri') && pp.areas.length === 1;
  const [f, setF] = useState({ number: '', uf: '', fullName: '' });
  const [doc, setDoc] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => { if (pp.registry) { setF({ number: pp.registry.number ?? '', uf: pp.registry.uf ?? '', fullName: pp.registry.fullName ?? '' }); setDoc(!!pp.registry.documentSent); } }, [pp.registry]);
  const pick = () => Alert.alert('Foto da carteira profissional', undefined, [
    { text: 'Tirar foto', onPress: async () => { if (await fromCamera('images')) setDoc(true); } },
    { text: 'Escolher da galeria', onPress: async () => { if ((await fromLibrary(['images'])).length) setDoc(true); } },
    { text: 'Cancelar', style: 'cancel' },
  ]);
  const next = () => {
    const e: Record<string, string> = {};
    if (f.number.trim().length < 4) e.number = 'Digite o número do registro';
    if (!/^[A-Za-z]{2}$/.test(f.uf.trim())) e.uf = 'UF com 2 letras';
    if (f.fullName.trim().length < 5) e.fullName = 'Nome como no registro';
    setErr(e);
    if (!Object.keys(e).length) submit({ registry: { number: f.number.trim(), uf: f.uf.trim().toUpperCase(), fullName: f.fullName.trim(), documentSent: doc } }, () => router.push('/pro/atuacao'));
  };
  return (
    <OB step={2} total={7} footer={<Button title="Continuar" full loading={saving} onPress={next} />}>
      <Title sub="É o que dá segurança para quem vai treinar com você.">SEU REGISTRO PROFISSIONAL</Title>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field label={nutri ? 'Número do CRN' : 'Número do CREF'} value={f.number} onChangeText={(v) => setF((o) => ({ ...o, number: v }))} autoCapitalize="characters" error={err.number} containerStyle={{ flex: 2 }} />
        <Field label="UF" value={f.uf} onChangeText={(v) => setF((o) => ({ ...o, uf: v.toUpperCase().slice(0, 2) }))} autoCapitalize="characters" error={err.uf} containerStyle={{ flex: 1 }} />
      </Row>
      <Field label="Nome completo, como no registro" value={f.fullName} onChangeText={(v) => setF((o) => ({ ...o, fullName: v }))} error={err.fullName} />
      <Pressable accessibilityRole="button" onPress={pick} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.borderStrong }}>
        <GradientBox style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera" size={22} /></GradientBox>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>Foto da carteira profissional</T>
          <T v="caption" tone="muted">Frente e verso · JPG</T>
        </View>
        {doc ? <Row gap={4} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: t.okBg }}><Icon name="check" size={13} color={t.okText} strokeWidth={3} /><T style={{ fontSize: 12, fontFamily: fonts.bold, color: t.okText }}>Anexada</T></Row> : null}
      </Pressable>
      <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ gap: 10, padding: 18, borderRadius: 20 }}>
        <Row gap={10}><Icon name="shield" size={24} color="#FFFFFF" /><T style={{ flex: 1, fontSize: 16, fontFamily: fonts.bold, color: brand.creme }}>Selo de profissional verificado</T></Row>
        <T v="bodyS" color="rgba(255,255,255,0.9)">A conferência do registro ainda não está ligada nesta demonstração. Na versão final, conferimos em até 2 dias úteis e o selo aparece para os clientes.</T>
      </LinearGradient>
    </OB>
  );
}
