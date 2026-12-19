import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useBookConsultation, useConsultPros, useMe, useProClient, useSlots } from '@/api/hooks';
import type { ConsultMode } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { firstName } from '@/components/Common';
import { MODE, whenText } from '@/components/Consult';
import { Field } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Label, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Book a consultation. The client picks one of their professionals; a professional opens it with ?clientId to book for a client. */
export default function AgendarConsulta() {
  const t = useTheme();
  const toast = useToast();
  const p = useLocalSearchParams<{ proId?: string; clientId?: string }>();
  const clientId = Number(p.clientId ?? 0);
  const pros = useConsultPros();
  const client = useProClient(clientId);
  const [proId, setProId] = useState(Number(p.proId ?? 0));
  useEffect(() => { if (!clientId && !proId && pros.data?.length) setProId(pros.data[0].id); }, [pros.data, clientId, proId]);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const [date, setDate] = useState(iso(days[0]));
  const [time, setTime] = useState<string | null>(null);
  const [mode, setMode] = useState<ConsultMode>('video');
  const [reason, setReason] = useState('');
  const bookFor = clientId ? client.data?.client.id : undefined;
  const me = useMe();
  const slots = useSlots(clientId ? me.data?.profile.id ?? 0 : proId, date); // a professional booking for a client sees their own agenda
  const book = useBookConsultation();
  useEffect(() => setTime(null), [date, proId]);

  const who = clientId ? client.data?.client : pros.data?.find((x) => x.id === proId);
  const submit = () => {
    if (!time) { toast('Escolha um horário.', 'error'); return; }
    book.mutate({ proId: clientId ? undefined : proId, clientId: bookFor, startsAt: `${date}T${time}`, mode, reason }, {
      onSuccess: (c) => { toast(`Consulta marcada: ${whenText(c.startsAt)}.`); router.back(); },
      onError: (e) => toast(e.message, 'error'),
    });
  };

  if (!clientId && pros.isLoading) return <Screen><TopBar title="AGENDAR CONSULTA" /><Loading /></Screen>;
  if (!clientId && (pros.isError && !pros.data)) return <Screen><TopBar title="AGENDAR CONSULTA" /><ErrorState error={pros.error} onRetry={() => pros.refetch()} /></Screen>;
  if (!clientId && !pros.data?.length) return <Screen><TopBar title="AGENDAR CONSULTA" /><Note icon="users">Você ainda não tem um profissional no StayOn. Quando alguém acompanhar seu treino ou dieta, dá para marcar consultas por aqui.</Note></Screen>;

  return (
    <Screen bottom={<Button title={time ? `Marcar ${whenText(`${date}T${time}`)}` : 'Escolha um horário'} icon="cal" full loading={book.isPending} disabled={!time} onPress={submit} />}>
      <TopBar title="AGENDAR CONSULTA" />
      <T v="bodyS" tone="text2">{clientId ? `Marque uma conversa com ${firstName(who?.name)} para revisar o plano.` : 'Marque uma conversa para atualizar seu plano. Na hora, a chamada abre direto pelo app.'}</T>

      {!clientId ? (
        <View style={{ gap: 8 }}>
          <Label>COM QUEM</Label>
          {pros.data!.map((x) => {
            const on = x.id === proId;
            return (
              <Pressable key={x.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setProId(x.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: t.surface, borderWidth: on ? 2 : 1, borderColor: on ? brand.accent : t.border }}>
                <Avatar initials={x.initials} url={x.avatarUrl} tone={x.avatarTone} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{x.name}</T>
                  <T v="caption" tone="muted">{x.kinds.map((k) => (k === 'training' ? 'seu treino' : 'sua dieta')).join(' e ')}</T>
                </View>
                {on ? <Icon name="check" size={20} color={brand.accent} strokeWidth={3} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Label>COMO</Label>
        <Row gap={8}>
          {(Object.keys(MODE) as ConsultMode[]).map((k) => {
            const on = mode === k;
            return (
              <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${MODE[k].label}. ${MODE[k].sub}`} onPress={() => setMode(k)}
                style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 18, alignItems: 'center', gap: 6, backgroundColor: on ? brand.accent : t.surface, borderWidth: 1, borderColor: on ? brand.accent : t.border }}>
                <Icon name={MODE[k].icon} size={22} color={on ? '#FFFFFF' : t.text} />
                <T style={{ fontSize: 13, fontFamily: fonts.bold, color: on ? '#FFFFFF' : t.text }}>{MODE[k].label}</T>
              </Pressable>
            );
          })}
        </Row>
      </View>

      <View style={{ gap: 8 }}>
        <Label>QUANDO</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {days.map((d) => {
            const k = iso(d), on = k === date;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setDate(k)}
                style={{ width: 56, paddingVertical: 10, borderRadius: 18, alignItems: 'center', gap: 2, backgroundColor: on ? brand.accent : t.surface, borderWidth: 1, borderColor: on ? brand.accent : t.border }}>
                <T style={{ fontSize: 11, fontFamily: fonts.semibold, color: on ? '#FFFFFF' : t.muted }}>{WD[d.getDay()]}</T>
                <T style={{ fontSize: 18, fontFamily: fonts.bold, color: on ? '#FFFFFF' : t.text }}>{d.getDate()}</T>
              </Pressable>
            );
          })}
        </ScrollView>
        {slots.isLoading ? <Loading /> : <TimeGrid slots={slots.data ?? null} time={time} setTime={setTime} />}
      </View>

      <Field label="Assunto (opcional)" value={reason} onChangeText={setReason} placeholder="Ex.: ajustar a dieta para a prova" multiline />
    </Screen>
  );
}

const ALL = Array.from({ length: 27 }, (_, i) => { const m = 7 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
function TimeGrid({ slots, time, setTime }: { slots: { time: string; free: boolean }[] | null; time: string | null; setTime: (t: string) => void }) {
  const t = useTheme();
  const list = slots ?? ALL.map((x) => ({ time: x, free: true }));
  if (!list.some((s) => s.free)) return <T v="bodyS" tone="muted">Sem horários livres nesse dia. Tente outro.</T>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {list.map((s) => {
        const on = s.time === time;
        return (
          <Pressable key={s.time} disabled={!s.free} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !s.free }} onPress={() => setTime(s.time)}
            style={{ width: '22.8%', height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? brand.accent : t.surface, borderWidth: 1, borderColor: on ? brand.accent : t.border, opacity: s.free ? 1 : 0.35 }}>
            <T style={{ fontSize: 14, fontFamily: fonts.bold, color: on ? '#FFFFFF' : t.text, textDecorationLine: s.free ? 'none' : 'line-through' }}>{s.time}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
