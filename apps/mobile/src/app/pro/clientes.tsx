import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useProClients } from '@/api/hooks';
import { Avatar } from '@/components/Avatar';
import { EmptyHero, ErrorState, Loading } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, Card, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const ddmm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

/** Professional: the people they follow, with what is prescribed for each (training, diet or both). */
export default function Clientes() {
  const t = useTheme();
  const q = useProClients();
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <TopBar title="Clientes" right={<Pressable accessibilityRole="button" onPress={() => router.push('/pro/convite')} style={{ height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface2, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="plus" size={18} color={t.text} /><T style={{ fontSize: 14, fontFamily: fonts.semibold }}>Convidar</T></Pressable>} />
      {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data?.length ? (
        <Card pad={8} gap={0}>
          {q.data.map((c, i) => (
            <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Abrir ${c.name}`} onPress={() => router.push(`/pro/cliente/${c.id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 72, borderBottomWidth: i === q.data.length - 1 ? 0 : 1, borderBottomColor: t.divider }}>
              <Avatar initials={c.initials} url={c.avatarUrl} tone={c.avatarTone} size={46} />
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <T style={{ fontSize: 16, fontFamily: fonts.bold }} numberOfLines={1}>{c.name}</T>
                <Row gap={6} wrap>
                  {c.kinds.includes('training') ? <Badge text={c.workouts ? `Treino · ${c.workouts}` : 'Treino'} /> : null}
                  {c.kinds.includes('nutrition') ? <Badge text={c.meals ? `Dieta · ${c.meals} refeições` : 'Dieta'} /> : null}
                </Row>
                <T v="caption" tone="muted">{c.lastActivity ? `Último treino em ${ddmm(c.lastActivity)}` : 'Sem treinos registrados'}</T>
              </View>
              <Icon name="chev-r" size={20} color={t.muted} />
            </Pressable>
          ))}
        </Card>
      ) : <EmptyHero icon="users" title="Nenhum cliente ainda" sub="Compartilhe o seu código de convite para começar." />}
      <Note icon="plan">Toque num cliente para receitar treino e dieta.</Note>
    </Screen>
  );
}
