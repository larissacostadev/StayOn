import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { OB, RadioCard, Title } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { MODALITIES, useDraft } from '@/lib/onboarding';
import { brand } from '@/theme/tokens';

const PREVIEW: Record<string, [string, [IconName, string][]]> = {
  run: ['COM CORRIDA NO CENTRO, SEU APP MOSTRA', [['trend', 'Pace, distância e recordes em destaque'], ['target', 'Desafios e provas de corrida'], ['users', 'Corredores perto de você no feed']]],
  gym: ['COM MUSCULAÇÃO NO CENTRO, SEU APP MOSTRA', [['dumbbell', 'Divisão de treino e cargas em destaque'], ['trend', 'Evolução de carga e volume'], ['users', 'Sua turma da academia no feed']]],
  hyrox: ['COM HYROX NO CENTRO, SEU APP MOSTRA', [['zap', 'Simulados e estações em destaque'], ['clock', 'Tempo total e parciais'], ['target', 'Provas e desafios de Hyrox']]],
  hybrid: ['NO MODO HÍBRIDO, SEU APP MOSTRA', [['plan', 'A semana completa, todas as modalidades'], ['chart', 'Progresso somado de tudo'], ['users', 'Toda a sua turma no feed']]],
};

export default function Foco() {
  const { d, set } = useDraft();
  const opts = MODALITIES.filter(([k]) => d.modalities.includes(k));
  const key = d.focusModality ?? '';
  const prev = PREVIEW[key] ?? (key ? [`Com ${(MODALITIES.find(([k]) => k === key)?.[2] ?? '')} no centro, seu app mostra`, [['trend', 'Seus números principais em destaque'], ['target', 'Desafios da modalidade'], ['users', 'Gente da modalidade no feed']]] : null) as [string, [IconName, string][]] | null;
  return (
    <OB step={3} footer={<Button title="Continuar" full disabled={!key} onPress={() => router.push('/onboarding/nivel')} />}>
      <Title sub="As outras modalidades continuam no app. Este é só o centro da sua experiência.">E O SEU FOCO PRINCIPAL?</Title>
      <View style={{ gap: 8 }}>
        {opts.map(([k, icon, title, sub]) => <RadioCard key={k} icon={icon} title={title} sub={sub} on={key === k} onPress={() => set({ focusModality: k })} />)}
        <RadioCard icon="globe" title="Híbrido, tudo igual" sub="Nenhuma modalidade na frente" on={key === 'hybrid'} onPress={() => set({ focusModality: 'hybrid' })} />
      </View>
      {prev ? (
        <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ gap: 10, padding: 18, borderRadius: 22 }}>
          <T v="label" color="#FFFFFF">{prev[0]}</T>
          {prev[1].map(([i, text]) => (
            <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name={i} size={18} color="#FFFFFF" />
              <T style={{ fontSize: 14, color: 'rgba(255,255,255,0.9)' }}>{text}</T>
            </View>
          ))}
        </LinearGradient>
      ) : null}
    </OB>
  );
}
