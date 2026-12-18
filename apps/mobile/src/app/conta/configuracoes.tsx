import { Alert, Pressable, View } from 'react-native';
import { useMe, useUpdateSettings } from '@/api/hooks';
import type { Profile } from '@/api/types';
import { Button } from '@/components/Button';
import { Radio, Segmented, Switch } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Group, Label, ListItem, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function Configuracoes() {
  const t = useTheme();
  const toast = useToast();
  const me = useMe();
  const save = useUpdateSettings();
  if (me.isLoading) return <Screen><TopBar title="CONFIGURAÇÕES" /><Loading /></Screen>;
  if (me.isError) return <Screen><TopBar title="CONFIGURAÇÕES" /><ErrorState error={me.error} onRetry={() => me.refetch()} /></Screen>;
  const p = me.data!.profile;
  const set = (b: Partial<Profile> | Record<string, unknown>) => save.mutate(b as Record<string, unknown>, { onError: (e) => toast(e.message, 'error') });
  const n = p.notifications;
  const tg = (title: string, sub: string, on: boolean, onChange: (v: boolean) => void, last = false) => (
    <Row gap={12} style={{ minHeight: 60, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.divider }}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{title}</T>
        <T style={{ fontSize: 12 }} tone="muted">{sub}</T>
      </View>
      <Switch value={on} onChange={onChange} label={title} />
    </Row>
  );
  const radio = (title: string, sub: string, on: boolean, onPress: () => void) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: t.divider }}>
      <View style={{ flex: 1, gap: 1 }}>
        <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{title}</T>
        <T style={{ fontSize: 12 }} tone="muted">{sub}</T>
      </View>
      <Radio on={on} />
    </Pressable>
  );
  const themes: ['light' | 'dark' | 'auto', IconName, string][] = [['light', 'sun', 'Claro'], ['dark', 'moon', 'Escuro'], ['auto', 'sliders', 'Automático']];

  return (
    <Screen>
      <TopBar title="CONFIGURAÇÕES" />
      <View style={{ gap: 8 }}>
        <Label>APARÊNCIA</Label>
        <View accessibilityRole="radiogroup" accessibilityLabel="Aparência" style={{ flexDirection: 'row', gap: 8 }}>
          {themes.map(([k, icon, l]) => (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: p.theme === k }} onPress={() => set({ theme: k })}
              style={{ flex: 1, height: 84, borderRadius: 18, backgroundColor: t.surface, borderWidth: p.theme === k ? 2 : 1, borderColor: p.theme === k ? brand.ouroDeep : t.border, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name={icon} size={24} color={t.text} />
              <T style={{ fontSize: 14, fontFamily: fonts.semibold }}>{l}</T>
            </Pressable>
          ))}
        </View>
        <T style={{ fontSize: 12 }} tone="muted">Automático segue o modo do celular.</T>
      </View>
      <Group title="NOTIFICAÇÕES">
        {tg('Lembretes de treino', p.reminderSlot ? `Nos seus dias, ${p.reminderSlot}` : 'Nos seus dias de treino', !!n.reminders, (v) => set({ notifications: { reminders: v } }))}
        {tg('Mensagens', 'Do seu personal e nutricionista', !!n.messages, (v) => set({ notifications: { messages: v } }))}
        {tg('Curtidas e comentários', 'Quando alguém reagir aos seus treinos', !!n.reactions, (v) => set({ notifications: { reactions: v } }))}
        {tg('Novidades do StayOn', 'Desafios e recursos novos', !!n.news, (v) => set({ notifications: { news: v } }), true)}
      </Group>
      <T style={{ fontSize: 12, marginTop: -10 }} tone="muted">As preferências ficam salvas. O envio de notificações push chega numa próxima versão.</T>
      <Group title="PRIVACIDADE">
        {radio('Perfil público', 'Qualquer pessoa vê seus treinos', p.privacy === 'public', () => set({ privacy: 'public' }))}
        {radio('Só seguidores', 'Só quem segue você vê seus treinos', p.privacy === 'followers', () => set({ privacy: 'followers' }))}
        {tg('Esconder início e fim das corridas', 'Protege a sua casa no mapa (200 m)', p.hideRouteEnds, (v) => set({ hideRouteEnds: v }), true)}
      </Group>
      <Group title="UNIDADES E IDIOMA">
        <Row gap={12} style={{ minHeight: 60, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <T style={{ flex: 1, fontSize: 15, fontFamily: fonts.semibold }}>Distância</T>
          <View style={{ width: 150 }}><Segmented items={[{ key: 'km', label: 'km' }, { key: 'mi', label: 'mi' }]} value={p.unitsDistance} onChange={(v) => set({ unitsDistance: v })} /></View>
        </Row>
        <Row gap={12} style={{ minHeight: 60, borderBottomWidth: 1, borderBottomColor: t.divider }}>
          <T style={{ flex: 1, fontSize: 15, fontFamily: fonts.semibold }}>Peso</T>
          <View style={{ width: 150 }}><Segmented items={[{ key: 'kg', label: 'kg' }, { key: 'lb', label: 'lb' }]} value={p.unitsWeight} onChange={(v) => set({ unitsWeight: v })} /></View>
        </Row>
        <ListItem icon="globe" title="Idioma" sub="Português (Brasil)" last right={<View />} />
      </Group>
      <View style={{ gap: 10, padding: 16, borderRadius: 22, borderWidth: 1.5, borderColor: '#F5C2D2' }}>
        <Row gap={10}><Icon name="trash" size={20} color={t.brasaText} /><T style={{ flex: 1, fontSize: 15, fontFamily: fonts.bold }} tone="brasa">Excluir conta</T></Row>
        <T v="caption" tone="text2">Apaga treinos, medidas, fotos e mensagens em 30 dias. Antes, dá para baixar uma cópia dos seus dados.</T>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button title="Excluir minha conta" kind="outline" size="m" onPress={() => Alert.alert('Modo demonstração', 'A exclusão de conta depende do login, que ainda não está ligado. O usuário de demonstração não pode ser excluído.')} />
        </View>
      </View>
    </Screen>
  );
}
