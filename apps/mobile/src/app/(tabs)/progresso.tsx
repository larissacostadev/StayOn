import { router } from 'expo-router';
import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useFasting, useMe, useProgress, useStrength } from '@/api/hooks';
import { dur, hhmm, useNow, when } from '@/lib/fasting';
import type { Measurement, Progress, Records, StrengthRow } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { Bars, LineChart, Spark } from '@/components/Charts';
import { Segmented } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { LevelBadge } from '@/components/Gamification';
import { Glass } from '@/components/Glass';
import { Ring } from '@/components/Ring';
import { ExerciseThumb } from '@/components/ExerciseThumb';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Card, Delta, GradientBox, H2, Hero, Label, LinkMore, Note, Row, Screen, TopBar } from '@/components/Layout';
import { MeasurementsSheet } from '@/components/Measurements';
import { T } from '@/components/Text';
import { clock, ddmm, km, monthName, num, pace } from '@/lib/format';
import { alpha, brand, fonts, glassDark, glassLight, type Palette } from '@/theme/tokens';
import { ThemeScope, useTheme } from '@/theme/ThemeProvider';
import type { IconName } from '@/components/Icon';

type Period = 'week' | 'month' | 'year';
const MONTHS3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const signed = (v: number, d = 1, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}${unit}`;

/** Fasting at a glance: the running fast with its ring, or a way to start one. */
function JejumCard() {
  const t = useTheme();
  const q = useFasting();
  const now = useNow(30_000);
  const f = q.data?.current;
  if (q.isLoading) return null;
  const start = f ? Date.parse(f.startedAt) : 0, end = f ? Date.parse(f.plannedEnd) : 0;
  const scheduled = !!f && start > now;
  const frac = f && !scheduled ? Math.min(1, (now - start) / (end - start)) : 0;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Abrir jejum intermitente" onPress={() => router.push('/jejum')}>
      <Card gap={12}>
        <H2 right={<Icon name="chev-r" size={20} color={t.muted} />}>Jejum intermitente</H2>
        {f ? (
          <Row gap={14}>
            <Ring size={74} frac={frac} stroke={9} label={`${Math.round(frac * 100)}% do jejum`}>
              <T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{f.hours} h</T>
            </Ring>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 24 }}>{scheduled ? `Começa ${when(start, now)}` : now >= end ? 'Concluído! 🎉' : `Faltam ${dur(Math.ceil((end - now) / 60_000))}`}</T>
              <T v="caption" tone="muted">{scheduled ? `Jejum de ${f.hours} h marcado` : now >= end ? 'Toque para encerrar' : `Termina às ${hhmm(end)} · ${dur(Math.round((now - start) / 60_000))} feitos`}</T>
            </View>
          </Row>
        ) : (
          <Row gap={12}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name="clock" size={24} color={t.text} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>6, 8, 12, 14, 16 ou 24 horas</T>
              <T v="caption" tone="muted">{q.data?.completedCount ? `${q.data.completedCount} jejuns completos. Toque para começar outro.` : 'Escolha o horário, acompanhe e receba avisos.'}</T>
            </View>
          </Row>
        )}
      </Card>
    </Pressable>
  );
}

/** Força: each exercise trained with load, its weekly best as a small line, and how much it went up. */
function Forca({ rows }: { rows: StrengthRow[] }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, 5);
  const recs = rows.filter((r) => r.newRecord);
  const kg = (v: number) => `${num(v, v % 1 ? 1 : 0)} kg`;
  return (
    <Card gap={6}>
      <H2 right={<Row gap={6}><Icon name="dumbbell" size={16} color={t.text} /><T style={{ fontSize: 13, fontFamily: fonts.semibold }}>Musculação</T></Row>}>Força</H2>
      <T v="caption" tone="muted" style={{ marginBottom: 4 }}>Maior carga de cada semana, últimos 4 meses. Toque para ver o gráfico.</T>
      {recs.length ? (
        <Row gap={10} style={{ padding: 12, borderRadius: 16, backgroundColor: t.okBg, borderWidth: 1.5, borderColor: brand.sunrise, marginBottom: 4 }}>
          <Icon name="trophy" size={22} color={brand.sunrise} />
          <T v="bodyS" style={{ flex: 1 }}>
            <T v="bodyS" style={{ fontFamily: fonts.bold }}>{recs.length === 1 ? 'Recorde novo' : `${recs.length} recordes novos`}</T> no último treino de cada um: {recs.slice(0, 3).map((r) => `${r.name} ${kg(r.lastKg)}`).join(', ')}{recs.length > 3 ? '…' : ''}. Você evoluiu.
          </T>
        </Row>
      ) : null}
      {shown.map((r) => {
        const up = r.lastKg - r.firstKg;
        return (
          <Pressable key={r.exerciseId} accessibilityRole="link" accessibilityLabel={`${r.name}: ${kg(r.lastKg)}${r.points.length > 1 ? `, ${up >= 0 ? 'subiu' : 'caiu'} ${kg(Math.abs(up))} desde ${ddmm(r.points[0].date)}` : ''}. Ver gráfico`}
            onPress={() => router.push(`/exercicio-info/${r.exerciseId}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.divider }}>
            <ExerciseThumb url={r.mediaUrl} size={44} name={r.name} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T style={{ fontFamily: fonts.semibold, fontSize: 15, lineHeight: 19 }} numberOfLines={2}>{r.name}</T>
              <T v="caption" tone="muted" numberOfLines={1}>{r.points.length > 1 ? `${kg(r.firstKg)} → ${kg(r.lastKg)}` : `Desde ${ddmm(r.points[0].date)}`}</T>
            </View>
            <Spark values={r.points.map((p) => p.maxLoad)} color={up >= 0 ? brand.accent : t.brasaText} width={56} height={26} />
            <View style={{ alignItems: 'flex-end', gap: 3, minWidth: 64 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 18 }}>{kg(r.lastKg)}</T>
              {r.newRecord ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: brand.sunrise }}>
                  <Icon name="trophy" size={11} color="#FFFFFF" strokeWidth={2.6} />
                  <T style={{ fontSize: 10, fontFamily: fonts.bold, color: '#FFFFFF' }}>Recorde</T>
                </View>
              ) : r.points.length > 1 && up !== 0 ? <Delta text={signed(up, up % 1 ? 1 : 0, ' kg')} good={up > 0} /> : r.lastKg >= r.recordKg ? <T v="caption" tone="muted">recorde</T> : null}
            </View>
          </Pressable>
        );
      })}
      {rows.length > 5 ? <Button title={all ? 'Mostrar menos' : `Ver todos (${rows.length})`} kind="ghost" full onPress={() => setAll((v) => !v)} /> : null}
    </Card>
  );
}

