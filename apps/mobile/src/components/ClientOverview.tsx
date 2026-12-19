import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useClientOverview } from '@/api/hooks';
import type { ClientOverview as Overview, ClientWeek, UserCard } from '@/api/types';
import { firstName, useMessageTo } from '@/components/Common';
import { ErrorState, Loading } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Delta, H2, Note, ProgressBar, Row, Stat } from '@/components/Layout';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type OverviewTarget = 'evolucao' | 'anexos' | 'rotina';
const br = (d: string) => d.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const monthYear = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]}/${d.slice(0, 4)}`;
const ago = (days: number) => (days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`);
const KIND: Record<string, string> = { exame: 'Exame', bioimpedancia: 'Bioimpedância', avaliacao: 'Avaliação', outro: 'Anexo' };

function statusOf(o: Overview, name: string) {
  const last = o.idleDays == null ? null : ago(o.idleDays);
  switch (o.status) {
    case 'active': return { label: 'Em dia no app', text: `Último registro ${last}.`, dot: '#2FB36B' };
    case 'cooling': return { label: 'Esfriando', text: `Último registro ${last}. Um recado agora ajuda ${name} a voltar.`, dot: brand.ouro[1] };
    case 'new': return { label: 'Começando', text: `${name} ainda não registrou nada. É normal na primeira semana.`, dot: brand.accent };
    default: return { label: 'Parou de registrar', text: last ? `Nada registrado ${last}. Vale mandar mensagem ou marcar uma conversa.` : `${name} ainda não registrou treino nem refeição.`, dot: brand.brasaSolid };
  }
}

