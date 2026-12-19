import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useFastActions, useFasting, useReminders } from '@/api/hooks';
import type { Fast } from '@/api/types';
import { Button } from '@/components/Button';
import { Chip, Segmented, Stepper } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { dur, hhmm, useNow, when } from '@/lib/fasting';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const H = 3600_000;
const STEP = 15 * 60_000;
const ABOUT: Record<number, string> = {
  6: 'Leve, bom para começar.', 8: 'Fácil de encaixar entre refeições.', 12: 'O mais comum: a noite toda.', 14: 'Um pouco mais longo, comum no 14:10.', 16: 'O mais usado: 16 h de jejum e 8 h para comer (16:8).', 24: 'Avançado. Só com orientação.',
};

/** Allowed and not allowed while fasting: shown before starting and during the fast. */
export function FastRules() {
  const t = useTheme();
  const line = (icon: IconName, color: string, text: string) => (
    <Row gap={10} style={{ alignItems: 'flex-start' }}>
      <Icon name={icon} size={18} color={color} strokeWidth={2.6} />
      <T v="bodyS" style={{ flex: 1 }}>{text}</T>
    </Row>
  );
  return (
    <Card gap={10}>
      <H2>Durante o jejum</H2>
      {line('check', brand.accent, 'Pode: água à vontade, com ou sem gás.')}
      {line('check', brand.accent, 'Pode: café preto, sem açúcar e sem adoçante.')}
      {line('check', brand.accent, 'Pode: chás sem açúcar e sem adoçante.')}
      {line('x', t.brasaText, 'Evite: açúcar, adoçante, leite, sucos, refrigerante (nem zero) e qualquer alimento.')}
      <Note icon="shield">Gestantes, quem amamenta, tem diabetes, usa remédios ou já teve transtorno alimentar: jejum só com orientação profissional. Se sentir tontura ou mal-estar, pare e coma algo leve.</Note>
    </Card>
  );
}

