import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useOpenConversation, useUnread } from '@/api/hooks';
import type { UserCard } from '@/api/types';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from './Avatar';
import { IconButton } from './Button';
import { useToast } from './Feedback';
import { Icon, type IconName } from './Icon';
import { GradientBox } from './Layout';
import { Ring } from './Ring';
import { T } from './Text';

/** Messages shortcut with unread badge (top-right on Plano and Início). */
export function MessagesButton() {
  const unread = useUnread();
  const n = unread.data?.unread ?? 0;
  return <IconButton name="comment" label={n ? `Mensagens, ${n} novas` : 'Mensagens'} badge={n || undefined} onPress={() => router.push('/mensagens')} />;
}

/** Opens (or creates) the 1:1 conversation with a person, then navigates to it. */
export function useMessageTo() {
  const open = useOpenConversation();
  const toast = useToast();
  return (userId: number) => open.mutate(userId, { onSuccess: (c) => router.push(`/conversa/${c.id}`), onError: (e) => toast(e.message, 'error') });
}

export function ProCard({ pro, role }: { pro: UserCard; role: string }) {
  const t = useTheme();
  const msg = useMessageTo();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
      <Avatar initials={pro.initials} url={pro.avatarUrl} tone={pro.avatarTone} size={46} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{pro.name}</T>
        <T v="caption" tone="muted">{role}</T>
      </View>
      <IconButton name="comment" label={`Mensagem para ${pro.name}`} onPress={() => msg(pro.id)} />
    </View>
  );
}

/** Option row used on empty states ("Tenho um profissional", …). */
export function OptionRow({ icon, title, sub, onPress, primary }: { icon: IconName; title: string; sub: string; onPress?: () => void; primary?: boolean }) {
  const t = useTheme();
  const inner = (
    <>
      {primary ? (
        <GradientBox style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} /></GradientBox>
      ) : (
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color={t.text} /></View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 16, color: primary ? brand.creme : t.text }}>{title}</T>
        <T v="caption" color={primary ? brand.heroMuted : t.muted}>{sub}</T>
      </View>
      <Icon name="chev-r" size={20} color={primary ? brand.creme : t.text} />
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 14, padding: 16, borderRadius: 22 };
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {primary ? <GradientBox colors={brand.cacau} style={style}>{inner}</GradientBox> : <View style={[style, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }]}>{inner}</View>}
    </Pressable>
  );
}

export function AskOnBanner({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/assistente')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: t.surface2 }}>
      <Ring size={32} frac={0.75} stroke={14} />
      <T v="bodyS" style={{ flex: 1 }}>{children}</T>
    </Pressable>
  );
}

/** Bold coach note: "Ana: …" */
export function CoachNote({ name, text }: { name: string; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: t.surface2 }}>
      <Icon name="comment" size={20} color={t.text} />
      <T v="bodyS" style={{ flex: 1 }}><T v="bodyS" style={{ fontFamily: fonts.bold }}>{name}:</T> {text}</T>
    </View>
  );
}

export const WEEKDAYS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export const WEEKDAYS_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
export const firstName = (n?: string | null) => (n ?? '').split(' ')[0];
