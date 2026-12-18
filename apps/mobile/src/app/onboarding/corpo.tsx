import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field, Segmented } from '@/components/Controls';
import { useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, GradientBox, Note, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { isoFromBr } from '@/lib/format';
import { useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';

const maskDate = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');

export default function Corpo() {
  const toast = useToast();
  const { d, set } = useDraft();
  const [err, setErr] = useState<Record<string, string>>({});
  const next = () => {
    const e: Record<string, string> = {};
    const h = Number(d.heightCm); const w = Number(d.weightKg.replace(',', '.'));
    if (d.heightCm && (h < 100 || h > 250)) e.h = 'Entre 100 e 250';
    if (d.weightKg && (!Number.isFinite(w) || w < 30 || w > 300)) e.w = 'Entre 30 e 300';
    if (d.birthDate && !isoFromBr(d.birthDate)) e.b = 'Use DD/MM/AAAA';
    setErr(e);
    if (!Object.keys(e).length) router.push('/onboarding/permissoes');
  };
  return (
    <OB step={8} skip={() => router.push('/onboarding/permissoes')} footer={<Button title="Continuar" full onPress={next} />}>
      <Title sub="Opcional. Ajuda a calcular pace, calorias e a sua evolução.">SOBRE VOCÊ</Title>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field label="Altura (cm)" value={d.heightCm} onChangeText={(v) => set({ heightCm: v.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" error={err.h} containerStyle={{ flex: 1 }} />
        <Field label="Peso (kg)" value={d.weightKg} onChangeText={(v) => set({ weightKg: v.replace(/[^\d,.]/g, '').slice(0, 5) })} keyboardType="decimal-pad" error={err.w} containerStyle={{ flex: 1 }} />
      </Row>
      <Field label="Data de nascimento" value={d.birthDate} onChangeText={(v) => set({ birthDate: maskDate(v) })} placeholder="DD/MM/AAAA" keyboardType="number-pad" error={err.b} />
      <View style={{ gap: 6 }}>
        <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Sexo para cálculos de saúde</T>
        <Segmented items={[{ key: 'Feminino', label: 'Feminino' }, { key: 'Masculino', label: 'Masculino' }, { key: 'Não dizer', label: 'Não dizer' }]} value={d.sex} onChange={(v) => set({ sex: v })} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => toast('Fotos de progresso privadas chegam numa próxima versão.')}>
        <Card pad={16}>
          <Row gap={12}>
            <GradientBox style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera" size={22} /></GradientBox>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Foto de início</T>
              <T v="caption" tone="text2">Fica só com você. Daqui a 3 meses vira a sua retrospectiva.</T>
            </View>
          </Row>
        </Card>
      </Pressable>
      <Note icon="lock">Medidas e fotos são privadas. Nem o feed nem outros usuários veem.</Note>
    </OB>
  );
}
