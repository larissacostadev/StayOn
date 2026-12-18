import { router } from 'expo-router';
import { Alert, Linking, Pressable, View } from 'react-native';
import { useCancelConsultation } from '@/api/hooks';
import type { ConsultMode, Consultation, UserCard } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { firstName } from '@/components/Common';
import { useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Row } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export const MODE: Record<ConsultMode, { label: string; icon: IconName; sub: string }> = {
  video: { label: 'Videochamada', icon: 'video', sub: 'Pelo celular, com câmera' },
  call: { label: 'Ligação', icon: 'phone', sub: 'Só voz, pelo app' },
  presencial: { label: 'Presencial', icon: 'pin', sub: 'No local combinado' },
};
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** "amanhã, 10:00" / "sexta, 20/12 às 18:30" */
export function whenText(startsAt: string) {
  const d = new Date(`${startsAt.slice(0, 10)}T12:00:00`);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 864e5);
  const hm = startsAt.slice(11, 16);
  const day = diff === 0 ? 'hoje' : diff === 1 ? 'amanhã' : `${WD[d.getDay()]}, ${startsAt.slice(8, 10)}/${startsAt.slice(5, 7)}`;
  return `${day} às ${hm}`;
}

/** Next consultation: who, when, how, with the join button when it's a call. */
export function ConsultationCard({ c, compact }: { c: { id: number; startsAt: string; mode: ConsultMode; reason: string; joinUrl: string | null; client: UserCard | null; pro?: UserCard | null; iAmPro?: boolean }; compact?: boolean }) {
  const t = useTheme();
  const toast = useToast();
  const cancel = useCancelConsultation();
  const other = c.iAmPro === false ? c.pro ?? c.client : c.client;
  const m = MODE[c.mode];
  const ask = () => Alert.alert('Desmarcar consulta?', `${m.label} ${whenText(c.startsAt)}`, [
    { text: 'Manter', style: 'cancel' },
    { text: 'Desmarcar', style: 'destructive', onPress: () => cancel.mutate(c.id, { onSuccess: () => toast('Consulta desmarcada.'), onError: (e) => toast(e.message, 'error') }) },
  ]);
  return (
    <View style={{ padding: 16, borderRadius: 22, gap: 12, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
      <Row gap={12}>
        <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: brand.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={m.icon} size={22} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T v="label" color={brand.accent}>PRÓXIMA CONSULTA</T>
          <T style={{ fontSize: 17, fontFamily: fonts.bold }} numberOfLines={1}>{whenText(c.startsAt).replace(/^./, (x) => x.toUpperCase())}</T>
          <T v="caption" tone="text2" numberOfLines={1}>{`${m.label}${other ? ` com ${other.name}` : ''}`}</T>
          {c.reason ? <T v="caption" tone="muted" numberOfLines={1}>{c.reason}</T> : null}
        </View>
        {other && !compact ? <Avatar initials={other.initials} url={other.avatarUrl} tone={other.avatarTone} size={38} /> : null}
      </Row>
      <Row gap={8}>
        {c.joinUrl ? <Button title={c.mode === 'call' ? 'Entrar na ligação' : 'Entrar na chamada'} icon={m.icon} size="m" onPress={() => Linking.openURL(c.joinUrl!)} style={{ flex: 1 }} /> : (
          <View style={{ flex: 1, justifyContent: 'center' }}><T v="caption" tone="text2">Combine o local pela conversa.</T></View>
        )}
        <Pressable accessibilityRole="button" onPress={ask} style={{ paddingHorizontal: 14, height: 44, borderRadius: 14, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 14, fontFamily: fonts.semibold }} tone="text2">Desmarcar</T>
        </Pressable>
      </Row>
    </View>
  );
}

/** Client side: book a consultation with the professional(s). */
export function BookConsultationRow({ pro }: { pro?: UserCard | null }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(pro ? `/agendar-consulta?proId=${pro.id}` : '/agendar-consulta')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: brand.lavender, alignItems: 'center', justifyContent: 'center' }}><Icon name="cal" size={20} color={brand.accentDeep} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 15, fontFamily: fonts.bold }}>Agendar consulta</T>
        <T v="caption" tone="muted" numberOfLines={1}>{pro ? `Chamada com ${firstName(pro.name)} para atualizar o plano` : 'Chamada com seu profissional para atualizar o plano'}</T>
      </View>
      <Icon name="chev-r" size={18} color={t.muted} />
    </Pressable>
  );
}
