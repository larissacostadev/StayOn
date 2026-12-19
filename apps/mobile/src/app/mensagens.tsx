import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useConversations, useTodayOn } from '@/api/hooks';
import type { Conversation } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { IconButton } from '@/components/Button';
import { Field } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading, Sheet, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, Label, Note, Row, Screen, TopBar } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { when } from '@/lib/format';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { useMessageTo } from '@/components/Common';
import { LinearGradient } from 'expo-linear-gradient';

const timeOf = (s: string) => { const w = when(s); return w.startsWith('Hoje, ') ? w.slice(6) : w.startsWith('Ontem') ? 'ontem' : w; };

function Conv({ c, last }: { c: Conversation; last: boolean }) {
  const t = useTheme();
  const tone = c.isGroup ? 'damasco' : c.other?.avatarTone;
  const initials = c.isGroup ? c.title.split(' ').filter((w) => w.length > 2).map((w) => w[0]).slice(0, 2).join('').toUpperCase() : c.other?.initials ?? '?';
  const preview = c.last ? `${c.last.mine ? 'Você' : c.isGroup ? c.last.senderName ?? '' : c.other?.name.split(' ')[0]}: ${c.last.body}` : 'Comece a conversa';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}${c.unread ? `, ${c.unread} novas` : ''}`} onPress={() => router.push(`/conversa/${c.id}`)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.divider }}>
      <Avatar initials={initials} url={c.isGroup ? null : c.other?.avatarUrl} tone={tone} size={50} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Row gap={6}>
          <T style={{ fontFamily: fonts.bold, fontSize: 16, flexShrink: 1 }} numberOfLines={1}>{c.title}</T>
          {c.isPro ? <Icon name="shield" size={14} color={t.brasaText} /> : null}
          <View style={{ flex: 1 }} />
          {c.last ? <T style={{ fontSize: 12 }} tone="muted">{timeOf(c.last.createdAt)}</T> : null}
        </Row>
        {c.subtitle ? <T style={{ fontSize: 12, fontFamily: fonts.semibold }} tone="brasa">{c.subtitle}</T> : null}
        <Row gap={8}>
          <T style={{ flex: 1, fontSize: 14, fontFamily: c.unread ? fonts.semibold : fonts.body, color: c.unread ? t.text : t.text2 }} numberOfLines={1}>{preview}</T>
          {c.unread ? (
            <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: brand.brasaSolid, alignItems: 'center', justifyContent: 'center' }}>
              <T style={{ fontSize: 12, fontFamily: fonts.bold, color: '#FFF' }}>{c.unread}</T>
            </View>
          ) : null}
        </Row>
      </View>
    </Pressable>
  );
}

export default function Mensagens() {
  const t = useTheme();
  const q = useConversations();
  const [search, setSearch] = useState('');
  const [nova, setNova] = useState(false);
  const s = search.trim().toLowerCase();
  const list = (q.data ?? []).filter((c) => !s || c.title.toLowerCase().includes(s) || c.last?.body.toLowerCase().includes(s));
  const pros = list.filter((c) => c.isPro && !c.isGroup);
  const groups = list.filter((c) => c.isGroup);
  const others = list.filter((c) => !c.isPro && !c.isGroup);
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title="MENSAGENS" right={<IconButton name="edit" label="Nova mensagem" onPress={() => setNova(true)} />} />
      <Field placeholder="Buscar conversa" value={search} onChangeText={setSearch} accessibilityLabel="Buscar conversa" right={<View style={{ padding: 10 }}><Icon name="search" size={20} color={t.muted} /></View>} />
      <Pressable accessibilityRole="button" onPress={() => router.push('/assistente')}>
        <LinearGradient colors={brand.cacau} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 }}>
          <Ring size={44} frac={0.75} track={brand.cacauLine} stroke={14} />
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 16, color: brand.creme }}>On, seu assistente</T>
            <T style={{ fontSize: 13, color: brand.heroMuted }}>Pergunte sobre treino, evolução e rotina</T>
          </View>
          <Icon name="chev-r" size={20} color={brand.creme} />
        </LinearGradient>
      </Pressable>
      {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : list.length ? (
        <Card pad={16} gap={8}>
          {pros.length ? <><Label>SEUS PROFISSIONAIS</Label>{pros.map((c, i) => <Conv key={c.id} c={c} last={i === pros.length - 1} />)}</> : null}
          {others.length ? <><Label>CONVERSAS</Label>{others.map((c, i) => <Conv key={c.id} c={c} last={i === others.length - 1} />)}</> : null}
          {groups.length ? <><Label>GRUPOS</Label>{groups.map((c, i) => <Conv key={c.id} c={c} last={i === groups.length - 1} />)}</> : null}
        </Card>
      ) : <EmptyHero icon="comment" title={s ? 'NADA ENCONTRADO' : 'SEM CONVERSAS'} sub={s ? 'Tente outro nome.' : 'Fale com seu personal, nutricionista ou amigos que você segue.'} />}
      <Note icon="lock">Só você e o profissional leem a conversa. Fotos de progresso enviadas aqui continuam privadas.</Note>
      <NewMessage visible={nova} onClose={() => setNova(false)} />
    </Screen>
  );
}

/** Pick someone you follow to start a conversation. */
function NewMessage({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const toast = useToast();
  const people = useTodayOn();
  const msg = useMessageTo();
  return (
    <Sheet visible={visible} onClose={onClose} title="NOVA MENSAGEM">
      {people.isLoading ? <Loading /> : (people.data ?? []).length ? (people.data ?? []).map((u) => (
        <Pressable key={u.id} accessibilityRole="button" onPress={() => { onClose(); msg(u.id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <Avatar initials={u.initials} url={u.avatarUrl} tone={u.avatarTone} size={40} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{u.name}</T>
            <T v="caption" tone="muted">@{u.username}</T>
          </View>
        </Pressable>
      )) : <T v="bodyS" tone="muted" onPress={() => toast('Siga alguém para conversar.')}>Você ainda não segue ninguém.</T>}
    </Sheet>
  );
}
