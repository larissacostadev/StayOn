import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api/client';
import { qk, useActivities, useSendMessage, useThread } from '@/api/hooks';
import type { Message } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { IconButton } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { GradientBox, Row } from '@/components/Layout';
import { T } from '@/components/Text';
import { duration, longDate, todayISO } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const hm = (s: string) => s.slice(11, 16).replace(/^0/, '');
const dayLabel = (s: string) => { const d = s.slice(0, 10); if (d === todayISO()) return 'Hoje'; const y = new Date(); y.setDate(y.getDate() - 1); return d === `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}` ? 'Ontem' : longDate(d); };

function Bubble({ m, group, onLongPress }: { m: Message; group: boolean; onLongPress: () => void }) {
  const t = useTheme();
  const style = { maxWidth: 290, gap: 6, paddingHorizontal: 14, paddingVertical: 12 };
  const att = m.attachment;
  const inner = (
    <>
      {group && !m.mine ? <T style={{ fontSize: 12, fontFamily: fonts.bold }} tone="brasa">{m.sender.name.split(' ')[0]}</T> : null}
      <T style={{ fontSize: 15, lineHeight: 22, color: m.mine ? brand.cacauText : t.text }}>{m.body}</T>
      {att && !m.mine && att.workoutId ? (
        <Pressable accessibilityRole="link" onPress={() => router.push(`/treino/${att.workoutId}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T style={{ fontSize: 14, fontFamily: fonts.bold }} tone="brasa">{att.title.startsWith('Ver ') ? att.title : `Ver ${att.title.split(' · ')[0]}`}</T>
          <Icon name="chev-r" size={14} color={t.brasaText} />
        </Pressable>
      ) : att ? (
        <Pressable onPress={() => (att.workoutId ? router.push(`/treino/${att.workoutId}`) : undefined)} disabled={!att.workoutId}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: m.mine ? 'rgba(255,248,239,0.85)' : t.surfaceSunk, borderWidth: 1, borderColor: t.border }}>
          <GradientBox colors={brand.cacau} style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Icon name="dumbbell" size={20} color={brand.heroAccent} /></GradientBox>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14, fontFamily: fonts.bold, color: brand.cacauText }}>{att.title}</T>
            {att.subtitle ? <T style={{ fontSize: 12, color: brand.inkMuted }}>{att.subtitle}</T> : null}
          </View>
        </Pressable>
      ) : null}
      <T style={{ fontSize: 11, alignSelf: 'flex-end', color: m.mine ? brand.inkText2 : t.muted }}>{hm(m.createdAt)}</T>
    </>
  );
  return (
    <Pressable onLongPress={onLongPress} delayLongPress={350} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start' }} accessibilityHint={m.mine ? 'Toque e segure para apagar' : undefined}>
      {m.mine ? <GradientBox style={{ ...style, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 6 }}>{inner}</GradientBox>
        : <View style={[style, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 6 }]}>{inner}</View>}
    </Pressable>
  );
}

/** Typical time the other person takes to answer you here, from the thread itself: "em minutos" or "em até N h". */
function replyTime(msgs: Message[]) {
  const gaps: number[] = [];
  for (let i = 1; i < msgs.length; i++) {
    if (!msgs[i].mine && msgs[i - 1].mine) gaps.push(new Date(msgs[i].createdAt.replace(' ', 'T')).getTime() - new Date(msgs[i - 1].createdAt.replace(' ', 'T')).getTime());
  }
  if (!gaps.length) return null;
  const sorted = gaps.sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] / 3600000;
  if (!Number.isFinite(mid) || mid < 0) return null;
  return mid < 1 ? 'em minutos' : `em até ${Math.ceil(mid)} h`;
}

export default function Conversa() {
  const t = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useThread(id);
  const send = useSendMessage(id);
  const acts = useActivities();
  const [text, setText] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const count = q.data?.messages.length ?? 0;
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 50); qc.invalidateQueries({ queryKey: qk.unread }); qc.invalidateQueries({ queryKey: qk.conversations }); }, [count, qc]);

  const post = (body: string, attachment?: Record<string, unknown>) => {
    if (!body.trim()) return;
    send.mutate({ body: body.trim(), attachment }, { onSuccess: () => setText(''), onError: (e) => toast(e.message, 'error') });
  };
  const sendToday = () => {
    const a = (acts.data ?? []).find((x) => x.startedAt.slice(0, 10) === todayISO());
    if (!a) return toast('Você ainda não registrou um treino hoje.');
    post(text.trim() || 'Treino de hoje feito.', { type: 'workout', title: a.title, subtitle: `Feito hoje · ${duration(a.durationS)}${a.setsCount ? ` · ${a.setsCount} séries` : ''}`, activityId: a.id, workoutId: a.workoutId ?? undefined });
  };
  const del = (m: Message) => m.mine && Alert.alert('Apagar mensagem?', 'Ela some para todos na conversa.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Apagar', style: 'destructive', onPress: () => api(`/messages/${m.id}`, { method: 'DELETE' }).then(() => q.refetch()).catch((e: Error) => toast(e.message, 'error')) },
  ]);

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}><Loading /></View>;
  if (q.isError && !q.data) return <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 20, padding: 20 }}><ErrorState error={q.error} onRetry={() => q.refetch()} /></View>;
  const th = q.data!;
  const other = th.others[0];
  const isPro = !th.isGroup && other?.role === 'pro';
  const reply = isPro ? replyTime(th.messages) : null;
  let lastDay = '';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton name="chev-l" label="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/mensagens'))} />
        <Pressable disabled={th.isGroup || !other} onPress={() => other && router.push(`/usuario/${other.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Avatar initials={th.isGroup ? th.title.slice(0, 2).toUpperCase() : other?.initials ?? '?'} url={th.isGroup ? null : other?.avatarUrl} tone={th.isGroup ? 'damasco' : other?.avatarTone} size={44} />
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Row gap={6}><T style={{ fontFamily: fonts.bold, fontSize: 17, flexShrink: 1 }} numberOfLines={1}>{th.title}</T>{isPro ? <Icon name="shield" size={15} color={t.brasaText} /> : null}</Row>
            <T style={{ fontSize: 13 }} tone="muted" numberOfLines={1}>{th.isGroup ? `${th.others.length + 1} pessoas` : other?.proTitle ? `${other.proTitle}${reply ? ` · responde ${reply}` : ''}` : `@${other?.username}`}</T>
          </View>
        </Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        {th.messages.length ? th.messages.map((m) => {
          const d = dayLabel(m.createdAt);
          const sep = d !== lastDay; lastDay = d;
          return (
            <View key={m.id} style={{ gap: 12 }}>
              {sep ? <View style={{ alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: t.segmentedTrack }}><T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="text2">{d}</T></View> : null}
              <Bubble m={m} group={th.isGroup} onLongPress={() => del(m)} />
            </View>
          );
        }) : <T v="bodyS" tone="muted" center style={{ marginTop: 40 }}>Nenhuma mensagem ainda. Diga oi!</T>}
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border, gap: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
          <Chip label="Enviar treino de hoje" onPress={sendToday} />
          <Chip label="Mandar foto" onPress={() => toast('Envio de fotos na conversa ainda não está disponível nesta versão.')} />
          {isPro ? <Chip label="Pedir ajuste" onPress={() => setText(`${other.name.split(' ')[0]}, pode ajustar meu treino? `)} /> : null}
        </ScrollView>
        <Row gap={8} style={{ paddingHorizontal: 16 }}>
          <IconButton name="plus" label="Anexar" onPress={() => Alert.alert('Anexar', undefined, [
            { text: 'Treino de hoje', onPress: sendToday },
            { text: 'Foto', onPress: () => toast('Envio de fotos na conversa ainda não está disponível nesta versão.') },
            { text: 'Cancelar', style: 'cancel' },
          ])} />
          <TextInput value={text} onChangeText={setText} placeholder={`Mensagem para ${th.isGroup ? 'o grupo' : other?.name.split(' ')[0] ?? ''}`} placeholderTextColor={t.faint} multiline maxLength={2000}
            accessibilityLabel="Mensagem" style={{ flex: 1, minHeight: 50, maxHeight: 120, borderRadius: 25, backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, fontFamily: fonts.body, fontSize: 15, color: t.text }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Enviar" disabled={!text.trim() || send.isPending} onPress={() => post(text)} style={{ opacity: text.trim() ? 1 : 0.5 }}>
            <GradientBox style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}><Icon name="nav" size={22} /></GradientBox>
          </Pressable>
        </Row>
      </View>
    </KeyboardAvoidingView>
  );
}
