import { router } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { CheckTile, OB, Title, toggle } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { MODALITIES, useDraft } from '@/lib/onboarding';
import { fonts } from '@/theme/tokens';

export default function Modalidades() {
  const { d, set } = useDraft();
  const n = d.modalities.length;
  return (
    <OB step={2} footer={
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T style={{ flex: 1, fontSize: 14, fontFamily: fonts.semibold }} tone="text2">{n === 0 ? 'Escolha pelo menos 1' : n === 1 ? '1 escolhida' : `${n} escolhidas`}</T>
        <Button title="Continuar" disabled={!n} onPress={() => router.push(n > 1 ? '/onboarding/foco' : '/onboarding/nivel')} />
      </View>
    }>
      <Title sub="Escolha quantas quiser. Seu StayOn mostra o que importa para cada uma.">O QUE TE MOVE?</Title>
      <View style={{ gap: 8 }}>
        {MODALITIES.map(([k, icon, title, sub]) => (
          <CheckTile key={k} icon={icon} title={title} sub={sub} on={d.modalities.includes(k)} onPress={() => {
            const mods = toggle(d.modalities, k);
            set({ modalities: mods, focusModality: mods.length === 1 ? mods[0] : d.focusModality && mods.includes(d.focusModality) ? d.focusModality : null });
          }} />
        ))}
      </View>
    </OB>
  );
}
