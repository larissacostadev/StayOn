import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api/client';
import { useLogout, useMe, useProDashboard } from '@/api/hooks';
import type { ProAlert } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { IconButton } from '@/components/Button';
import { OptionRow, useMessageTo } from '@/components/Common';
import { EmptyHero, ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { ACTIVITY, Icon, type IconName } from '@/components/Icon';
import { Card, GradientBox, H2, Hero, Row } from '@/components/Layout';
import { ConsultationCard, MODE, whenText } from '@/components/Consult';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { duration, km, longDate } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const TAG: Record<ProAlert['kind'], [string, 'danger' | 'ok' | 'neutral']> = { stopped: ['PAROU', 'danger'], message: ['MENSAGEM', 'neutral'], record: ['RECORDE', 'ok'] };
const PTABS: [IconName, string][] = [['home', 'Painel'], ['users', 'Clientes'], ['plan', 'Planos'], ['comment', 'Mensagens'], ['user', 'Perfil']];

export default function Painel() {
  const t = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const logout = useLogout();
  const me = useMe();
  const q = useProDashboard();
  const msg = useMessageTo();
  const [clients, setClients] = useState(false);
  const first = me.data?.profile.displayName.split(' ')[0] ?? '';

  const act = async (a: ProAlert) => {
    if (a.kind === 'message' && a.conversationId) return router.push(`/conversa/${a.conversationId}`);
    if (a.kind === 'record' && a.postId && !a.liked) {
      try { await api(`/posts/${a.postId}/like`, { method: 'POST' }); toast(`Você curtiu o treino de ${a.client.name.split(' ')[0]}.`); q.refetch(); } catch (e) { toast((e as Error).message, 'error'); }
      return;
    }
    if (a.kind === 'record') return router.push(`/usuario/${a.client.id}`);
    msg(a.client.id);
  };
  const leave = () => Alert.alert(me.data?.profile.displayName ?? 'Sua conta', me.data?.profile.email, [
    { text: 'Fechar', style: 'cancel' },
    { text: 'Minha conta', onPress: () => router.push('/conta') },
    { text: 'Sair da conta', style: 'destructive', onPress: () => logout.mutate(undefined, { onSettled: () => router.replace('/onboarding') }) },
  ]);
  const tab = (l: string) => {
    if (l === 'Clientes' || l === 'Planos') return router.push('/pro/clientes');
    if (l === 'Mensagens') return router.push('/mensagens');
    if (l === 'Perfil') return leave();
  };
  const tagColors = (k: 'danger' | 'ok' | 'neutral') => (k === 'danger' ? [t.dangerBg, t.brasaText] : k === 'ok' ? [t.okBg, t.okText] : [t.surface2, t.text2]);
  const d = q.data;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 28, gap: 20 }} showsVerticalScrollIndicator={false}>
        <Row gap={8}>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontSize: 14 }} tone="muted">{longDate()}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 35 }}>Oi, {first}.</T>
          </View>
          <Row gap={6} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: t.surface2 }}><Icon name="shield" size={14} color={t.text} /><T style={{ fontSize: 12, fontFamily: fonts.bold }}>PRO</T></Row>
          <IconButton name="bell" label="Notificações" onPress={() => toast('Nenhuma notificação nova.')} />
        </Row>
        {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : d ? (
          <>
            <Hero gap={16}>
              <T v="label" color={brand.heroAccent}>SUA TURMA HOJE</T>
              <Row gap={18}>
                <Ring size={96} frac={d.plannedToday ? d.trainedToday / d.plannedToday : 0} track={brand.cacauLine} stroke={13} label={`${d.trainedToday} de ${d.plannedToday} treinos previstos feitos hoje`}>
                  <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 27, color: brand.creme }}>{d.trainedToday}/{d.plannedToday}</T>
                  <T style={{ fontSize: 10, color: brand.heroMuted }}>treinaram</T>
                </Ring>
                <View style={{ flex: 1, gap: 6 }}>
                  {([['Clientes ativos', d.active], ['Treinos na semana', d.weekWorkouts], ['Recordes na semana', d.weekPrs]] as const).map(([l, v]) => (
                    <Row key={l} gap={8}><T style={{ flex: 1, fontSize: 14, color: brand.heroMuted }}>{l}</T><T style={{ fontFamily: fonts.displayBold, fontSize: 22, color: brand.creme }}>{v}</T></Row>
                  ))}
                </View>
              </Row>
            </Hero>
            <Row gap={10}>
              <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => router.push('/pro/clientes')}>
                <GradientBox style={{ height: 84, borderRadius: 20, justifyContent: 'center', gap: 8, paddingHorizontal: 16 }}><Icon name="plus" size={22} color={brand.cacauText} /><T style={{ fontSize: 14, fontFamily: fonts.bold, color: brand.cacauText }}>{d.caps.training && d.caps.nutrition ? 'Receitar treino ou dieta' : d.caps.nutrition ? 'Receitar dieta' : 'Receitar treino'}</T></GradientBox>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/pro/convite')} style={{ flex: 1, height: 84, borderRadius: 20, justifyContent: 'center', gap: 8, paddingHorizontal: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
                <Icon name="users" size={22} color={t.text} /><T style={{ fontSize: 14, fontFamily: fonts.bold }}>Convidar cliente</T>
              </Pressable>
            </Row>
            {d.caps?.training ? <OptionRow icon="dumbbell" title="Modelos de treino" sub="Divisões prontas (A, B, C…) para usar em vários alunos" onPress={() => router.push('/pro/modelos-treino')} /> : null}
            {d.caps?.nutrition ? <OptionRow icon="food" title="Modelos de dieta" sub="Dietas fixas (1.200 kcal…) para usar em vários pacientes" onPress={() => router.push('/pro/modelos-dieta')} /> : null}
            {d.consultations?.length ? (
              <View style={{ gap: 10 }}>
                <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{d.consultations.length}</T>}>Próximas consultas</H2>
                <ConsultationCard c={d.consultations[0]} />
                {d.consultations.slice(1).map((c) => (
                  <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push(`/pro/cliente/${c.client.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
                    <Avatar initials={c.client.initials} url={c.client.avatarUrl} tone={c.client.avatarTone} size={38} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{c.client.name}</T>
                      <T v="caption" tone="muted" numberOfLines={1}>{`${MODE[c.mode].label} ${whenText(c.startsAt)}`}</T>
                    </View>
                    <Icon name={MODE[c.mode].icon} size={18} color={brand.accent} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Card gap={0}>
              <H2 right={<T style={{ fontSize: 13, fontFamily: fonts.bold }}>{d.alerts.length}</T>}>Precisa de você</H2>
              {d.alerts.length ? d.alerts.map((a, i) => {
                const [tg, tone] = TAG[a.kind];
                const [bg, fg] = tagColors(tone);
                return (
                  <Row key={`${a.client.id}${a.kind}`} gap={10} style={{ minHeight: 62, paddingVertical: 8, borderBottomWidth: i === d.alerts.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
                    <Pressable onPress={() => router.push(`/pro/cliente/${a.client.id}`)}><Avatar initials={a.client.initials} url={a.client.avatarUrl} tone={a.client.avatarTone} size={42} /></Pressable>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Row gap={6}>
                        <T style={{ fontSize: 15, fontFamily: fonts.bold }} numberOfLines={1}>{a.client.name.split(' ')[0]} {a.client.name.split(' ')[1]?.[0] ?? ''}.</T>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: bg }}><T style={{ fontSize: 11, fontFamily: fonts.bold, color: fg }}>{tg}</T></View>
                      </Row>
                      <T v="caption" tone="muted" numberOfLines={1}>{a.text}</T>
                    </View>
                    <Pressable accessibilityRole="button" disabled={a.liked} onPress={() => act(a)} style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface2, justifyContent: 'center', opacity: a.liked ? 0.5 : 1 }}>
                      <T style={{ fontSize: 13, fontFamily: fonts.semibold }}>{a.action}</T>
                    </Pressable>
                  </Row>
                );
              }) : <T v="bodyS" tone="muted" style={{ paddingVertical: 12 }}>Tudo em dia com a sua turma.</T>}
            </Card>
            <Card gap={8}>
              <H2>Treinos de hoje</H2>
              {d.today.length ? d.today.map((a) => (
                <Row key={a.id} gap={12} style={{ minHeight: 52 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={ACTIVITY[a.type]?.icon ?? 'plus'} size={20} color={t.text} /></View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={{ fontSize: 15, fontFamily: fonts.semibold }} numberOfLines={1}>{a.who} · {a.title}</T>
                    <T v="caption" tone="muted">{[a.distanceM ? `${km(a.distanceM)} km` : null, duration(a.durationS), a.setsCount ? `${a.setsCount} séries` : null].filter(Boolean).join(' · ')}</T>
                  </View>
                  <T style={{ fontSize: 12 }} tone="muted">{a.time.replace(/^0/, '')}</T>
                </Row>
              )) : <T v="bodyS" tone="muted">Ninguém da turma treinou ainda hoje.</T>}
            </Card>
          </>
        ) : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 12) + 4, backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.border }}>
        {PTABS.map(([icon, l]) => {
          const on = l === 'Painel';
          return (
            <Pressable key={l} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => tab(l)} style={{ width: 66, alignItems: 'center', gap: 3 }}>
              <Icon name={icon} size={24} color={on ? t.text : t.muted} strokeWidth={on ? 2.2 : 1.8} />
              <T style={{ fontSize: 11, fontFamily: on ? fonts.bold : fonts.medium, color: on ? t.text : t.muted }}>{l}</T>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? brand.brasaSolid : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>
      <Sheet visible={clients} onClose={() => setClients(false)} title="CLIENTES">
        {d?.clientList.length ? d.clientList.map((c) => (
          <Pressable key={c.id} onPress={() => { setClients(false); router.push(`/pro/cliente/${c.id}`); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: t.divider }}>
            <Avatar initials={c.initials} url={c.avatarUrl} tone={c.avatarTone} size={40} />
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{c.name}</T>
              <T v="caption" tone="muted">{c.lastActivity ? `Último treino em ${c.lastActivity.split('-').reverse().slice(0, 2).join('/')}` : 'Sem treinos registrados'}</T>
            </View>
            <IconButton name="comment" label={`Mensagem para ${c.name}`} onPress={() => { setClients(false); msg(c.id); }} />
          </Pressable>
        )) : <EmptyHero icon="users" title="NENHUM CLIENTE AINDA" sub="Compartilhe o seu código de convite." />}
      </Sheet>
    </View>
  );
}