/** Progresso is built from glass: aurora behind, frosted cards in front, in light and dark. */
export default function ProgressoScreen() {
  const t = useTheme();
  return <ThemeScope palette={t.mode === 'dark' ? glassDark : glassLight}><ProgressoBody /></ThemeScope>;
}

function ProgressoBody() {
  const [period, setPeriod] = useState<Period>('month');
  const me = useMe();
  const q = useProgress(period);
  const strength = useStrength();
  const [sheet, setSheet] = useState(false);
  if (me.data && me.data.counts.activities === 0 && !q.data?.measurements.length) return <ProgressoVazio />;
  return (
    <Screen aurora refreshing={q.isRefetching} onRefresh={() => { q.refetch(); strength.refetch(); }}>
      <TopBar title="PROGRESSO" back={false} right={<IconButton name="cal" label="Escolher período" onPress={() => setPeriod(period === 'week' ? 'month' : period === 'month' ? 'year' : 'week')} />} />
      <Segmented items={[{ key: 'week', label: 'Semana' }, { key: 'month', label: 'Mês' }, { key: 'year', label: 'Ano' }]} value={period} onChange={setPeriod} />
      {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Pulso p={q.data!} />
          <Destaques p={q.data!} />
          <JejumCard />
          <Rotina p={q.data!} />
          <Composicao m={q.data!.measurements} onAdd={() => setSheet(true)} />
          <Medidas m={q.data!.measurements} heightCm={me.data?.profile.heightCm ?? null} onUpdate={() => setSheet(true)} />
          <Forca rows={strength.data ?? []} />
          <Resistencia p={q.data!} />
          <Pressable accessibilityRole="link" onPress={() => router.push('/conquistas')}>
            <GradientBox style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24 }}>
              <LevelBadge level={q.data!.level} size={52} />
              <T style={{ flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 14, color: brand.cacauText }}>Medalhas e nível</T>
              <Icon name="chev-r" size={20} />
            </GradientBox>
          </Pressable>
        </>
      )}
      <MeasurementsSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}