/** Intermittent fasting: choose 6, 8, 12, 14, 16 or 24 h, when it starts, follow it and end it. */
export default function Jejum() {
  const t = useTheme();
  const q = useFasting();
  const rem = useReminders();
  const now = useNow(15_000);
  if (q.isLoading) return <Screen><TopBar title="JEJUM" /><Loading /></Screen>;
  if (q.isError && !q.data) return <Screen><TopBar title="JEJUM" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const d = q.data!;
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title="JEJUM INTERMITENTE" />
      {d.current ? <Running f={d.current} now={now} /> : <StartForm hours={d.hours} now={now} />}
      {rem.data && (!rem.data.devices || !rem.data.fasting) ? (
        <Note icon="bell">{!rem.data.devices ? 'Ligue as notificações para saber quando o jejum começa e termina.' : 'Os avisos de jejum estão desligados.'} <T v="bodyS" style={{ fontFamily: fonts.bold, textDecorationLine: 'underline' }} onPress={() => router.push('/conta/lembretes')}>Abrir lembretes</T></Note>
      ) : null}
      <FastRules />
      {d.history.length ? (
        <Card gap={4}>
          <H2>{`Últimos jejuns · ${d.completedCount} completos`}</H2>
          {d.history.map((f) => (
            <Row key={f.id} gap={10} style={{ paddingVertical: 8 }}>
              <Icon name={f.completed ? 'check' : 'clock'} size={18} color={f.completed ? brand.accent : t.muted} strokeWidth={2.6} />
              <T v="bodyS" style={{ flex: 1 }}>{when(Date.parse(f.startedAt), now)}</T>
              <T v="bodyS" style={{ fontFamily: fonts.bold }}>{dur(f.fastedMin)}</T>
              <T v="caption" tone="muted">de {f.hours} h</T>
            </Row>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function StartForm({ hours, now }: { hours: number[]; now: number }) {
  const toast = useToast();
  const a = useFastActions();
  const [h, setH] = useState(12);
  const [mode, setMode] = useState<'now' | 'time'>('now');
  // Start chosen in 15-minute steps: earlier today (already fasting) or later (scheduled).
  const [offset, setOffset] = useState(0);
  const base = Math.round(now / STEP) * STEP;
  const start = mode === 'now' ? now : base + offset * STEP;
  const end = start + h * H;
  const go = () => a.start.mutate({ hours: h, startAt: mode === 'now' ? undefined : new Date(start).toISOString() }, {
    onSuccess: (f) => toast(f.status === 'scheduled' ? `Jejum marcado para ${when(start)}.` : `Jejum de ${h} h começou. Termina ${when(end)}.`),
    onError: (e) => toast(e.message, 'error'),
  });
  return (
    <>
      <Card gap={14}>
        <H2>Quanto tempo?</H2>
        <Row gap={8} wrap>{hours.map((x) => <Chip key={x} label={`${x} horas`} on={h === x} onPress={() => setH(x)} />)}</Row>
        <T v="bodyS" tone="text2">{ABOUT[h] ?? ''}</T>
        <H2>Quando começa?</H2>
        <Segmented items={[{ key: 'now', label: 'Agora' }, { key: 'time', label: 'Escolher horário' }]} value={mode} onChange={setMode} />
        {mode === 'time' ? (
          <Row gap={10}>
            <Stepper label={start < now ? 'COMEÇOU' : 'COMEÇA'} value={when(start, now)} onMinus={() => setOffset((o) => Math.max(-96, o - 1))} onPlus={() => setOffset((o) => Math.min(96, o + 1))} />
          </Row>
        ) : null}
        <Row gap={10} style={{ padding: 14, borderRadius: 16, backgroundColor: brand.accent + '14' }}>
          <Icon name="clock" size={20} color={brand.accent} />
          <T v="bodyS" style={{ flex: 1 }}>Termina <T v="bodyS" style={{ fontFamily: fonts.bold }}>{when(end, now)}</T>. Depois é só encerrar e comer.</T>
        </Row>
        <Button title={mode === 'time' && start > now + 60_000 ? 'Marcar jejum' : 'Começar jejum'} icon="clock" full loading={a.start.isPending} onPress={go} />
      </Card>
    </>
  );
}

function Running({ f, now }: { f: Fast; now: number }) {
  const t = useTheme();
  const toast = useToast();
  const a = useFastActions();
  const start = Date.parse(f.startedAt), end = Date.parse(f.plannedEnd);
  const total = end - start;
  const scheduled = start > now;
  const done = now >= end;
  const frac = scheduled ? 0 : Math.min(1, (now - start) / total);
  const err = (e: Error) => toast(e.message, 'error');
  const finish = () => Alert.alert(done ? 'Encerrar o jejum?' : 'Encerrar antes da hora?', done ? `Você completou ${f.hours} h. Quebre o jejum com algo leve.` : `Você fez ${dur(Math.round((now - start) / 60_000))} de ${f.hours} h. Fica salvo no histórico.`, [
    { text: 'Continuar', style: 'cancel' },
    { text: 'Encerrar', onPress: () => a.end.mutate(f.id, { onSuccess: () => toast(done ? 'Jejum concluído! 🎉' : 'Jejum encerrado.'), onError: err }) },
  ]);
  const cancel = () => Alert.alert('Cancelar o jejum?', 'Ele sai do histórico.', [{ text: 'Voltar', style: 'cancel' }, { text: 'Cancelar jejum', style: 'destructive', onPress: () => a.cancel.mutate(f.id, { onError: err }) }]);
  const moveStart = (d: number) => a.move.mutate({ id: f.id, startAt: new Date(start + d).toISOString() }, { onError: err });
  const moveEnd = (d: number) => a.move.mutate({ id: f.id, plannedEnd: new Date(end + d).toISOString() }, { onError: err });
  return (
    <Card gap={16}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Ring size={230} frac={frac} stroke={14} label={scheduled ? `Jejum começa ${when(start)}` : `${Math.round(frac * 100)}% do jejum`}>
          <View style={{ alignItems: 'center', gap: 2 }}>
            <T v="label" tone="muted">{scheduled ? 'COMEÇA EM' : done ? 'CONCLUÍDO' : 'FALTAM'}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 38 }}>{scheduled ? dur(Math.ceil((start - now) / 60_000)) : done ? `${f.hours} h ✓` : dur(Math.ceil((end - now) / 60_000))}</T>
            <T v="caption" tone="muted">{scheduled ? `jejum de ${f.hours} h` : `${dur(Math.round((now - start) / 60_000))} de ${f.hours} h`}</T>
          </View>
        </Ring>
        {done ? <T v="bodyS" style={{ fontFamily: fonts.bold, color: brand.accent }}>Você conseguiu! Pode encerrar e comer.</T> : null}
      </View>
      <Row gap={10}>
        <Stepper label="INÍCIO" value={`${when(start, now).replace(' às ', ' ')}`} onMinus={() => moveStart(-STEP)} onPlus={() => moveStart(STEP)} />
      </Row>
      <Row gap={10}>
        <Stepper label="FIM" value={`${when(end, now).replace(' às ', ' ')}`} onMinus={() => moveEnd(-STEP)} onPlus={() => moveEnd(STEP)} />
      </Row>
      <T v="caption" tone="muted" center>Ajuste de 15 em 15 minutos. Mudar o início leva o fim junto.</T>
      {scheduled ? <Button title="Cancelar jejum marcado" kind="outline" icon="x" full onPress={cancel} /> : (
        <>
          <Button title={done ? 'Encerrar e comer' : 'Encerrar jejum'} icon="check" full loading={a.end.isPending} onPress={finish} />
          <Button title="Cancelar (não salvar)" kind="ghost" size="m" full onPress={cancel} />
        </>
      )}
      <T v="caption" tone="muted" center style={{ color: t.muted }}>{`Começou ${when(start, now)} · termina ${hhmm(end)}`}</T>
    </Card>
  );
}