/** A professional's first look at a client: active or not, this week, last 4 weeks, body and attachments. */
export function OverviewTab({ client, onTab }: { client: UserCard; onTab: (t: OverviewTarget) => void }) {
  const t = useTheme();
  const q = useClientOverview(client.id);
  const msg = useMessageTo();
  const name = firstName(client.name);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const o = q.data;
  const st = statusOf(o, name);
  const week = o.weeks[o.weeks.length - 1];
  const hasWorkouts = o.workoutsPerWeek > 0 || o.weeks.some((w) => w.workouts > 0);
  const hasMeals = o.mealsPerDay > 0;
  return (
    <>
      <Card gap={10}>
        <Row gap={10}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: st.dot }} />
          <T style={{ fontSize: 17, fontFamily: fonts.bold, flex: 1 }}>{st.label}</T>
          <T v="caption" tone="muted">desde {monthYear(o.since)}</T>
        </Row>
        <T v="bodyS" tone="text2">{st.text}</T>
        {o.status !== 'active' ? (
          <Row gap={8}>
            <Action icon="comment" label="Mandar recado" onPress={() => msg(client.id)} />
            <Action icon="cal" label="Marcar consulta" onPress={() => router.push(`/agendar-consulta?clientId=${client.id}`)} />
          </Row>
        ) : null}
      </Card>

      <Card gap={14}>
        <H2>Esta semana</H2>
        {hasWorkouts ? <Meter icon="dumbbell" label="Treinos" done={week.workouts} goal={week.workoutsGoal} unit="treinos" /> : null}
        {hasMeals ? <Meter icon="food" label="Refeições marcadas" done={week.meals} goal={week.mealsGoal} unit="refeições" /> : null}
        {!hasWorkouts && !hasMeals ? <T v="bodyS" tone="muted">{name} ainda não tem treino nem dieta no plano.</T> : null}
        {o.records ? <Row gap={8}><Icon name="trophy" size={18} color={brand.accent} /><T v="bodyS">{o.records} {o.records === 1 ? 'recorde' : 'recordes'} nos últimos 30 dias</T></Row> : null}
        <Pressable accessibilityRole="button" onPress={() => onTab('rotina')}><T v="bodyS" tone="brasa" style={{ fontFamily: fonts.semibold }}>Ver dia a dia</T></Pressable>
      </Card>

      {hasWorkouts || hasMeals ? (
        <Card gap={12}>
          <H2>Últimas 4 semanas</H2>
          <Weeks weeks={o.weeks} workouts={hasWorkouts} meals={hasMeals} />
        </Card>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityLabel="Ver evolução do corpo" onPress={() => onTab('evolucao')}>
        <Card gap={10}>
          <H2 right={<Icon name="chev-r" size={18} color={t.muted} />}>Corpo</H2>
          {o.weight || o.bodyFat ? (
            <Row gap={24} style={{ alignItems: 'flex-start' }}>
              {o.weight ? (
                <View style={{ gap: 6 }}>
                  <Stat label="PESO" value={num(o.weight.kg, 1)} unit=" kg" size={26} />
                  {o.weight.changeKg != null && o.weight.fromDate ? <Delta text={`${o.weight.changeKg > 0 ? '+' : ''}${num(o.weight.changeKg, 1)} kg desde ${br(o.weight.fromDate)}`} good={o.weight.changeKg <= 0} /> : null}
                </View>
              ) : null}
              {o.bodyFat ? <Stat label="GORDURA" value={num(o.bodyFat.pct, 1)} unit="%" size={26} /> : null}
            </Row>
          ) : <T v="bodyS" tone="muted">Nenhuma medida ainda. Registre peso e medidas na aba Evolução.</T>}
          {o.weight ? <T v="caption" tone="muted">Última medida em {br(o.weight.date)}</T> : null}
        </Card>
      </Pressable>

      <Pressable accessibilityRole="button" accessibilityLabel={`Anexos: ${o.files.count}`} onPress={() => onTab('anexos')}>
        <Card gap={10}>
          <H2 right={<Row gap={6}><T style={{ fontSize: 13, fontFamily: fonts.bold }}>{o.files.count}</T><Icon name="chev-r" size={18} color={t.muted} /></Row>}>Anexos</H2>
          {o.files.latest.length ? o.files.latest.map((f) => (
            <Row key={`${f.name}${f.createdAt}`} gap={10}>
              <Icon name="download" size={18} color={t.text2} />
              <T v="bodyS" style={{ flex: 1 }} numberOfLines={1}>{f.name}</T>
              <T v="caption" tone="muted">{KIND[f.kind]} · {br(f.createdAt)}</T>
            </Row>
          )) : <T v="bodyS" tone="muted">Nenhum anexo. Envie exames ou bioimpedância, e a IA resume para você.</T>}
        </Card>
      </Pressable>
      <Note icon="spark">Na aba “Anexos e IA” você pergunta à IA como {name} está indo, com base no que registra no app.</Note>
    </>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, height: 44, borderRadius: 14, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <Icon name={icon} size={18} color={t.text} /><T style={{ fontSize: 14, fontFamily: fonts.semibold }} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

function Meter({ icon, label, done, goal, unit }: { icon: IconName; label: string; done: number; goal: number; unit: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Row gap={8}>
        <Icon name={icon} size={18} color={t.text2} />
        <T v="bodyS" style={{ flex: 1, fontFamily: fonts.semibold }}>{label}</T>
        <T v="bodyS" tone="text2">{goal ? `${done} de ${goal}` : `${done} ${unit}`}</T>
      </Row>
      {goal ? <ProgressBar frac={done / goal} height={8} /> : null}
    </View>
  );
}

/** One column per week: workouts done and share of meals checked. */
function Weeks({ weeks, workouts, meals }: { weeks: ClientWeek[]; workouts: boolean; meals: boolean }) {
  const H = 64;
  const maxW = Math.max(1, ...weeks.map((w) => Math.max(w.workouts, w.workoutsGoal)));
  return (
    <>
      <Row gap={10} style={{ alignItems: 'flex-end' }}>
        {weeks.map((w, i) => (
          <View key={w.start} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <Row gap={4} style={{ alignItems: 'flex-end', height: H }}>
              {workouts ? <View style={{ width: 14, height: Math.max(3, (w.workouts / maxW) * H), borderRadius: 5, backgroundColor: brand.brasaSolid }} /> : null}
              {meals ? <View style={{ width: 14, height: Math.max(3, (w.mealsGoal ? Math.min(1, w.meals / w.mealsGoal) : 0) * H), borderRadius: 5, backgroundColor: brand.ouro[1] }} /> : null}
            </Row>
            <T v="caption" tone={i === weeks.length - 1 ? undefined : 'muted'} style={i === weeks.length - 1 ? { fontFamily: fonts.bold } : undefined}>{i === weeks.length - 1 ? 'Esta' : br(w.start)}</T>
          </View>
        ))}
      </Row>
      <Row gap={14} wrap>
        {workouts ? <Row gap={6}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: brand.brasaSolid }} /><T v="caption" tone="text2">Treinos feitos</T></Row> : null}
        {meals ? <Row gap={6}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: brand.ouro[1] }} /><T v="caption" tone="text2">% das refeições marcadas</T></Row> : null}
      </Row>
    </>
  );
}
