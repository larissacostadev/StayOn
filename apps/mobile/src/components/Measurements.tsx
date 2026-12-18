import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useDeleteMeasurement, useMeasurements, useSaveMeasurement } from '@/api/hooks';
import type { Measurement } from '@/api/types';
import { brDate, isoFromBr, num, todayISO } from '@/lib/format';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Field } from './Controls';
import { Sheet, useToast } from './Feedback';
import { Icon } from './Icon';
import { Label, Row } from './Layout';
import { T } from './Text';

const FIELDS = [
  ['weightKg', 'Peso (kg)'], ['bodyFatPct', 'Gordura (%)'], ['muscleKg', 'Massa muscular (kg)'], ['waterPct', 'Água corporal (%)'],
  ['waistCm', 'Cintura (cm)'], ['hipCm', 'Quadril (cm)'], ['armCm', 'Braço (cm)'], ['thighCm', 'Coxa (cm)'],
] as const;
type Key = (typeof FIELDS)[number][0];

/** Create / edit / delete body measurements (manual entries; scale sync is not connected yet). */
export function MeasurementsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const toast = useToast();
  const list = useMeasurements();
  const save = useSaveMeasurement();
  const del = useDeleteMeasurement();
  const [editing, setEditing] = useState<Measurement | null>(null);
  const [date, setDate] = useState(brDate(todayISO()));
  const [vals, setVals] = useState<Record<Key, string>>({} as Record<Key, string>);
  const [err, setErr] = useState<string | null>(null);

  const load = (m: Measurement | null) => {
    setEditing(m);
    setDate(brDate(m?.date ?? todayISO()));
    setVals(Object.fromEntries(FIELDS.map(([k]) => [k, m?.[k] != null ? num(m[k] as number, 1).replace(/,0$/, '') : ''])) as Record<Key, string>);
    setErr(null);
  };
  useEffect(() => { if (visible) load(null); }, [visible]);

  const submit = () => {
    const iso = isoFromBr(date.trim());
    if (!iso) return setErr('Data no formato DD/MM/AAAA.');
    const body: Record<string, unknown> = { date: iso };
    let any = false;
    for (const [k, l] of FIELDS) {
      const s = vals[k]?.trim();
      if (!s) { body[k] = null; continue; }
      const n = Number(s.replace(',', '.'));
      if (!Number.isFinite(n)) return setErr(`${l}: use só números.`);
      body[k] = n; any = true;
    }
    if (!any) return setErr('Preencha pelo menos uma medida.');
    save.mutate({ ...(body as Partial<Measurement>), id: editing?.id }, {
      onSuccess: () => { toast(editing ? 'Medição atualizada.' : 'Medição registrada.'); load(null); },
      onError: (e) => setErr(e.message),
    });
  };
  const remove = (m: Measurement) => Alert.alert('Excluir medição?', `Registro de ${brDate(m.date)}.`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: () => del.mutate(m.id, { onSuccess: () => { toast('Medição excluída.'); if (editing?.id === m.id) load(null); }, onError: (e) => toast(e.message, 'error') }) },
  ]);

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'EDITAR MEDIÇÃO' : 'ATUALIZAR MEDIDAS'}>
      <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
        <Field label="Data" value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {FIELDS.map(([k, l]) => (
            <Field key={k} label={l} value={vals[k] ?? ''} onChangeText={(v) => setVals((o) => ({ ...o, [k]: v }))} keyboardType="decimal-pad" containerStyle={{ width: '48%', flexGrow: 1 }} />
          ))}
        </View>
        {err ? <T v="caption" tone="brasa">{err}</T> : null}
        <Row gap={8}>
          {editing ? <Button title="Cancelar" kind="ghost" onPress={() => load(null)} /> : null}
          <Button title={editing ? 'Salvar alterações' : 'Salvar medição'} icon="check" full loading={save.isPending} onPress={submit} />
        </Row>
        {list.data?.length ? (
          <View style={{ gap: 4, marginTop: 8 }}>
            <Label>HISTÓRICO</Label>
            {list.data.map((m) => (
              <Row key={m.id} gap={10} style={{ minHeight: 52, borderBottomWidth: 1, borderBottomColor: t.divider }}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{brDate(m.date)}</T>
                  <T v="caption" tone="muted" numberOfLines={1}>
                    {[m.weightKg != null && `${num(m.weightKg, 1)} kg`, m.bodyFatPct != null && `${num(m.bodyFatPct, 1)}% gordura`, m.waistCm != null && `cintura ${num(m.waistCm)} cm`].filter(Boolean).join(' · ') || 'Medidas'}
                    {m.source === 'scale' ? ' · balança' : ''}
                  </T>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Editar medição de ${brDate(m.date)}`} hitSlop={6} onPress={() => load(m)} style={{ padding: 8 }}><Icon name="edit" size={20} color={t.text} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Excluir medição de ${brDate(m.date)}`} hitSlop={6} onPress={() => remove(m)} style={{ padding: 8 }}><Icon name="trash" size={20} color={t.brasaText} /></Pressable>
              </Row>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}
