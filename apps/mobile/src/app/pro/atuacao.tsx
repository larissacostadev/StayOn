import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field, Stepper } from '@/components/Controls';
import { Icon, type IconName } from '@/components/Icon';
import { ProgressBar } from '@/components/Layout';
import { AuroraBox, OB, Pill, Title, toggle } from '@/components/Onboarding';
import { T } from '@/components/Text';
import { useProStep } from '@/lib/pro';
import { fonts } from '@/theme/tokens';
import { Glass } from '@/components/Glass';
import { useTheme } from '@/theme/ThemeProvider';

const SPECS = ['Hipertrofia', 'Emagrecimento', 'Corrida de rua', 'Primeira prova', 'Hyrox', 'Mobilidade', 'Pessoas 60+', 'Gestantes'];
const FORMATS: ['online' | 'presencial' | 'ambos', IconName, string][] = [['online', 'globe', 'Online'], ['presencial', 'pin', 'Presencial'], ['ambos', 'users', 'Os dois']];

const box = { height: 76, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6 };

export default function Atuacao() {
  const t = useTheme();
  const { pp, submit, saving } = useProStep();
  const [specs, setSpecs] = useState<string[]>([]);
  const [format, setFormat] = useState<'online' | 'presencial' | 'ambos'>('ambos');
  const [city, setCity] = useState('');
  const [place, setPlace] = useState('');
  const [slots, setSlots] = useState(10);
  useEffect(() => { if (pp.specialties) setSpecs(pp.specialties); if (pp.format) setFormat(pp.format); if (pp.city) setCity(pp.city); if (pp.place) setPlace(pp.place); if (pp.slots != null) setSlots(pp.slots); }, [pp]);
  return (
    <OB step={3} total={7} footer={<Button title="Continuar" full disabled={!specs.length} loading={saving} onPress={() => submit({ specialties: specs, format, city: city.trim(), place: place.trim(), slots }, () => router.push('/pro/perfil'))} />}>
      <Title>COMO VOCÊ ATENDE?</Title>
      <View style={{ gap: 10 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.bold }}>Especialidades</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{SPECS.map((s) => <Pill key={s} label={s} on={specs.includes(s)} onPress={() => setSpecs(toggle(specs, s))} />)}</View>
      </View>
      <View style={{ gap: 10 }}>
        <T style={{ fontSize: 16, fontFamily: fonts.bold }}>Formato</T>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
          {FORMATS.map(([k, icon, l]) => {
            const on = format === k;
            return (
              <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setFormat(k)} style={{ flex: 1 }}>
                {on ? <AuroraBox style={box}><Icon name={icon} size={22} color="#FFFFFF" /><T style={{ fontSize: 14, fontFamily: fonts.semibold, color: '#FFFFFF' }}>{l}</T></AuroraBox>
                  : <Glass radius={18} style={box}><Icon name={icon} size={22} color={t.text} /><T style={{ fontSize: 14, fontFamily: fonts.semibold }}>{l}</T></Glass>}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Field label="Cidade" value={city} onChangeText={setCity} placeholder="Porto Alegre, RS" />
      {format !== 'online' ? <Field label="Onde você atende presencialmente" value={place} onChangeText={setPlace} placeholder="Academia, parque, estúdio" /> : null}
      <View style={{ gap: 8 }}>
        <Stepper label="VAGAS ABERTAS" value={String(slots)} onMinus={() => setSlots(Math.max(0, slots - 1))} onPlus={() => setSlots(Math.min(200, slots + 1))} />
        <ProgressBar frac={Math.min(1, slots / 25)} height={8} />
        <T style={{ fontSize: 13 }} tone="muted">Quando lotar, seu perfil mostra “lista de espera”.</T>
      </View>
    </OB>
  );
}
