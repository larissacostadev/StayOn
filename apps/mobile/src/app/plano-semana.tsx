import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { usePlan, usePlanWeek } from '@/api/hooks';
import type { PlanSession } from '@/api/types';
import { Button } from '@/components/Button';
import { CoachNote, MessagesButton, ProCard, WEEKDAYS_SHORT, firstName } from '@/components/Common';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Card, GradientBox, H2, LinkMore, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { dayOfMonth } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const TONE = (): Record<string, string> => ({ damasco: brand.peach2, brasa: brand.brasaSolid, ouro: brand.heroAccent });
const ACT_TYPE: Record<string, string> = { gym: 'gym', run: 'run', swim: 'swim', hyrox: 'hyrox', bike: 'bike', walk: 'walk', functional: 'functional', yoga: 'yoga' };

function SessionPill({ s }: { s: PlanSession }) {
  const t = useTheme();
  const icon = ACTIVITY[s.modality]?.icon ?? 'plus';
  const go = () => (s.workoutId ? router.push(`/treino/${s.workoutId}`) : router.push({ pathname: '/treino-ao-vivo', params: { type: ACT_TYPE[s.modality] ?? 'other', title: s.title } }));
  const content = (
    <>
      <Icon name={icon} size={16} color={s.status === 'done' ? t.muted : brand.cacauText} />
      <T style={{ fontSize: 13, fontFamily: fonts.semibold, color: s.status === 'done' ? t.muted : s.status === 'today' ? brand.cacauText : t.text }}>{s.title}</T>
      {s.status === 'done' ? <Icon name="check" size={14} color={t.muted} strokeWidth={3} /> : null}
    </>
  );
  const base = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999 };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${s.title}${s.status === 'done' ? ', feito' : s.status === 'today' ? ', hoje' : ''}`} onPress={go}>
      {s.status === 'today' ? <GradientBox style={base}>{content}</GradientBox>
        : <View style={[base, s.status === 'done' ? { backgroundColor: t.surface2 } : { backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong }]}>{content}</View>}
    </Pressable>
  );
}

export default function PlanoSemana() {
  const t = useTheme();
  const toast = useToast();
  const q = usePlanWeek();
  const plan = usePlan();
  if (q.isLoading) return <Screen><TopBar title="MEU PLANO" /><Loading /></Screen>;
  if (q.isError && !q.data) return <Screen><TopBar title="MEU PLANO" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const w = q.data!;
  const all = w.days.flatMap((d) => d.sessions);
  const mix = Object.entries(all.reduce<Record<string, number>>((a, s) => ({ ...a, [s.modality]: (a[s.modality] ?? 0) + 1 }), {}));
  const todayEndurance = w.days.find((d) => d.isToday)?.sessions.find((s) => !s.workoutId && s.blocks.length)
    ?? w.days.flatMap((d) => d.sessions).find((s) => !s.workoutId && s.blocks.length && s.status === 'next');
  const isToday = todayEndurance?.status === 'today' || (todayEndurance && w.days.find((d) => d.isToday)?.sessions.includes(todayEndurance));
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title="MEU PLANO" right={<MessagesButton />} />
      {w.coach ? <ProCard pro={w.coach} role={`${w.coach.proTitle ?? 'Treinadora'} · plano híbrido`} /> : null}
      <Card gap={18}>
        <H2 right={<LinkMore label="Mês" onPress={() => router.push('/progresso')} />}>{plan.data?.weekNumber ? `Semana ${plan.data.weekNumber} de ${plan.data.totalWeeks}` : 'Esta semana'}</H2>
        <Row gap={12} wrap>
          {mix.map(([m, n]) => (
            <Row key={m} gap={6}>
              <Icon name={ACTIVITY[m]?.icon ?? 'plus'} size={16} color={t.text2} />
              <T v="caption" tone="text2">{n} {(ACTIVITY[m]?.label ?? m).toLowerCase()}</T>
            </Row>
          ))}
        </Row>
        <View>
          {w.days.map((d) => (
            <Row key={d.date} gap={12} style={{ minHeight: 50, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: t.divider }}>
              <View style={{ width: 40, alignItems: 'center' }}>
                <T style={{ fontSize: 11, fontFamily: fonts.bold }} tone="muted">{WEEKDAYS_SHORT[d.weekday]}</T>
                <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: d.isToday ? t.brasaText : t.text }}>{dayOfMonth(d.date)}</T>
              </View>
              {d.sessions.length ? (
                <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{d.sessions.map((s) => <SessionPill key={s.id} s={s} />)}</View>
              ) : <T style={{ flex: 1, fontSize: 14 }} tone="muted">Descanso</T>}
            </Row>
          ))}
        </View>
      </Card>
      {todayEndurance ? (
        <Card gap={18}>
          <H2 right={<Row gap={6}><Icon name={ACTIVITY[todayEndurance.modality]?.icon ?? 'run'} size={16} color={t.text} /><T style={{ fontSize: 13, fontFamily: fonts.semibold }}>~{todayEndurance.estMinutes ?? 30} min</T></Row>}>
            {`${todayEndurance.title} ${isToday ? 'de hoje' : '(próximo)'}`}
          </H2>
          {todayEndurance.blocks.map((b, i) => (
            <Row key={i} gap={12} style={{ alignItems: 'stretch' }}>
              <View style={{ width: 6, borderRadius: 999, backgroundColor: TONE()[b.tone] ?? brand.ouroSolid }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontSize: 11, fontFamily: fonts.bold, letterSpacing: 0.6 }} tone="muted">{b.tag}</T>
                <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{b.title}</T>
                <T v="caption" tone="muted">{b.detail}</T>
              </View>
            </Row>
          ))}
          {todayEndurance.notes && w.coach ? <CoachNote name={firstName(w.coach.name)} text={todayEndurance.notes} /> : null}
          <View style={{ gap: 8 }}>
            <Button title={`Iniciar ${todayEndurance.title.toLowerCase()}`} icon={ACTIVITY[todayEndurance.modality]?.icon ?? 'run'} full
              onPress={() => router.push({ pathname: '/treino-ao-vivo', params: { type: ACT_TYPE[todayEndurance.modality] ?? 'run', title: todayEndurance.title } })} />
            <Button title="Enviar ao relógio" kind="outline" icon="watch" full onPress={() => toast('Nenhum relógio conectado nesta versão.')} />
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}
