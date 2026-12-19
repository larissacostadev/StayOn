import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useMe, useReminders, useSaveReminders, useUpdateSettings } from '@/api/hooks';
import type { ReminderSettings } from '@/api/types';
import { Button } from '@/components/Button';
import { WEEKDAYS } from '@/components/Common';
import { Chip, Stepper, Switch } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { disablePush, enablePush, pushState, type PushState } from '@/lib/push';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const SLOTS: Record<string, string> = { 'Manhã cedo': '06:30', 'Almoço': '12:00', 'Fim do dia': '18:30' };
const EVERY = [{ v: 60, l: '1 h' }, { v: 90, l: '1h30' }, { v: 120, l: '2 h' }, { v: 180, l: '3 h' }];
const LEAD = [{ v: 0, l: 'Na hora' }, { v: 10, l: '10 min antes' }, { v: 30, l: '30 min antes' }];
const shift = (hhmm: string, d: number) => { const [h, m] = hhmm.split(':').map(Number); const n = Math.min(23 * 60 + 30, Math.max(5 * 60, h * 60 + m + d)); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
const slotName = (s: string | null) => (s ? s.split('·')[0].trim() : 'Fim do dia');

/** Water, meal and training reminders, sent to this phone as notifications (Web Push). */
export default function Lembretes() {
  const t = useTheme();
  const toast = useToast();
  const q = useReminders();
  const save = useSaveReminders();
  const me = useMe();
  const saveMe = useUpdateSettings();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushState().then(setState).catch(() => setState('unsupported')); }, []);

  if (q.isLoading || me.isLoading || !state) return <Screen><TopBar title="LEMBRETES" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="LEMBRETES" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const s = q.data;
  const p = me.data!.profile;
  const set = (b: Partial<ReminderSettings>) => save.mutate(b, { onError: (e) => toast(e.message, 'error') });
  const workoutOn = p.notifications?.reminders !== false;
  const slot = slotName(p.reminderSlot);

  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enablePush(s.publicKey);
      setState(r);
      if (r === 'on') { q.refetch(); toast('Notificações ligadas neste aparelho.'); }
      else if (r === 'denied') toast('As notificações foram bloqueadas. Veja como liberar abaixo.', 'error');
    } catch (e) { toast((e as Error).message || 'Não deu para ligar as notificações.', 'error'); } finally { setBusy(false); }
  };
  const turnOff = async () => { setBusy(true); try { setState(await disablePush()); q.refetch(); toast('Notificações desligadas neste aparelho.'); } finally { setBusy(false); } };
  const test = async () => {
    try { const r = await api<{ sent: number }>('/push/test', { method: 'POST' }); toast(r.sent ? 'Teste enviado. Deve chegar em alguns segundos.' : 'Nenhum aparelho recebeu. Desligue e ligue de novo.', r.sent ? undefined : 'error'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  const toggle = (title: string, sub: string, on: boolean, onChange: (v: boolean) => void) => (
    <Row gap={12}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{title}</T>
        <T style={{ fontSize: 12 }} tone="muted">{sub}</T>
      </View>
      <Switch value={on} onChange={onChange} label={title} />
    </Row>
  );
  const days = (p.trainingDays ?? []).map((d) => WEEKDAYS[d]).join(', ');

  return (
    <Screen>
      <TopBar title="LEMBRETES" />
      <Card gap={12}>
        <Row gap={12}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: state === 'on' ? t.okBg : t.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell" size={22} color={state === 'on' ? brand.accent : t.text} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{state === 'on' ? 'Notificações ligadas' : 'Notificações neste aparelho'}</T>
            <T v="caption" tone="muted">{state === 'on' ? `${s.devices} ${s.devices === 1 ? 'aparelho recebe' : 'aparelhos recebem'} seus lembretes.` : 'Para os lembretes chegarem mesmo com o app fechado.'}</T>
          </View>
        </Row>
        {state === 'off' ? <Button title="Ligar notificações" icon="bell" full loading={busy} onPress={turnOn} /> : null}
        {state === 'on' ? (
          <Row gap={8}>
            <Button title="Enviar teste" kind="outline" icon="send" onPress={test} />
            <Button title="Desligar aqui" kind="ghost" loading={busy} onPress={turnOff} />
          </Row>
        ) : null}
        {state === 'install' ? (
          <Note icon="phone">No iPhone, os lembretes só chegam com o StayOn na Tela de Início. No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra pelo ícone e volte aqui.</Note>
        ) : state === 'denied' ? (
          <Note icon="lock">As notificações estão bloqueadas. No iPhone: Ajustes › Notificações › StayOn › Permitir Notificações. Depois volte aqui.</Note>
        ) : state === 'unsupported' ? (
          <Note icon="bell">Este navegador não recebe notificações. No iPhone, use o StayOn pela Tela de Início (iOS 16.4 ou mais novo).</Note>
        ) : state === 'native' ? (
          <Note icon="bell">Neste app, os lembretes ainda não estão disponíveis. Use o StayOn pela Tela de Início do iPhone para recebê-los.</Note>
        ) : null}
      </Card>

      <Card gap={14}>
        {toggle('Água', s.water ? `A cada ${EVERY.find((e) => e.v === s.waterEvery)?.l ?? `${s.waterEvery} min`}, das ${s.waterFrom} às ${s.waterTo}. Para quando bater a meta.` : 'Desligado', s.water, (v) => set({ water: v }))}
        {s.water ? (
          <>
            <Row gap={8} wrap>{EVERY.map((e) => <Chip key={e.v} label={`A cada ${e.l}`} on={s.waterEvery === e.v} onPress={() => set({ waterEvery: e.v })} />)}</Row>
            <Row gap={10}>
              <Stepper label="DAS" value={s.waterFrom} onMinus={() => set({ waterFrom: shift(s.waterFrom, -30) })} onPlus={() => { const n = shift(s.waterFrom, 30); if (n < s.waterTo) set({ waterFrom: n }); }} />
              <Stepper label="ATÉ" value={s.waterTo} onMinus={() => { const n = shift(s.waterTo, -30); if (n > s.waterFrom) set({ waterTo: n }); }} onPlus={() => set({ waterTo: shift(s.waterTo, 30) })} />
            </Row>
          </>
        ) : null}
      </Card>

      <Card gap={14}>
        {toggle('Refeições', s.meals ? `${LEAD.find((l) => l.v === s.mealLead)?.l ?? `${s.mealLead} min antes`} de cada refeição do plano, se ainda não marcou.` : 'Desligado', s.meals, (v) => set({ meals: v }))}
        {s.meals ? <Row gap={8} wrap>{LEAD.map((l) => <Chip key={l.v} label={l.l} on={s.mealLead === l.v} onPress={() => set({ mealLead: l.v })} />)}</Row> : null}
      </Card>

      <Card gap={14}>
        {toggle('Jejum', s.fasting ? 'Quando um jejum marcado começa, 1 hora antes do fim e no fim.' : 'Desligado', s.fasting, (v) => set({ fasting: v }))}
      </Card>

      <Card gap={14}>
        {toggle('Treino', workoutOn ? `${days ? `${days}, ` : 'Nos seus dias, '}às ${SLOTS[slot] ?? '18:30'}, se ainda não treinou.` : 'Desligado', workoutOn,
          (v) => saveMe.mutate({ notifications: { reminders: v } }, { onError: (e) => toast(e.message, 'error') }))}
        {workoutOn ? (
          <Row gap={8} wrap>
            {Object.entries(SLOTS).map(([name, at]) => (
              <Chip key={name} label={`${name} · ${at}`} on={slot === name} onPress={() => saveMe.mutate({ reminderSlot: name }, { onError: (e) => toast(e.message, 'error') })} />
            ))}
          </Row>
        ) : null}
      </Card>
      <H2>Como funciona</H2>
      <T v="bodyS" tone="text2">Os lembretes saem do servidor do StayOn, que no plano grátis pode chegar alguns minutos atrasado. Nada é enviado de madrugada, e a água para de lembrar quando você bate a meta do dia.</T>
    </Screen>
  );
}