function Rotina({ p }: { p: Progress }) {
  const t = useTheme();
  const title = p.period === 'week' ? 'Rotina da semana' : p.period === 'month' ? `Rotina de ${monthName(p.from)}` : `Rotina de ${p.from.slice(0, 4)}`;
  const prevName = p.period === 'week' ? 'semana passada' : p.period === 'month' ? MONTHS3[(Number(p.from.slice(5, 7)) + 10) % 12] : String(Number(p.from.slice(0, 4)) - 1);
  return (
    <Card gap={20}>
      <H2 right={<Delta text={`${p.delta >= 0 ? '+' : '−'}${Math.abs(p.delta)} vs ${prevName}`} good={p.delta >= 0} />}>{title}</H2>
      <Bars values={p.buckets.map((b) => b.count)} labels={p.buckets.map((b) => b.label)} highlight={undefined}
        label={`Treinos por ${p.period === 'year' ? 'mês' : p.period === 'month' ? 'semana' : 'dia'}: ${p.buckets.map((b) => b.count).join(', ')}`} />
      {p.byType.length ? (
        <Row gap={14} wrap>
          {p.byType.map((b) => (
            <Row key={b.type} gap={6}>
              <Icon name={ACTIVITY[b.type]?.icon ?? 'plus'} size={16} color={t.text2} />
              <T v="caption" tone="text2">{b.n} {(ACTIVITY[b.type]?.label ?? b.type).toLowerCase()}</T>
            </Row>
          ))}
        </Row>
      ) : <T v="bodyS" tone="muted">Nenhum treino neste período ainda.</T>}
    </Card>
  );
}

