import { View } from 'react-native';
import { Note, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

export const LEGAL_VERSION = '2026-12';
/** Who answers for the data (controlador) and the privacy contact. Fill in before publishing in the stores. */
export const CONTROLLER = { name: '', document: '', email: '' };

export type LegalSection = { h: string; p: string[] };

/** Long legal text with the app's own type and spacing. */
export function LegalDoc({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <Screen gap={18}>
      <TopBar title={title} />
      <T v="caption" tone="muted">Versão {LEGAL_VERSION}</T>
      <T v="bodyS" tone="text2">{intro}</T>
      {!CONTROLLER.email ? <Note icon="shield">Texto inicial, em revisão jurídica. Os dados do responsável e o canal de contato entram aqui antes do lançamento nas lojas.</Note> : null}
      {sections.map((s) => (
        <View key={s.h} style={{ gap: 6 }}>
          <T style={{ fontSize: 16, fontFamily: fonts.bold }}>{s.h}</T>
          {s.p.map((x, i) => <T key={i} v="bodyS" tone="text2">{x}</T>)}
        </View>
      ))}
      <View />
    </Screen>
  );
}
