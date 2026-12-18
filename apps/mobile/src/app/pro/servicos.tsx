import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { ProService } from '@/api/types';
import { Button } from '@/components/Button';
import { Field, Switch } from '@/components/Controls';
import { Sheet } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, LinkMore, Note, Row } from '@/components/Layout';
import { OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { brl, useProStep } from '@/lib/pro';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const SUGGESTED: ProService[] = [
  { title: 'Consultoria online', detail: 'Plano de treino no app, ajustes a cada 4 semanas e chat.', priceCents: 18000, active: true, icons: ['dumbbell', 'globe'] },
  { title: 'Treino híbrido de corrida', detail: 'Corrida + musculação na mesma semana, ajuste semanal pelo relógio.', priceCents: 24000, active: true, icons: ['run', 'dumbbell'] },
  { title: 'Presencial 2x por semana', detail: 'Aulas na academia + plano no app para os outros dias.', priceCents: 52000, active: false, icons: ['pin'] },
];

export default function Servicos() {
  const t = useTheme();
  const { pp, submit, saving } = useProStep();
  const [list, setList] = useState<ProService[]>(SUGGESTED);
  const [edit, setEdit] = useState<{ i: number; s: ProService } | null>(null);
  const [price, setPrice] = useState('');
  useEffect(() => { if (pp.services?.length) setList(pp.services); }, [pp.services]);
  const open = (i: number) => { const s = i < list.length ? list[i] : { title: '', detail: '', priceCents: 0, active: true, icons: ['dumbbell'] }; setEdit({ i, s }); setPrice(s.priceCents ? String(Math.round(s.priceCents / 100)) : ''); };
  const saveEdit = () => {
    if (!edit || edit.s.title.trim().length < 2) return;
    const s = { ...edit.s, title: edit.s.title.trim(), detail: edit.s.detail.trim(), priceCents: (Number(price) || 0) * 100 };
    setList((l) => (edit.i < l.length ? l.map((x, j) => (j === edit.i ? s : x)) : [...l, s]));
    setEdit(null);
  };
  return (
    <OB step={5} total={7} footer={<Button title="Continuar" full loading={saving} onPress={() => submit({ services: list }, () => router.push('/pro/assinatura'))} />}>
      <Title sub="Comece com os sugeridos e ajuste o preço. Os valores abaixo são exemplos.">SEUS SERVIÇOS</Title>
      {list.map((s, i) => (
        <Card key={`${s.title}${i}`} pad={18} gap={12}>
          <Row gap={8}>
            <Row gap={4}>{s.icons.map((ic) => <Icon key={ic} name={ic as IconName} size={18} color={t.text} />)}</Row>
            <View style={{ flex: 1 }} />
            <Switch value={s.active} onChange={(v) => setList((l) => l.map((x, j) => (j === i ? { ...x, active: v } : x)))} label={`Ativar ${s.title}`} />
          </Row>
          <View style={{ gap: 4 }}>
            <T style={{ fontSize: 17, fontFamily: fonts.bold }}>{s.title}</T>
            <T v="bodyS" tone="text2">{s.detail}</T>
          </View>
          <Row gap={6} style={{ alignItems: 'baseline' }}>
            <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 31 }}>{brl(s.priceCents)}</T>
            <T style={{ fontSize: 14 }} tone="muted">/ mês</T>
            <View style={{ flex: 1 }} />
            <LinkMore label="Editar" onPress={() => open(i)} />
          </Row>
        </Card>
      ))}
      <Button title="Criar outro serviço" kind="outline" icon="plus" full onPress={() => open(list.length)} />
      <Note icon="card">A cobrança pelo app (Pix ou cartão) ainda não está ligada nesta demonstração. Os serviços ficam salvos no seu perfil.</Note>
      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit && edit.i < list.length ? 'EDITAR SERVIÇO' : 'NOVO SERVIÇO'}>
        {edit ? (
          <View style={{ gap: 12 }}>
            <Field label="Nome do serviço" value={edit.s.title} onChangeText={(v) => setEdit({ ...edit, s: { ...edit.s, title: v } })} />
            <Field label="O que inclui" value={edit.s.detail} onChangeText={(v) => setEdit({ ...edit, s: { ...edit.s, detail: v } })} multiline maxLength={200} />
            <Field label="Preço por mês (R$)" value={price} onChangeText={(v) => setPrice(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
            <Row gap={8}>
              {edit.i < list.length ? <Button title="Excluir" kind="danger" onPress={() => { setList((l) => l.filter((_, j) => j !== edit.i)); setEdit(null); }} /> : null}
              <Button title="Salvar" icon="check" full onPress={saveEdit} />
            </Row>
          </View>
        ) : null}
      </Sheet>
    </OB>
  );
}
