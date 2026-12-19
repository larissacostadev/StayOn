import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSearchUsers, useSuggestedUsers } from '@/api/hooks';
import type { UserCard } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Field } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Label, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Find people by name or @username, and open their profile. */
export default function Busca() {
  const t = useTheme();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  // Waits a moment after typing stops, so each letter doesn't become a request.
  useEffect(() => { const id = setTimeout(() => setQ(text.trim().replace(/^@/, '')), 300); return () => clearTimeout(id); }, [text]);
  const people = useSearchUsers(q);
  const suggested = useSuggestedUsers();

  return (
    <Screen gap={16}>
      <TopBar title="BUSCAR" />
      <Field autoFocus placeholder="Nome ou @usuário" value={text} onChangeText={setText} accessibilityLabel="Buscar pessoas" autoCapitalize="none" autoCorrect={false} returnKeyType="search"
        right={<View style={{ padding: 10 }}><Icon name="search" size={20} color={t.muted} /></View>} />
      {q.length < 2 ? (
        <>
          <T v="bodyS" tone="muted">Digite pelo menos 2 letras do nome ou do @usuário.</T>
          {suggested.data?.length ? (
            <View style={{ gap: 4 }}>
              <Label>SUGESTÕES PARA SEGUIR</Label>
              <People list={suggested.data} />
            </View>
          ) : null}
        </>
      ) : people.isLoading ? <Loading rows={3} /> : people.isError && !people.data ? <ErrorState error={people.error} onRetry={() => people.refetch()} /> : people.data?.length ? (
        <People list={people.data} />
      ) : (
        <EmptyHero icon="users" title="NINGUÉM ENCONTRADO" sub="Confira o nome ou tente o @usuário da pessoa." />
      )}
    </Screen>
  );
}

function People({ list }: { list: UserCard[] }) {
  const t = useTheme();
  return (
    <View>
      {list.map((u, i) => (
        <Pressable key={u.id} accessibilityRole="button" accessibilityLabel={`Abrir perfil de ${u.name}`} onPress={() => router.push(`/usuario/${u.id}`)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, opacity: pressed ? 0.7 : 1, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: t.divider })}>
          <Avatar initials={u.initials} url={u.avatarUrl} tone={u.avatarTone} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontFamily: fonts.semibold, fontSize: 15 }} numberOfLines={1}>{u.name}</T>
            <T v="caption" tone="muted" numberOfLines={1}>@{u.username}{u.proTitle ? ` · ${u.proTitle}` : ''}</T>
          </View>
          <Icon name="chev-r" size={18} color={t.faint} />
        </Pressable>
      ))}
    </View>
  );
}