const periodWord = (p: Progress) => (p.period === 'week' ? 'nesta semana' : p.period === 'month' ? `em ${monthName(p.from)}` : `em ${p.from.slice(0, 4)}`);
const activeText = (s: number) => (s >= 3600 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 60)} min`);

/** Hero: the period's workouts as a big number inside a gauge, with glass stat cards floating over its corners. */
function Pulso({ p }: { p: Progress }) {
  const goal = Math.max(1, p.week.goal);
  const weekFrac = p.week.done / goal;
  return (
    <View style={{ paddingTop: 26, paddingBottom: 34 }}>
      <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={{ borderRadius: 32, paddingTop: 34, paddingBottom: 46, alignItems: 'center', gap: 10, overflow: 'hidden',
          shadowColor: brand.deep, shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } }}>
        <Ring size={210} frac={weekFrac} stroke={10} track="rgba(255,255,255,0.28)" colors={['#FFFFFF', '#FFFFFF']}
          label={`${p.total} treinos ${periodWord(p)}. Semana: ${p.week.done} de ${goal}.`}>
          <T style={{ fontFamily: fonts.display, fontSize: 72, color: '#FFFFFF' }}>{String(p.total)}</T>
          <T style={{ fontSize: 13, fontFamily: fonts.medium, color: 'rgba(255,255,255,0.85)', textAlign: 'center' }}>{`treinos\n${periodWord(p)}`}</T>
        </Ring>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }}>
          <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} />
          <T style={{ fontSize: 13, fontFamily: fonts.medium, color: '#FFFFFF' }}>{`Semana: ${p.week.done} de ${goal} treinos`}</T>
        </View>
      </LinearGradient>
      <Float icon="flame" label="Sequência" value={String(p.streakDays)} unit=" dias" style={{ position: 'absolute', top: 0, right: -6 }} />
      <Float icon="clock" label="Tempo ativo" value={activeText(p.activeSeconds)} style={{ position: 'absolute', bottom: 0, left: -6 }} />
      <Pressable accessibilityRole="link" accessibilityLabel={`${p.level.label}, fase ${p.level.tier}. Ver conquistas`} onPress={() => router.push('/conquistas')}
        style={{ position: 'absolute', bottom: 0, right: -6 }}>
        <Float icon="medal" label={`Fase ${p.level.tier}`} value={p.level.label} />
      </Pressable>
    </View>
  );
}

/** Small frosted card that floats over the hero's edge. */
function Float({ icon, label, value, unit, style }: { icon: IconName; label: string; value: string; unit?: string; style?: object }) {
  const t = useTheme();
  return (
    <View style={[{ shadowColor: brand.deep, shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, style]}>
      <ThemeScope palette={(t.mode === 'dark' ? { ...glassDark, surface2: alpha(brand.cacauText, 0.72) } : { ...glassLight, surface2: 'rgba(255,255,255,0.82)' }) as Palette}>
        <Glass strong radius={22} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.1)' : alpha(brand.accent, 0.12) }}>
            <Icon name={icon} size={18} color={icon === 'flame' ? brand.brasaSolid : brand.accent} />
          </View>
          <View>
            <T style={{ fontSize: 11, fontFamily: fonts.medium }} tone="muted">{label}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 22 }}>{value}{unit ? <T style={{ fontSize: 12, fontFamily: fonts.medium }} tone="muted">{unit}</T> : null}</T>
          </View>
        </Glass>
      </ThemeScope>
    </View>
  );
}

/** Swipeable highlights: one frosted card each, with dots below. */
function Destaques({ p }: { p: Progress }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const cardW = Math.min(width, 520) - 40 - 56;
  const weights = p.measurements.filter((m) => m.weightKg != null);
  const lastW = weights[weights.length - 1], firstW = weights[0];
  const top = [...p.byType].sort((a, b) => b.n - a.n)[0];
  const paceDiff = p.pace.avgNow && p.pace.avgPrev ? p.pace.avgNow - p.pace.avgPrev : null;
  const items: { icon: IconName; title: string; value: string; sub: string; colors: readonly [string, string]; go?: () => void }[] = [];
  if (p.lastPr) items.push({ icon: 'trophy', title: 'Último recorde', value: p.lastPr.label, sub: `Em ${ddmm(p.lastPr.date)} · toque para compartilhar`, colors: [brand.sunrise, brand.heroAccent], go: () => router.push(`/compartilhar/${p.lastPr!.activityId}`) });
  if (p.pace.avgNow) items.push({ icon: 'run', title: 'Pace médio', value: `${pace(p.pace.avgNow)}/km`, sub: paceDiff != null ? `${Math.abs(paceDiff)} s/km ${paceDiff <= 0 ? 'mais rápido' : 'mais lento'} que o mês anterior` : 'Corridas dos últimos 30 dias', colors: [brand.accent, brand.accentSoft] });
  if (lastW) items.push({ icon: 'scale', title: 'Peso', value: `${num(lastW.weightKg!, 1)} kg`, sub: firstW && firstW !== lastW ? `${signed(lastW.weightKg! - firstW.weightKg!, 1, ' kg')} desde ${ddmm(firstW.date)}` : `Pesagem de ${ddmm(lastW.date)}`, colors: [brand.deep, brand.accent] });
  if (top) items.push({ icon: ACTIVITY[top.type]?.icon ?? 'plus', title: 'Mais feito', value: ACTIVITY[top.type]?.label ?? top.type, sub: `${top.n} ${top.n === 1 ? 'treino' : 'treinos'} ${periodWord(p)}`, colors: [brand.brasaSolid, brand.auroraMid] });
  if (!items.length) return null;
  return (
    <View style={{ gap: 12 }}>
      <H2>Destaques</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardW + 12} decelerationRate="fast"
        style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 14 }}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (cardW + 12)))} scrollEventThrottle={32}>
        {items.map((it) => (
          <Pressable key={it.title} disabled={!it.go} onPress={it.go} accessibilityRole={it.go ? 'button' : undefined} accessibilityLabel={`${it.title}: ${it.value}. ${it.sub}`}
            style={{ width: cardW, shadowColor: brand.deep, shadowOpacity: t.mode === 'light' ? 0.12 : 0, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }}>
            <Card gap={12} pad={18}>
              <Row gap={10}>
                <LinearGradient colors={it.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={it.icon} size={20} color="#FFFFFF" />
                </LinearGradient>
                <T style={{ flex: 1, fontSize: 14, fontFamily: fonts.medium }} tone="text2">{it.title}</T>
                {it.go ? <Icon name="chev-r" size={18} color={t.muted} /> : null}
              </Row>
              <T style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34 }} numberOfLines={1}>{it.value}</T>
              <T v="caption" tone="text2" numberOfLines={2}>{it.sub}</T>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
      <Row gap={6} style={{ justifyContent: 'center', marginTop: -4 }}>
        {items.map((it, i) => <View key={it.title} style={{ width: i === page ? 22 : 7, height: 7, borderRadius: 4, backgroundColor: i === page ? brand.accent : t.track }} />)}
      </Row>
    </View>
  );
}

function Composicao({ m, onAdd }: { m: Measurement[]; onAdd: () => void }) {
  const t = useTheme();
  const comp = m.filter((x) => x.weightKg != null || x.bodyFatPct != null).slice(-6);
  if (!comp.length) {
    return (
      <Card gap={14}>
        <H2>Composição corporal</H2>
        <T v="bodyS" tone="text2">Registre peso e gordura para acompanhar sua composição. A balança inteligente ainda não está conectada nesta versão.</T>
        <Button title="Registrar pesagem" kind="ghost" size="m" icon="scale" onPress={onAdd} />
      </Card>
    );
  }
  const last = comp[comp.length - 1], first = comp[0];
  const tiles: [string, keyof Measurement, string, number, string, boolean][] = [
    ['PESO', 'weightKg', ' kg', 1, brand.cacauText, false], ['GORDURA', 'bodyFatPct', ' %', 1, brand.brasaSolid, false],
    ['MASSA MUSCULAR', 'muscleKg', ' kg', 1, brand.accent, true], ['ÁGUA CORPORAL', 'waterPct', ' %', 1, brand.inkMuted, true],
  ];
  const series = (k: keyof Measurement) => comp.map((x) => x[k] as number | null).filter((v): v is number => v != null);
  const mus = comp.map((x) => (x.muscleKg != null && first.muscleKg != null ? +(x.muscleKg - first.muscleKg).toFixed(1) : null));
  const fat = comp.map((x) => (x.fatKg != null && first.fatKg != null ? +(x.fatKg - first.fatKg).toFixed(1) : null));
  const dMus = mus[mus.length - 1], dFat = fat[fat.length - 1];
  const all = [...mus, ...fat].filter((v): v is number => v != null);
  return (
    <Card gap={18}>
      <H2>Composição corporal</H2>
      <Pressable accessibilityRole="button" accessibilityLabel={`Pesagem de ${ddmm(last.date)}. Registrar nova pesagem`} onPress={onAdd}
        style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: t.surface2 }}>
        <Icon name={last.source === 'scale' ? 'scale' : 'edit'} size={16} color={t.text} />
        <T style={{ fontSize: 12, fontFamily: fonts.semibold }}>{last.source === 'scale' ? 'Balança' : 'Registro manual'} · pesagem de {ddmm(last.date)}</T>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(([l, k, u, d, color, upGood]) => {
          const v = last[k] as number | null; const f = first[k] as number | null;
          if (v == null) return null;
          const diff = f != null ? v - f : 0;
          const unitDelta = u.trim() === '%' ? ' pp' : ' kg';
          const s = series(k);
          return (
            <View key={l} style={{ width: '48%', flexGrow: 1, gap: 6, padding: 14, borderRadius: 18, backgroundColor: t.surfaceSunk }}>
              <Label>{l}</Label>
              <T style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 30 }}>{num(v, d)}<T style={{ fontFamily: fonts.display, fontSize: 15 }}>{u}</T></T>
              <Row gap={8}>
                <Delta text={signed(diff, 1, unitDelta)} good={diff === 0 || (diff > 0) === upGood} />
                <Spark values={s} color={t.mode === 'dark' && color === brand.cacauText ? brand.creme : color} />
              </Row>
            </View>
          );
        })}
      </View>
      {all.length > 1 && dMus != null && dFat != null ? (
        <View style={{ gap: 10 }}>
          <Label>{`Ganhos e perdas desde ${MONTHS3[Number(first.date.slice(5, 7)) - 1]} (kg)`}</Label>
          <LineChart series={[{ values: mus, color: brand.accent }, { values: fat, color: brand.brasaSolid, dashed: true }]} xLabels={comp.map((x) => MONTHS3[Number(x.date.slice(5, 7)) - 1])}
            min={Math.min(-0.5, ...all) - 0.3} max={Math.max(0.5, ...all) + 0.3} ticks={4} height={170} fmt={(v) => signed(Math.round(v * 10) / 10)}
            label={`Massa muscular ${signed(dMus)} kg e gordura ${signed(dFat)} kg desde a primeira pesagem`} />
          <T v="caption" tone="text2">
            Massa muscular <T v="caption" style={{ fontFamily: fonts.bold }}>{signed(dMus)} kg</T> · gordura <T v="caption" style={{ fontFamily: fonts.bold }}>{signed(dFat)} kg</T>.
            {dMus > 0 && dFat < 0 ? ' Ganhou músculo e perdeu gordura ao mesmo tempo.' : ''}
          </T>
          <Row gap={16}>
            <Legend color={brand.accent} text="Massa muscular" />
            <Legend color={brand.brasaSolid} text="Gordura" dashed />
          </Row>
        </View>
      ) : null}
    </Card>
  );
}

function Legend({ color, text, dashed }: { color: string; text: string; dashed?: boolean }) {
  return (
    <Row gap={6}>
      <View style={{ width: 18, borderTopWidth: 3, borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />
      <T v="caption" tone="text2">{text}</T>
    </Row>
  );
}

function Medidas({ m, heightCm, onUpdate }: { m: Measurement[]; heightCm: number | null; onUpdate: () => void }) {
  const t = useTheme();
  const withBody = m.filter((x) => x.waistCm != null || x.hipCm != null || x.armCm != null || x.thighCm != null);
  const last = withBody[withBody.length - 1], first = withBody[0];
  const rows: [string, string, string, boolean][] = [];
  if (heightCm) rows.push(['Altura', `${num(heightCm / 100, 2)} m`, '', true]);
  ([['Cintura', 'waistCm', false], ['Quadril', 'hipCm', false], ['Braço', 'armCm', true], ['Coxa', 'thighCm', true]] as const).forEach(([n, k, upGood]) => {
    const v = last?.[k];
    if (v == null) return;
    const d = first?.[k] != null && first !== last ? v - (first[k] as number) : 0;
    rows.push([n, `${num(v)} cm`, d ? signed(d, 0, ' cm') : '', d === 0 || (d > 0) === upGood]);
  });
  return (
    <Card gap={18}>
      <H2 right={<LinkMore label="Atualizar" onPress={onUpdate} />}>Medidas</H2>
      {rows.length ? rows.map(([n, v, d, good]) => (
        <Row key={n} gap={10} style={{ minHeight: 40, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <T style={{ flex: 1, fontSize: 15 }}>{n}</T>
          <T style={{ fontFamily: fonts.displayBold, fontSize: 20 }}>{v}</T>
          <View style={{ width: 74, alignItems: 'flex-end' }}>{d ? <Delta text={d} good={good} /> : null}</View>
        </Row>
      )) : <T v="bodyS" tone="muted">Nenhuma medida anotada ainda. Toque em Atualizar para registrar cintura, quadril, braço e coxa.</T>}
      <Note icon="lock">Suas medidas e fotos de progresso ficam só com você.</Note>
    </Card>
  );
}

function recordsRows(r: Records): [string, string, string][] {
  const out: [string, string, string][] = [];
  const d = (iso: string) => ddmm(iso);
  if (r.k1) out.push(['1 km', pace(r.k1.time), d(r.k1.date)]);
  if (r.k5) out.push(['5 km', clock(r.k5.time), d(r.k5.date)]);
  if (r.k10) out.push(['10 km', clock(r.k10.time), d(r.k10.date)]);
  if (r.half) out.push(['21 km', clock(r.half.time), d(r.half.date)]);
  if (r.longest) out.push(['Maior distância', `${km(r.longest.m, 1)} km`, d(r.longest.date)]);
  return out;
}

function Resistencia({ p }: { p: Progress }) {
  const t = useTheme();
  const series = p.pace.series.filter((s) => s.paceSPerKm);
  if (!series.length) return null;
  const vals = series.map((s) => s.paceSPerKm! / 60);
  const diff = p.pace.avgNow && p.pace.avgPrev ? p.pace.avgNow - p.pace.avgPrev : null;
  const recs = recordsRows(p.records);
  return (
    <Card gap={18}>
      <H2 right={<Row gap={6}><Icon name="run" size={16} color={t.text} /><T style={{ fontSize: 13, fontFamily: fonts.semibold }}>Corrida</T></Row>}>Resistência</H2>
      {p.lastPr ? (
        <Pressable accessibilityRole="link" onPress={() => router.push(`/compartilhar/${p.lastPr!.activityId}`)}>
          <Hero radius={20} pad={16} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <GradientBox style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name="trophy" size={26} /></GradientBox>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="label" color={brand.heroAccent}>NOVO RECORDE PESSOAL (PR)</T>
              <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 26, color: brand.creme }}>{p.lastPr.label}</T>
              <T v="caption" color={brand.heroMuted}>Em {ddmm(p.lastPr.date)}</T>
            </View>
          </Hero>
        </Pressable>
      ) : null}
      <View style={{ gap: 8 }}>
        <Row gap={8}>
          <Label>PACE MÉDIO POR CORRIDA (MIN/KM)</Label>
          <View style={{ flex: 1 }} />
          {diff != null ? <Delta text={`${diff <= 0 ? '−' : '+'}${Math.abs(diff)} s/km`} good={diff <= 0} /> : null}
        </Row>
        <LineChart series={[{ values: vals, color: t.text }]} xLabels={series.map((_, i) => (i === series.length - 1 ? 'última' : ''))} height={150} ticks={3}
          min={Math.min(...vals) - 0.1} max={Math.max(...vals) + 0.1} fmt={(v) => `${Math.floor(v)}'${String(Math.round((v - Math.floor(v)) * 60)).padStart(2, '0')}`}
          label={`Pace das últimas ${series.length} corridas, de ${pace(series[0].paceSPerKm)} para ${pace(series[series.length - 1].paceSPerKm)} por km`} />
        <T v="caption" tone="text2">
          Pace menor = mais rápido.{diff != null && diff < 0 ? ` Você está correndo ${Math.abs(diff)} segundos por km mais rápido que no mês anterior.` : ''}
        </T>
      </View>
      {recs.length ? (
        <View style={{ gap: 4 }}>
          <Label>SEUS RECORDES</Label>
          {recs.map(([n, v, d]) => (
            <Row key={n} gap={10} style={{ minHeight: 38, borderBottomWidth: 1, borderBottomColor: t.divider }}>
              <T style={{ flex: 1, fontSize: 15 }}>{n}</T>
              <T style={{ fontFamily: fonts.displayBold, fontSize: 20 }}>{v}</T>
              <T v="caption" tone="muted" style={{ width: 74, textAlign: 'right' }}>{d}</T>
            </Row>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function ProgressoVazio() {
  const t = useTheme();
  const steps: { icon: 'check' | 'dumbbell' | 'scale' | 'ruler'; text: string; ok: boolean; go?: () => void }[] = [
    { icon: 'check', text: 'Criar sua conta', ok: true },
    { icon: 'dumbbell', text: 'Fazer o primeiro treino', ok: false, go: () => router.push('/iniciar-treino') },
    { icon: 'scale', text: 'Registrar peso', ok: false },
    { icon: 'ruler', text: 'Anotar as medidas', ok: false },
  ];
  const [sheet, setSheet] = useState(false);
  return (
    <Screen>
      <TopBar title="PROGRESSO" back={false} />
      <EmptyHero icon="chart" title="SEU PROGRESSO COMEÇA HOJE" sub="Depois do primeiro treino, aqui aparecem sua rotina, seus recordes e sua evolução no corpo." />
      <Card gap={16}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 90, paddingHorizontal: 6 }}>
          {[30, 45, 38, 60, 52, 75, 68].map((h, i) => <View key={i} style={{ flex: 1, height: `${h}%`, borderRadius: 8, backgroundColor: t.track }} />)}
        </View>
        <T v="caption" tone="muted" center>Em 2 semanas de treino o gráfico ganha vida.</T>
      </Card>
      <Card gap={4}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>1 de 4</T>}>Primeiros passos</H2>
        {steps.map((s) => (
          <Pressable key={s.text} disabled={s.ok} onPress={s.go ?? (() => setSheet(true))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: t.divider }}>
            {s.ok ? <GradientBox style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={16} strokeWidth={3} /></GradientBox>
              : <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={s.icon} size={16} color={t.text} /></View>}
            <T style={{ flex: 1, fontSize: 15, fontFamily: s.ok ? fonts.body : fonts.semibold, textDecorationLine: s.ok ? 'line-through' : 'none', color: s.ok ? t.muted : t.text }}>{s.text}</T>
            {!s.ok ? <Icon name="chev-r" size={18} color={t.muted} /> : null}
          </Pressable>
        ))}
      </Card>
      <Button title="Fazer meu primeiro treino" icon="flame" full onPress={() => router.push('/iniciar-treino')} />
      <MeasurementsSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}

