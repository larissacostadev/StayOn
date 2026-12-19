import { View } from 'react-native';
import { Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Version recorded with each consent. Change it when the texts change in a relevant way. */
export const LEGAL_VERSION = '2026-12';
export const LEGAL_UPDATED = '18 de dezembro de 2026';

/** A paragraph, a bullet list or a sub-heading. */
export type LegalBlock = string | { ul: string[] } | { h3: string };
export type LegalSection = { h: string; body: LegalBlock[] };

function Block({ b }: { b: LegalBlock }) {
  const t = useTheme();
  if (typeof b === 'string') return <T raw v="bodyS" tone="text2">{b}</T>;
  if ('h3' in b) return <T raw style={{ fontSize: 15, fontFamily: fonts.semibold, marginTop: 4 }}>{b.h3}</T>;
  return (
    <View style={{ gap: 6 }}>
      {b.ul.map((x) => (
        <Row key={x} gap={10} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 8, backgroundColor: t.muted }} />
          <T raw v="bodyS" tone="text2" style={{ flex: 1 }}>{x}</T>
        </Row>
      ))}
    </View>
  );
}

/** Long legal text with the app's own type and spacing. */
export function LegalDoc({ title, sections, footer }: { title: string; sections: LegalSection[]; footer?: string }) {
  return (
    <Screen gap={18}>
      <TopBar title={title} />
      <T v="caption" tone="muted">Última atualização: {LEGAL_UPDATED}</T>
      {sections.map((s) => (
        <View key={s.h} style={{ gap: 8 }}>
          <T raw style={{ fontSize: 16, fontFamily: fonts.bold }}>{s.h}</T>
          {s.body.map((b, i) => <Block key={i} b={b} />)}
        </View>
      ))}
      {footer ? <Note icon="shield">{footer}</Note> : null}
      <View />
    </Screen>
  );
}

export const PRELIMINARY = 'Documento preliminar. Esta Política de Privacidade e estes Termos de Uso deverão ser revisados juridicamente e validados em relação às práticas técnicas efetivamente implementadas antes da publicação oficial.';
