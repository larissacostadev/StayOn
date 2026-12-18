import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import type { IconName } from '@/components/Icon';
import { Note } from '@/components/Layout';
import { CheckTile, OB, Title, toggle } from '@/components/Onboarding';
import { useProStep } from '@/lib/pro';

const AREAS: [string, IconName, string, string][] = [
  ['personal', 'dumbbell', 'Personal trainer', 'Treinos de musculação e funcional · CREF'], ['endurance', 'run', 'Treinador de corrida ou endurance', 'Corrida, ciclismo, natação, triathlon · CREF'],
  ['hyrox', 'zap', 'Coach de Hyrox ou funcional', 'Simulados, estações, preparação de prova · CREF'], ['nutri', 'food', 'Nutricionista', 'Planos alimentares e acompanhamento · CRN'],
  ['other', 'plus', 'Outra área da saúde', 'Fisioterapia, educação física escolar e outras'],
];

export default function Profissao() {
  const { pp, submit, saving } = useProStep();
  const [areas, setAreas] = useState<string[]>([]);
  useEffect(() => { if (pp.areas) setAreas(pp.areas); }, [pp.areas]);
  return (
    <OB step={1} total={7} footer={<Button title="Continuar" full disabled={!areas.length} loading={saving} onPress={() => submit({ areas }, () => router.push('/pro/registro'))} />}>
      <Title sub="Pode marcar mais de uma. Cada área libera as ferramentas certas.">QUAL É A SUA ÁREA?</Title>
      <View style={{ gap: 8 }}>{AREAS.map(([k, icon, t, s]) => <CheckTile key={k} icon={icon} title={t} sub={s} on={areas.includes(k)} onPress={() => setAreas(toggle(areas, k))} />)}</View>
      <Note icon="users">Assessoria ou estúdio com equipe? Você cria a conta da equipe depois, nos ajustes.</Note>
    </OB>
  );
}
