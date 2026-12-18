import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMe, useProgress } from '@/api/hooks';
import type { Measurement, Progress, Records } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { Bars, LineChart, Spark } from '@/components/Charts';
import { Segmented } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { LevelBadge } from '@/components/Gamification';
import { ACTIVITY, Icon } from '@/components/Icon';
import { Card, Delta, GradientBox, H2, Hero, Label, LinkMore, Note, Row, Screen, Stat, TopBar } from '@/components/Layout';
import { MeasurementsSheet } from '@/components/Measurements';
import { T } from '@/components/Text';
import { clock, ddmm, km, monthName, num, pace } from '@/lib/format';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Period = 'week' | 'month' | 'year';
const MONTHS3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const signed = (v: number, d = 1, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}${unit}`;

export default function ProgressoScreen() {
  const [period, setPeriod] = useState<Period>('month');
  const me = useMe();
  const q = useProgress(period);
  const [sheet, setSheet] = useState(false);
  if (me.data && me.data.counts.activities === 0 && !q.data?.measurements.length) return <ProgressoVazio />;
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title="PROGRESSO" back={false} right={<IconButton name="cal" label="Escolher período" onPress={() => setPeriod(period === 'week' ? 'month' : period === 'month' ? 'year' : 'week')} />} />
      <Segmented items={[{ key: 'week', label: 'Semana' }, { key: 'month', label: 'Mês' }, { key: 'year', label: 'Ano' }]} value={period} onChange={setPeriod} />
      {q.isLoading ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Rotina p={q.data!} />
          <Composicao m={q.data!.measurements} onAdd={() => setSheet(true)} />
          <Medidas m={q.data!.measurements} heightCm={me.data?.profile.heightCm ?? null} onUpdate={() => setSheet(true)} />
          <Resistencia p={q.data!} />
          <Pressable accessibilityRole="link" onPress={() => router.push('/conquistas')}>
            <GradientBox style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24 }}>
              <LevelBadge level={q.data!.level} size={52} />
              <T style={{ flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 14, color: '#2E140A' }}>Medalhas e nível</T>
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
  const h = Math.round(p.activeSeconds / 3600);
  return (
    <Card gap={20}>
      <H2 right={<Delta text={`${p.delta >= 0 ? '+' : '−'}${Math.abs(p.delta)} vs ${prevName}`} good={p.delta >= 0} />}>{title}</H2>
      <Row gap={16} style={{ justifyContent: 'space-between' }}>
        <Stat value={String(p.total)} label="TREINOS" size={40} />
        <Stat value={String(p.streakDays)} unit=" dias" label="SEQUÊNCIA" size={40} />
        <Stat value={h ? `${h}h` : `${Math.round(p.activeSeconds / 60)}`} unit={h ? '' : ' min'} label="ATIVA" size={40} />
      </Row>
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
    ['PESO', 'weightKg', ' kg', 1, '#2E140A', false], ['GORDURA', 'bodyFatPct', ' %', 1, '#E2364C', false],
    ['MASSA MUSCULAR', 'muscleKg', ' kg', 1, '#FFA21A', true], ['ÁGUA CORPORAL', 'waterPct', ' %', 1, '#7A5646', true],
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
                <Spark values={s} color={t.mode === 'dark' && color === '#2E140A' ? '#FFF3E3' : color} />
              </Row>
            </View>
          );
        })}
      </View>
      {all.length > 1 && dMus != null && dFat != null ? (
        <View style={{ gap: 10 }}>
          <Label>{`GANHOS E PERDAS DESDE ${MONTHS3[Number(first.date.slice(5, 7)) - 1].toUpperCase()} (KG)`}</Label>
          <LineChart series={[{ values: mus, color: '#FFA21A' }, { values: fat, color: '#E2364C', dashed: true }]} xLabels={comp.map((x) => MONTHS3[Number(x.date.slice(5, 7)) - 1])}
            min={Math.min(-0.5, ...all) - 0.3} max={Math.max(0.5, ...all) + 0.3} ticks={4} height={170} fmt={(v) => signed(Math.round(v * 10) / 10)}
            label={`Massa muscular ${signed(dMus)} kg e gordura ${signed(dFat)} kg desde a primeira pesagem`} />
          <T v="caption" tone="text2">
            Massa muscular <T v="caption" style={{ fontFamily: fonts.bold }}>{signed(dMus)} kg</T> · gordura <T v="caption" style={{ fontFamily: fonts.bold }}>{signed(dFat)} kg</T>.
            {dMus > 0 && dFat < 0 ? ' Ganhou músculo e perdeu gordura ao mesmo tempo.' : ''}
          </T>
          <Row gap={16}>
            <Legend color="#FFA21A" text="Massa muscular" />
            <Legend color="#E2364C" text="Gordura" dashed />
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
              <T v="label" color="#FFC23D">NOVO RECORDE PESSOAL (PR)</T>
              <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 26, color: '#FFF3E3' }}>{p.lastPr.label.toUpperCase()}</T>
              <T v="caption" color="#F2D9C2">Em {ddmm(p.lastPr.date)}</T>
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

