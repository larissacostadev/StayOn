import { router } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { LevelBadge, startLevel } from '@/components/Gamification';
import { Icon } from '@/components/Icon';
import { Card, Row } from '@/components/Layout';
import { Choice, OB, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { MODALITIES, levelFrom, useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const QUESTIONS: Record<string, [string, string[]]> = {
  run: ['Quanto você corre sem parar hoje?', ['Ainda não corro', 'Até 5 km', 'Até 10 km', 'Meia maratona ou mais']],
  gym: ['Há quanto tempo você treina?', ['Começando', 'Até 1 ano', '1 a 3 anos', 'Mais de 3 anos']],
  hyrox: ['Você já fez uma prova?', ['Nunca', 'Já fiz 1', 'Já fiz várias', 'Compito']],
  bike: ['Quanto você pedala numa saída?', ['Até 10 km', 'Até 30 km', 'Até 60 km', 'Mais de 60 km']],
  swim: ['Quanto você nada sem parar?', ['Até 100 m', 'Até 500 m', 'Até 1.500 m', 'Mais de 1.500 m']],
  functional: ['Há quanto tempo você faz funcional?', ['Começando', 'Até 1 ano', '1 a 3 anos', 'Mais de 3 anos']],
  walk: ['Quanto você caminha por dia?', ['Pouco', 'Até 30 min', 'Até 1 h', 'Mais de 1 h']],
  yoga: ['Com que frequência você pratica?', ['Começando', '1x por semana', '2 a 3x', 'Todo dia']],
};

export default function Nivel() {
  const t = useTheme();
  const { d, set } = useDraft();
  const mods = MODALITIES.filter(([k]) => d.modalities.includes(k));
  const all = mods.every(([k]) => d.levelAnswers[k] !== undefined);
  return (
    <OB step={4} footer={<Button title="Continuar" full disabled={!all} onPress={() => router.push('/onboarding/objetivos')} />}>
      <Title sub="Sem julgamento. Serve para o app sugerir o ritmo certo.">ONDE VOCÊ ESTÁ HOJE?</Title>
      {mods.map(([k, icon, name]) => (
        <Card key={k} pad={16} gap={12}>
          <Row gap={10}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={t.text} /></View>
            <T style={{ flex: 1, fontSize: 16, fontFamily: fonts.bold }}>{name}</T>
          </Row>
          <T v="bodyS" tone="text2">{QUESTIONS[k][0]}</T>
          <View accessibilityRole="radiogroup" accessibilityLabel={name} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {QUESTIONS[k][1].map((o, i) => <Choice key={o} label={o} on={d.levelAnswers[k] === i} onPress={() => set({ levelAnswers: { ...d.levelAnswers, [k]: i } })} />)}
          </View>
        </Card>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: t.surface2 }}>
        <LevelBadge level={startLevel(levelFrom(d.levelAnswers))} size={44} />
        <T v="caption" style={{ flex: 1 }}>Você começa aqui. Cada treino, minuto ativo e conquista vale XP e faz você subir de nível.</T>
      </View>
    </OB>
  );
}
