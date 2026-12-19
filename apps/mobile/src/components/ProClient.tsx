import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { fileUrl } from '@/api/client';
import {
  useAskClientAi, useClearClientAi, useClientAi, useClientFiles, useClientProgress, useClientRoutine, useDeleteClientFile, useDeleteClientMeasure,
  useResummarizeFile, useSaveClientMeasure, useUploadClientFile,
} from '@/api/hooks';
import type { ClientFile, ClientFileKind, Measurement, UserCard } from '@/api/types';
import { Button } from '@/components/Button';
import { LineChart } from '@/components/Charts';
import { firstName, useMessageTo } from '@/components/Common';
import { Chip, Field } from '@/components/Controls';
import { ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Badge, Card, H2, IconTile, Note, ProgressBar, Row } from '@/components/Layout';
import { T } from '@/components/Text';
import { num } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const br = (d: string) => d.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const weekday = (d: string) => WD[new Date(`${d}T12:00:00`).getDay()];
const TYPE_ICON: Record<string, IconName> = { run: 'run', bike: 'bike', gym: 'dumbbell', strength: 'dumbbell', walk: 'walk', swim: 'swim', yoga: 'yoga' };
const fmtMin = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 60)} min`);

// ============================================================ Rotina
export function RoutineTab({ client }: { client: UserCard }) {
  const t = useTheme();
  const msg = useMessageTo();
  const [date, setDate] = useState<string | undefined>();
  const q = useClientRoutine(client.id, date);
  const d = q.data;
  const name = firstName(client.name);
  if (q.isLoading && !d) return <Loading />;
  if ((q.isError && !q.data) || !d) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const done = d.meals.filter((m) => m.done).length;
  const isToday = d.date === d.days[d.days.length - 1].date;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {d.days.map((day) => {
          const on = day.date === d.date;
          return (
            <Pressable key={day.date} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${weekday(day.date)} ${br(day.date)}${day.trained ? ', treinou' : ''}, ${day.meals} refeições`}
              onPress={() => setDate(day.date)}
              style={{ width: 54, paddingVertical: 10, borderRadius: 18, alignItems: 'center', gap: 4, backgroundColor: on ? brand.accent : t.surface, borderWidth: 1, borderColor: on ? brand.accent : t.border }}>
              <T style={{ fontSize: 11, fontFamily: fonts.semibold, color: on ? '#FFFFFF' : t.muted }}>{weekday(day.date)}</T>
              <T style={{ fontSize: 17, fontFamily: fonts.bold, color: on ? '#FFFFFF' : t.text }}>{day.date.slice(8)}</T>
              <Row gap={3}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: day.trained ? (on ? '#FFFFFF' : brand.brasaSolid) : 'transparent', borderWidth: 1, borderColor: on ? '#FFFFFF' : brand.brasaSolid }} />
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: day.meals ? (on ? '#FFFFFF' : brand.accent) : 'transparent', borderWidth: 1, borderColor: on ? '#FFFFFF' : brand.accent }} />
              </Row>
            </Pressable>
          );
        })}
      </ScrollView>
      <Row gap={14}>
        <Row gap={5}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: brand.brasaSolid }} /><T v="caption" tone="muted">treino</T></Row>
        <Row gap={5}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: brand.accent }} /><T v="caption" tone="muted">refeições</T></Row>
      </Row>

      <Card gap={0}>
        <H2 right={isToday ? <Badge text="hoje" /> : <T v="caption" tone="muted">{`${weekday(d.date)}, ${br(d.date)}`}</T>}>Treinos</H2>
        {d.activities.length ? d.activities.map((a, i) => (
          <Pressable key={a.id} accessibilityRole="button" onPress={() => router.push(`/treino-concluido/${a.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i === d.activities.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <IconTile name={TYPE_ICON[a.type] ?? 'zap'} gradient />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{a.title}</T>
              <T v="caption" tone="muted" numberOfLines={1}>{[a.time, fmtMin(a.durationS), a.distanceM ? `${num(a.distanceM / 1000, 1)} km` : null, a.setsCount ? `${a.setsCount} séries` : null].filter(Boolean).join(' · ')}</T>
              <Row gap={6} wrap>
                {a.isPr ? <Badge text={`PR: ${a.prLabel}`} gradient={brand.ouro} /> : null}
                {a.completion && a.completion.done < a.completion.total ? <Badge text={`fez ${a.completion.done} de ${a.completion.total} exercícios`} /> : null}
              </Row>
            </View>
            <Icon name="chev-r" size={18} color={t.muted} />
          </Pressable>
        )) : (
          <View style={{ paddingVertical: 12, gap: 4 }}>
            <T v="bodyS" tone="muted">{isToday ? `${name} ainda não treinou hoje.` : 'Nenhum treino nesse dia.'}</T>
            {d.planned.length ? <T v="caption" tone="text2">Planejado: {d.planned.map((p) => p.title).join(', ')}</T> : null}
          </View>
        )}
      </Card>

      <Card gap={0}>
        <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{done}/{d.meals.length}</T>}>Alimentação</H2>
        {d.meals.length ? d.meals.map((m, i) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: i === d.meals.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: m.free ? brand.sunrise : m.done ? brand.accent : 'transparent', borderWidth: m.done ? 0 : 1.5, borderColor: t.border }}>
              {m.done ? <Icon name={m.free ? 'spark' : 'check'} size={14} strokeWidth={3} color="#FFFFFF" /> : null}
            </View>
            <T style={{ width: 44, fontSize: 13, fontFamily: fonts.bold }} tone="text2">{m.time}</T>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{m.name}</T>
              <T v="caption" tone={m.free ? 'brasa' : 'muted'} numberOfLines={2}>{m.free ? `Refeição livre${m.freeNote ? `: ${m.freeNote}` : ''}` : m.done ? (m.chosen ?? 'Conforme o plano') : 'Não marcada'}</T>
            </View>
            {m.photoUrl ? <Image source={{ uri: fileUrl(m.photoUrl)! }} style={{ width: 40, height: 40, borderRadius: 10 }} accessibilityLabel={`Foto do prato: ${m.name}`} /> : null}
          </View>
        )) : <T v="bodyS" tone="muted" style={{ paddingVertical: 12 }}>Sem refeições no plano.</T>}
        <View style={{ gap: 8, paddingTop: 14 }}>
          <Row><T style={{ flex: 1, fontSize: 14, fontFamily: fonts.semibold }}>Água</T><T v="caption" tone="text2">{num(d.water.ml / 1000, 1)} de {num(d.water.target / 1000, 1)} L</T></Row>
          <ProgressBar frac={Math.min(1, d.water.ml / d.water.target)} height={8} />
          <T v="caption" tone="muted">Refeições livres nesta semana: {d.freeWeek.used} de {d.freeWeek.allowed}</T>
        </View>
      </Card>
      <Button title={`Mandar mensagem para ${name}`} icon="comment" kind="outline" full onPress={() => msg(client.id)} />
    </>
  );
}

// ============================================================ Evolução (medidas, circunferências, bioimpedância)
type Key = keyof Measurement;
const BODY: { k: Key; label: string; unit: string; good: 'down' | 'up' | null }[] = [
  { k: 'weightKg', label: 'Peso', unit: 'kg', good: null }, { k: 'bodyFatPct', label: 'Gordura', unit: '%', good: 'down' }, { k: 'muscleKg', label: 'Massa muscular', unit: 'kg', good: 'up' },
  { k: 'waterPct', label: 'Água corporal', unit: '%', good: 'up' }, { k: 'visceralFat', label: 'Gordura visceral', unit: 'nível', good: 'down' }, { k: 'bmrKcal', label: 'Metabolismo basal', unit: 'kcal', good: null },
];
const CIRC: { k: Key; label: string }[] = [
  { k: 'waistCm', label: 'Cintura' }, { k: 'hipCm', label: 'Quadril' }, { k: 'chestCm', label: 'Peito' }, { k: 'armCm', label: 'Braço' }, { k: 'thighCm', label: 'Coxa' }, { k: 'calfCm', label: 'Panturrilha' },
];
const val = (m: Measurement | undefined, k: Key) => (m ? (m[k] as number | null | undefined) ?? null : null);

export function ProgressTab({ client, meId }: { client: UserCard; meId: number }) {
  const t = useTheme();
  const toast = useToast();
  const q = useClientProgress(client.id);
  const del = useDeleteClientMeasure(client.id);
  const [open, setOpen] = useState(false);
  const [metric, setMetric] = useState<Key>('weightKg');
  if (q.isLoading) return <Loading />;
  if ((q.isError && !q.data) || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const ms = q.data;
  const first = ms[0], last = ms[ms.length - 1];
  const series = ms.filter((m) => val(m, metric) != null);
  const metricInfo = [...BODY, ...CIRC.map((c) => ({ ...c, unit: 'cm', good: 'down' as const }))].find((b) => b.k === metric)!;
  const dlt = (k: Key) => { const a = val(first, k), b = val(last, k); return a != null && b != null && ms.length > 1 ? b - a : null; };
  const deltaText = (d: number | null, unit: string) => (d == null || Math.abs(d) < 0.05 ? null : `${d > 0 ? '+' : '−'}${num(Math.abs(d), 1)} ${unit === '%' ? 'pts' : unit}`);
  return (
    <>
      <Button title="Registrar medidas" icon="ruler" full onPress={() => setOpen(true)} />
      {!last ? <Note icon="scale">{`Ainda não há medidas de ${firstName(client.name)}. Registre peso, circunferências e bioimpedância para acompanhar a evolução.`}</Note> : (
        <>
          <Card gap={12}>
            <H2 right={<T v="caption" tone="muted">{`última: ${br(last.date)}`}</T>}>Composição corporal</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {BODY.map((b) => {
                const v = val(last, b.k); const d = dlt(b.k);
                const good = d == null || b.good == null ? null : (b.good === 'down' ? d < 0 : d > 0);
                return (
                  <Pressable key={b.k} accessibilityRole="button" accessibilityState={{ selected: metric === b.k }} onPress={() => setMetric(b.k)}
                    style={{ width: '31.5%', padding: 10, borderRadius: 16, gap: 2, backgroundColor: t.surface2, borderWidth: metric === b.k ? 2 : 0, borderColor: brand.accent }}>
                    <T style={{ fontSize: 11 }} tone="muted" numberOfLines={1}>{b.label}</T>
                    <T style={{ fontSize: 18, fontFamily: fonts.bold }}>{v == null ? '—' : num(v, b.unit === 'kcal' || b.unit === 'nível' ? 0 : 1)}<T style={{ fontSize: 11 }} tone="muted">{v == null ? '' : ` ${b.unit}`}</T></T>
                    {deltaText(d, b.unit) ? <T style={{ fontSize: 11, fontFamily: fonts.bold, color: good == null ? t.text2 : good ? brand.okText : t.brasaText }}>{deltaText(d, b.unit)}</T> : null}
                  </Pressable>
                );
              })}
            </View>
          </Card>
          {series.length > 1 ? (
            <Card gap={8}>
              <H2>{`${metricInfo.label} ao longo do tempo`}</H2>
              <LineChart label={`${metricInfo.label} por data`} series={[{ values: series.map((m) => val(m, metric)), color: brand.accent }]} xLabels={series.map((m) => br(m.date))} fmt={(v) => num(v, 1)} />
            </Card>
          ) : null}
          <Card gap={0}>
            <H2 right={ms.length > 1 ? <T v="caption" tone="muted">{`desde ${br(first.date)}`}</T> : undefined}>Circunferências</H2>
            {CIRC.map((c, i) => {
              const v = val(last, c.k); const d = dlt(c.k);
              return (
                <Pressable key={c.k} onPress={() => setMetric(c.k)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: i === CIRC.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
                  <T style={{ flex: 1, fontSize: 15, fontFamily: metric === c.k ? fonts.bold : fonts.semibold }}>{c.label}</T>
                  {deltaText(d, 'cm') ? <T style={{ fontSize: 12, fontFamily: fonts.bold, marginRight: 10, color: d! < 0 ? brand.okText : t.text2 }}>{deltaText(d, 'cm')}</T> : null}
                  <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{v == null ? '—' : `${num(v, 1)} cm`}</T>
                </Pressable>
              );
            })}
          </Card>
          <Card gap={0}>
            <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{ms.length}</T>}>Histórico</H2>
            {[...ms].reverse().map((m, i) => (
              <Pressable key={m.id} onLongPress={() => {
                if (m.authorId !== meId) return;
                Alert.alert('Apagar medida?', `Registro de ${br(m.date)}`, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: () => del.mutate(m.id, { onError: (e) => toast(e.message, 'error') }) }]);
              }} style={{ paddingVertical: 11, gap: 2, borderBottomWidth: i === ms.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
                <Row><T style={{ flex: 1, fontSize: 14, fontFamily: fonts.semibold }}>{br(m.date)}</T><T v="caption" tone="muted">{m.authorName ? `por ${firstName(m.authorName)}` : m.source === 'scale' ? 'balança' : 'pelo cliente'}</T></Row>
                <T v="caption" tone="text2">{[m.weightKg && `${num(m.weightKg, 1)} kg`, m.bodyFatPct && `${num(m.bodyFatPct, 1)}% gordura`, m.muscleKg && `${num(m.muscleKg, 1)} kg músculo`, m.waistCm && `cintura ${num(m.waistCm, 1)}`].filter(Boolean).join(' · ')}</T>
              </Pressable>
            ))}
          </Card>
        </>
      )}
      <MeasureSheet client={client} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const FIELDS: { k: Key; label: string; unit: string }[] = [
  { k: 'weightKg', label: 'Peso', unit: 'kg' }, { k: 'bodyFatPct', label: 'Gordura', unit: '%' }, { k: 'muscleKg', label: 'Massa muscular', unit: 'kg' }, { k: 'waterPct', label: 'Água', unit: '%' },
  { k: 'visceralFat', label: 'Gordura visceral', unit: 'nível' }, { k: 'bmrKcal', label: 'Metab. basal', unit: 'kcal' },
  { k: 'waistCm', label: 'Cintura', unit: 'cm' }, { k: 'hipCm', label: 'Quadril', unit: 'cm' }, { k: 'chestCm', label: 'Peito', unit: 'cm' },
  { k: 'armCm', label: 'Braço', unit: 'cm' }, { k: 'thighCm', label: 'Coxa', unit: 'cm' }, { k: 'calfCm', label: 'Panturrilha', unit: 'cm' },
];
function MeasureSheet({ client, visible, onClose }: { client: UserCard; visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const save = useSaveClientMeasure(client.id);
  const [v, setV] = useState<Record<string, string>>({});
  const submit = () => {
    const body: Record<string, number | string> = { source: v.weightKg && v.bodyFatPct ? 'scale' : 'manual' };
    for (const f of FIELDS) { const n = Number((v[f.k] ?? '').replace(',', '.')); if (v[f.k] && !Number.isNaN(n)) body[f.k] = n; }
    if (Object.keys(body).length === 1) { toast('Preencha pelo menos uma medida.', 'error'); return; }
    save.mutate(body as Partial<Measurement>, { onSuccess: () => { setV({}); onClose(); toast(`Medidas de ${firstName(client.name)} registradas.`); }, onError: (e) => toast(e.message, 'error') });
  };
  const group = (title: string, from: number, to: number) => (
    <View style={{ gap: 8 }}>
      <T v="label" tone="muted">{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FIELDS.slice(from, to).map((f) => (
          <Field key={f.k} label={`${f.label} (${f.unit})`} value={v[f.k] ?? ''} onChangeText={(s) => setV((o) => ({ ...o, [f.k]: s }))} keyboardType="decimal-pad" containerStyle={{ width: '48%' }} />
        ))}
      </View>
    </View>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title={`Medidas de ${firstName(client.name)}`}>
      <ScrollView style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
        {group('BIOIMPEDÂNCIA', 0, 6)}
        {group('CIRCUNFERÊNCIAS', 6, 12)}
        <T v="caption" tone="muted">Preencha só o que mediu hoje. {firstName(client.name)} vê a evolução no Progresso.</T>
      </ScrollView>
      <Button title="Salvar medidas" icon="check" full loading={save.isPending} onPress={submit} />
    </Sheet>
  );
}

// ============================================================ Anexos + IA
const KINDS: { k: ClientFileKind; label: string }[] = [{ k: 'exame', label: 'Exame' }, { k: 'bioimpedancia', label: 'Bioimpedância' }, { k: 'avaliacao', label: 'Avaliação' }, { k: 'outro', label: 'Outro' }];

export function FilesAiTab({ client }: { client: UserCard }) {
  const name = firstName(client.name);
  return (
    <>
      <AskCard client={client} />
      <FilesCard client={client} />
      <Note icon="shield">{`Os anexos de ${name} ficam visíveis só para você. A IA resume e responde com base neles e no que ${name} registra no app; ela não substitui avaliação médica.`}</Note>
    </>
  );
}

function AskCard({ client }: { client: UserCard }) {
  const t = useTheme();
  const toast = useToast();
  const name = firstName(client.name);
  const q = useClientAi(client.id);
  const ask = useAskClientAi(client.id);
  const clear = useClearClientAi(client.id);
  const [text, setText] = useState('');
  const send = (s: string) => { const c = s.trim(); if (!c || ask.isPending) return; setText(''); ask.mutate(c, { onError: (e) => { setText(c); toast(e.message, 'error'); } }); };
  const msgs = q.data ?? [];
  const suggestions = [`Como está indo a ${name}?`, 'Resumo dos exames', 'Como está a dieta?', 'E os treinos?', 'Evolução das medidas'];
  return (
    <Card gap={12}>
      <Row gap={10}>
        <IconTile name="spark" gradient />
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 17, fontFamily: fonts.bold }}>{`Pergunte sobre ${name}`}</T>
          <T v="caption" tone="muted">Treinos, alimentação, medidas e anexos</T>
        </View>
        {msgs.length ? <Pressable accessibilityRole="button" accessibilityLabel="Limpar conversa" onPress={() => clear.mutate()} hitSlop={10}><Icon name="refresh" size={20} color={t.muted} /></Pressable> : null}
      </Row>
      {msgs.map((m) => (
        <View key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'stretch', maxWidth: m.role === 'user' ? '85%' : '100%', padding: 12, borderRadius: 16, backgroundColor: m.role === 'user' ? brand.accent : t.surface2 }}>
          <T v="bodyS" style={{ color: m.role === 'user' ? '#FFFFFF' : t.text }}>{m.content}</T>
        </View>
      ))}
      {ask.isPending ? <Row gap={8}><ActivityIndicator color={brand.accent} /><T v="caption" tone="muted">Analisando os dados…</T></Row> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {suggestions.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}
      </ScrollView>
      <Field value={text} onChangeText={setText} placeholder={`Ex.: ${name} está dormindo bem?`} onSubmitEditing={() => send(text)} returnKeyType="send"
        right={<Pressable accessibilityRole="button" accessibilityLabel="Enviar pergunta" onPress={() => send(text)} hitSlop={8}><Icon name="send" size={20} color={brand.accent} /></Pressable>} />
    </Card>
  );
}

function FilesCard({ client }: { client: UserCard }) {
  const t = useTheme();
  const toast = useToast();
  const q = useClientFiles(client.id);
  const up = useUploadClientFile(client.id);
  const del = useDeleteClientFile(client.id);
  const again = useResummarizeFile(client.id);
  const [picked, setPicked] = useState<{ uri: string; name: string; mime: string } | null>(null);
  const [kind, setKind] = useState<ClientFileKind>('exame');
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    setPicked({ uri: a.uri, name: a.name, mime: a.mimeType ?? (a.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg') });
    setTitle(a.name.replace(/\.[a-z0-9]+$/i, ''));
  };
  const send = () => {
    if (!picked) return;
    up.mutate({ ...picked, kind, note, title }, {
      onSuccess: (f) => { setPicked(null); setNote(''); setOpenId(f.id); toast('Anexo salvo e resumido.'); },
      onError: (e) => toast(e.message, 'error'),
    });
  };
  const remove = (f: ClientFile) => Alert.alert('Apagar anexo?', f.name, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: () => del.mutate(f.id, { onError: (e) => toast(e.message, 'error') }) }]);
  return (
    <Card gap={12}>
      <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{q.data?.length ?? 0}</T>}>Anexos</H2>
      <Button title="Adicionar anexo" icon="plus" kind="outline" full onPress={pick} />
      {q.isLoading ? <Loading /> : q.data?.length ? q.data.map((f) => {
        const open = openId === f.id;
        return (
          <View key={f.id} style={{ borderRadius: 18, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpenId(open ? null : f.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
              <IconTile name={f.mime === 'application/pdf' ? 'box' : 'image'} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{f.name}</T>
                <T v="caption" tone="muted">{`${KINDS.find((k) => k.k === f.kind)?.label ?? 'Outro'} · ${br(f.createdAt)}`}</T>
              </View>
              <Icon name={open ? 'chev-d' : 'chev-r'} size={18} color={t.muted} />
            </Pressable>
            {open ? (
              <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }}>
                <View style={{ padding: 12, borderRadius: 14, backgroundColor: t.surface2, gap: 6 }}>
                  <Row gap={6}><Icon name="spark" size={14} color={brand.accent} /><T v="label" color={brand.accent}>RESUMO DA IA</T></Row>
                  <T v="bodyS">{f.summary || 'Sem resumo ainda.'}</T>
                </View>
                {f.note ? <T v="caption" tone="text2">{`Sua nota: ${f.note}`}</T> : null}
                <Row gap={8}>
                  <Button title="Abrir" icon="eye" kind="outline" size="m" onPress={() => Linking.openURL(fileUrl(f.url)!)} style={{ flex: 1 }} />
                  <Button title="Resumir de novo" icon="refresh" kind="outline" size="m" loading={again.isPending && again.variables === f.id} onPress={() => again.mutate(f.id, { onError: (e) => toast(e.message, 'error') })} style={{ flex: 1.4 }} />
                  <Pressable accessibilityRole="button" accessibilityLabel={`Apagar ${f.name}`} onPress={() => remove(f)} style={{ width: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="trash" size={20} color={t.brasaText} /></Pressable>
                </Row>
              </View>
            ) : null}
          </View>
        );
      }) : <T v="bodyS" tone="muted">Exames, laudos de bioimpedância ou avaliações em PDF ou foto. A IA resume cada um.</T>}

      <Sheet visible={!!picked} onClose={() => setPicked(null)} title="Novo anexo">
        <View style={{ gap: 14 }}>
          <Field label="Nome" value={title} onChangeText={setTitle} />
          <View style={{ gap: 8 }}>
            <T v="label" tone="muted">TIPO</T>
            <Row gap={8} wrap>{KINDS.map((k) => <Chip key={k.k} label={k.label} on={kind === k.k} onPress={() => setKind(k.k)} />)}</Row>
          </View>
          <Field label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ex.: pedido da médica, antes da prova" multiline />
          <Button title={up.isPending ? 'Enviando e resumindo…' : 'Salvar e resumir'} icon="spark" full loading={up.isPending} onPress={send} />
        </View>
      </Sheet>
    </Card>
  );
}
