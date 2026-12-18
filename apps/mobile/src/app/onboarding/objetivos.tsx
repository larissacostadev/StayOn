import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { Note, Row } from '@/components/Layout';
import { OB, Pill, Title, toggle } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const GOALS = ['Melhorar meu pace', 'Completar uma prova', 'Ganhar massa', 'Perder gordura', 'Ter mais disposição', 'Criar rotina'];
const DAYS: [string, string][] = [['S', 'Segunda'], ['T', 'Terça'], ['Q', 'Quarta'], ['Q', 'Quinta'], ['S', 'Sexta'], ['S', 'Sábado'], ['D', 'Domingo']];
const SLOT_TIME: Record<string, string> = { 'Manhã cedo': '6:30', 'Almoço': '12:00', 'Fim do dia': '18:30' };

export default function Objetivos() {
  const t = useTheme();
  const { d, set } = useDraft();
  return (
    <OB step={5} footer={<Button title="Continuar" full disabled={!d.goals.length || !d.trainingDays.length} onPress={() => router.push('/onboarding/profissional')} />}>
      <Title>O QUE VOCÊ QUER ALCANÇAR?</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GOALS.map((g) => <Pill key={g} label={g} on={d.goals.includes(g)} onPress={() => set({ goals: toggle(d.goals, g) })} />)}
      </View>
      <View style={{ gap: 10 }}>
        <Row>
          <T style={{ flex: 1, fontSize: 16, fontFamily: fonts.bold }}>Em quais dias você treina?</T>
          <T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">{d.trainingDays.length}x por semana</T>
        </Row>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {DAYS.map(([l, full], i) => {
            const on = d.trainingDays.includes(i);
            return (
              <Pressable key={full} accessibilityRole="checkbox" accessibilityLabel={full} accessibilityState={{ checked: on }} onPress={() => set({ trainingDays: toggle(d.trainingDays, i).sort() })}
                style={{ flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.chipOn : t.surface, borderWidth: on ? 0 : 1, borderColor: t.borderStrong }}>
                <T style={{ fontSize: 15, fontFamily: fonts.bold, color: on ? t.chipOnText : t.text }}>{l}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.bold }}>Melhor horário para o lembrete</T>
        <Row gap={8} wrap>{Object.keys(SLOT_TIME).map((s) => <Chip key={s} label={s} on={d.reminderSlot === s} onPress={() => set({ reminderSlot: s })} />)}</Row>
      </View>
      <Note icon="bell">{`Vamos te lembrar às ${SLOT_TIME[d.reminderSlot]} nos dias marcados. Nada de mensagem todo dia.`}</Note>
    </OB>
  );
}
