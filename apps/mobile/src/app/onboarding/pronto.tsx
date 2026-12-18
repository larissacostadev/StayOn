import { router } from 'expo-router';
import { View } from 'react-native';
import { useOnboarding } from '@/api/hooks';
import { Button } from '@/components/Button';
import { useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { OB } from '@/components/Onboarding';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { isoFromBr } from '@/lib/format';
import { MODALITIES, levelFrom, useDraft } from '@/lib/onboarding';
import { brand, fonts } from '@/theme/tokens';

const SLOT: Record<string, string> = { 'Manhã cedo': '6:30', 'Almoço': '12:00', 'Fim do dia': '18:30' };

export default function Pronto() {
  const toast = useToast();
  const { d } = useDraft();
  const save = useOnboarding();
  const name = (k: string | null) => (k === 'hybrid' ? 'Híbrido' : MODALITIES.find(([m]) => m === k)?.[2] ?? '—');
  const others = d.modalities.filter((m) => m !== d.focusModality).map((m) => name(m).toLowerCase());
  const sub = d.focusModality === 'hybrid' ? 'Montamos o app com todas as suas modalidades no mesmo peso.'
    : `Montamos o app em volta da ${name(d.focusModality).toLowerCase()}${others.length ? `, com espaço para ${others.join(' e ')}` : ''}.`;
  const lines: [IconName, string, string][] = [
    [(MODALITIES.find(([m]) => m === d.focusModality)?.[1] ?? 'globe') as IconName, 'Foco', name(d.focusModality)],
    ['cal', 'Meta da semana', `${d.trainingDays.length} ${d.trainingDays.length === 1 ? 'treino' : 'treinos'}`],
    ['users', 'Profissional', d.coachMode === 'code' && d.coachName ? d.coachName : 'Por conta própria'],
    ['watch', 'Relógio', 'Não conectado'],
  ];
  const finish = () => {
    const w = Number(d.weightKg.replace(',', '.'));
    save.mutate({
      role: 'user', displayName: d.displayName.trim() || undefined, email: d.email.trim() || undefined, modalities: d.modalities.length ? d.modalities : undefined,
      focusModality: d.focusModality ?? undefined, level: levelFrom(d.levelAnswers), goals: d.goals, trainingDays: d.trainingDays, reminderSlot: `${d.reminderSlot} · ${SLOT[d.reminderSlot]}`,
      inviteCode: d.coachMode === 'code' && d.coachName ? d.inviteCode.trim().toUpperCase() : undefined,
      heightCm: d.heightCm ? Number(d.heightCm) : undefined, weightKg: d.weightKg && Number.isFinite(w) ? w : undefined,
      birthDate: d.birthDate ? isoFromBr(d.birthDate) ?? undefined : undefined, sex: d.sex, done: true,
    }, { onSuccess: () => router.replace('/inicio'), onError: (e) => toast(e.message, 'error') });
  };
  return (
    <OB dark back={false} footer={<Button title="Fazer meu primeiro Tô on" icon="flame" full loading={save.isPending} onPress={finish} />}>
      <View style={{ alignItems: 'center', gap: 18, paddingTop: 20 }}>
        <Ring size={150} frac={0.25} track={brand.cacauLine} stroke={12} label="Dia 1">
          <T style={{ fontFamily: fonts.display, fontSize: 26, color: '#FFC23D' }}>DIA 1</T>
        </Ring>
        <T style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 43, color: '#FFF3E3', textAlign: 'center' }}>{'SEU StayOn\nESTÁ ON.'}</T>
        <T style={{ fontSize: 16, lineHeight: 24, color: '#F2D9C2', textAlign: 'center', maxWidth: 320 }}>{sub}</T>
      </View>
      <View style={{ paddingVertical: 6, paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(255,243,227,0.05)', borderWidth: 1, borderColor: 'rgba(255,243,227,0.1)' }}>
        {lines.map(([icon, l, v], i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, borderBottomWidth: i === lines.length - 1 ? 0 : 1, borderBottomColor: 'rgba(255,243,227,0.1)' }}>
            <Icon name={icon} size={20} color="#FFC23D" />
            <T style={{ flex: 1, fontSize: 15, color: '#F2D9C2' }}>{l}</T>
            <T style={{ fontSize: 15, fontFamily: fonts.bold, color: '#FFF3E3' }}>{v}</T>
          </View>
        ))}
      </View>
    </OB>
  );
}
