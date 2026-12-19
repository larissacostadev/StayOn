import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { usePlan } from '@/api/hooks';
import { Button } from '@/components/Button';
import { Switch } from '@/components/Controls';
import { useToast, Skeleton } from '@/components/Feedback';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Card, Divider, GradientBox, H2, Hero, IconTile, Label, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { OUTDOOR } from '@/lib/geo';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const TYPES = ['run', 'walk', 'bike', 'gym', 'functional', 'hyrox', 'swim', 'yoga', 'other'] as const;
const GOALS = [null, 3, 5, 10, 21] as const;
const CTA: Record<string, string> = { run: 'Começar corrida', walk: 'Começar caminhada', bike: 'Começar pedal', gym: 'Começar musculação', functional: 'Começar funcional', hyrox: 'Começar Hyrox', swim: 'Começar natação', yoga: 'Começar yoga', other: 'Começar atividade' };

export default function IniciarTreino() {
  const t = useTheme();
  const toast = useToast();
  const plan = usePlan();
  const [type, setType] = useState<(typeof TYPES)[number]>('run');
  const [gps, setGps] = useState(true);
  const [goal, setGoal] = useState<(typeof GOALS)[number]>(5);
  const today = plan.data?.workouts.find((w) => w.isToday) ?? plan.data?.workouts.find((w) => !w.doneThisWeek);
  const outdoor = OUTDOOR.includes(type);
  const start = () => router.push({ pathname: '/treino-ao-vivo', params: { type, gps: outdoor && gps ? '1' : '0', goalKm: outdoor && goal ? String(goal) : '' } });
  const comingSoon = () => toast('Relógio, balança e saúde do celular precisam de um build nativo. Ainda não conectados.');

  return (
    <Screen>
      <TopBar title="INICIAR TREINO" />
      {plan.isLoading ? <Skeleton h={84} r={24} /> : today ? (
        <Pressable accessibilityRole="button" onPress={() => router.push(`/treino/${today.id}`)}>
          <Hero radius={24} pad={16} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <GradientBox style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name="dumbbell" size={26} /></GradientBox>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="label" color={brand.heroAccent}>{today.isToday ? 'DO SEU PLANO · HOJE' : 'DO SEU PLANO · PRÓXIMO'}</T>
              <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 22, color: brand.creme }}>{`${today.letter ? `TREINO ${today.letter} · ` : ''}${today.name}`}</T>
              <T v="caption" color={brand.heroMuted}>{[`${today.exerciseCount} exercícios`, today.estMinutes ? `~${today.estMinutes} min` : null, today.author && !today.byMe ? `por ${today.author.name}` : null].filter(Boolean).join(' · ')}</T>
            </View>
            <Icon name="chev-r" size={22} color={brand.creme} />
          </Hero>
        </Pressable>
      ) : null}
      <View style={{ gap: 10 }}>
        <Label>{today ? 'OU ESCOLHA UMA ATIVIDADE' : 'ESCOLHA UMA ATIVIDADE'}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {TYPES.map((k) => {
            const on = k === type;
            const inner = (<><Icon name={ACTIVITY[k].icon} size={28} color={on ? brand.cacauText : t.text} /><T style={{ fontSize: 14, fontFamily: fonts.semibold, color: on ? brand.cacauText : t.text }}>{ACTIVITY[k].label}</T></>);
            const st = { height: 96, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8 };
            return (
              <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setType(k)} style={{ width: '30%', flexGrow: 1 }}>
                {on ? <GradientBox style={st}>{inner}</GradientBox> : <View style={[st, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }]}>{inner}</View>}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Card pad={16} gap={10}>
        {outdoor ? (
          <>
            <Row gap={12} style={{ minHeight: 52 }}>
              <IconTile name="nav" size={40} />
              <View style={{ flex: 1, gap: 1 }}><T style={{ fontSize: 15, fontFamily: fonts.semibold }}>GPS</T><T v="caption" tone="muted">Registra o percurso no mapa</T></View>
              <Switch value={gps} onChange={setGps} label="GPS" />
            </Row>
            <Divider />
          </>
        ) : null}
        <Row gap={12} style={{ minHeight: 52 }}>
          <IconTile name="watch" size={40} />
          <View style={{ flex: 1, gap: 1 }}><T style={{ fontSize: 15, fontFamily: fonts.semibold }}>Relógio ou pulseira</T><T v="caption" tone="muted">Frequência cardíaca e passos</T></View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.surface2 }}><T style={{ fontSize: 12, fontFamily: fonts.bold }} tone="muted">Não conectado</T></View>
        </Row>
        {outdoor ? (
          <>
            <Divider />
            <Pressable accessibilityRole="button" accessibilityHint="Troca a meta de distância" onPress={() => setGoal(GOALS[(GOALS.indexOf(goal) + 1) % GOALS.length])} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
              <IconTile name="target" size={40} />
              <View style={{ flex: 1, gap: 1 }}><T style={{ fontSize: 15, fontFamily: fonts.semibold }}>Meta</T><T v="caption" tone="muted">{goal ? `Distância · ${goal} km` : 'Sem meta, treino livre'}</T></View>
              <Icon name="chev-r" size={20} color={t.muted} />
            </Pressable>
          </>
        ) : null}
      </Card>
      <Button title={CTA[type]} icon={ACTIVITY[type].icon} full onPress={start} />
      <Card gap={18}>
        <H2>Conectar dispositivo</H2>
        <T v="bodyS" tone="text2">Seus treinos entram sozinhos no StayOn.</T>
        <Row gap={8}>
          {([['watch', 'Relógio'], ['scale', 'Balança'], ['heart', 'Saúde do celular'], ['bt', 'Outro']] as const).map(([i, l]) => (
            <Pressable key={l} accessibilityRole="button" onPress={comingSoon} style={{ flex: 1, height: 72, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name={i} size={22} color={t.text} />
              <T style={{ fontSize: 12, fontFamily: fonts.semibold, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{l}</T>
            </Pressable>
          ))}
        </Row>
      </Card>
    </Screen>
  );
}

