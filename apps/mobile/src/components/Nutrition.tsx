import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { fileUrl } from '@/api/client';
import type { Ingredient, Macros } from '@/api/types';
import { fonts, brand } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { GradientBox, Row } from './Layout';
import { T } from './Text';

/** "1 Escolher · 2 Preparar · 3 Concluir": the three steps always fit, the lines between them stretch. */
export function Stepper({ step }: { step: 0 | 1 | 2 }) {
  const t = useTheme();
  const labels = ['Escolher', 'Preparar', 'Concluir'];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityRole="progressbar" accessibilityLabel={`Etapa ${step + 1} de 3: ${labels[step]}`}>
      {labels.map((l, i) => [
        <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          {i <= step ? (
            <GradientBox style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.cacauText }}>{i + 1}</T></GradientBox>
          ) : (
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: t.borderStrong, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 12, fontFamily: fonts.bold }} tone="muted">{i + 1}</T></View>
          )}
          <T numberOfLines={1} style={{ fontSize: 13, fontFamily: i === step ? fonts.bold : fonts.body }} tone={i <= step ? 'text' : 'muted'}>{l}</T>
        </View>,
        i < 2 ? <View key={`${l}-line`} style={{ flex: 1, minWidth: 6, height: 2, borderRadius: 1, backgroundColor: i < step ? brand.ouroDeep : t.border }} /> : null,
      ])}
    </View>
  );
}

const CATEGORY_LOOK = (): Record<string, { colors: readonly [string, string]; icon: IconName; fg: string }> => ({
  'Café da manhã': { colors: brand.damasco, icon: 'food', fg: brand.accentDeep },
  'Pós-treino': { colors: brand.brasa, icon: 'drop', fg: '#FFFFFF' },
  Bebidas: { colors: brand.cacau, icon: 'drop', fg: brand.heroAccent },
  'Doces fit': { colors: brand.violeta, icon: 'heart', fg: '#FFFFFF' },
});

/** Photo of a recipe or option; without one, a colored tile with an icon. */
export function FoodTile({ category, size, height, radius = 14, photo }: { category?: string | null; size?: number; height?: number; radius?: number; photo?: string | null }) {
  const look = CATEGORY_LOOK()[category ?? ''] ?? { colors: brand.ouro, icon: 'food' as IconName, fg: '#FFFFFF' };
  const h = height ?? size ?? 72;
  const uri = fileUrl(photo);
  if (uri) return <Image source={{ uri }} style={{ width: size ?? '100%', height: h, borderRadius: radius }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />;
  return (
    <GradientBox colors={look.colors} style={{ width: size ?? '100%', height: h, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={look.icon} size={Math.round(h * 0.34)} color={look.fg} />
    </GradientBox>
  );
}

export function MacroTiles({ m }: { m: Macros }) {
  const t = useTheme();
  const tiles = [[String(m.kcal), 'kcal'], [`${m.proteinG} g`, 'proteína'], [`${m.carbsG} g`, 'carbo'], [`${m.fatG} g`, 'gordura']];
  return (
    <Row gap={6}>
      {tiles.map(([v, l]) => (
        <View key={l} style={{ flex: 1, gap: 2, padding: 10, borderRadius: 14, backgroundColor: t.surface2 }}>
          <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22 }}>{v}</T>
          <T style={{ fontSize: 11 }} tone="muted">{l}</T>
        </View>
      ))}
    </Row>
  );
}

export function Accordion({ icon, title, sub, children, initiallyOpen = false }: { icon: IconName; title: string; sub?: string; children: ReactNode; initiallyOpen?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={{ borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 56 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={t.text} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>{title}</T>
          {sub ? <T v="caption" tone="muted">{sub}</T> : null}
        </View>
        <Icon name={open ? 'chev-d' : 'chev-r'} size={20} color={t.muted} />
      </Pressable>
      {open ? <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 4 }}>{children}</View> : null}
    </View>
  );
}

export function IngredientList({ items }: { items: Ingredient[] }) {
  const t = useTheme();
  return (
    <>
      {items.map((i, k) => (
        <View key={`${i.name}${k}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: i.alt ? 8 : 0, borderTopWidth: k ? 1 : 0, borderTopColor: t.divider }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{i.name}</T>
            <T v="caption" tone="muted">{i.measure}</T>
            {i.alt ? <T v="caption" tone="text2">{i.alt}</T> : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{i.grams}</T>
            <T v="caption" tone="muted">{Math.round(i.kcal)} kcal</T>
          </View>
        </View>
      ))}
    </>
  );
}

export function StepList({ steps }: { steps: string[] }) {
  return (
    <View style={{ gap: 12, paddingTop: 4 }}>
      {steps.map((s, i) => (
        <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
          <GradientBox style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 12, fontFamily: fonts.bold, color: brand.cacauText }}>{i + 1}</T></GradientBox>
          <T v="bodyS" tone="text2" style={{ flex: 1 }}>{s}</T>
        </Row>
      ))}
    </View>
  );
}

export const TACO_NOTE = 'Valores aproximados, calculados pela Tabela TACO. Ajustes de quantidade são com o seu nutricionista.';

/** "Do seu plano" tag for recipes the nutritionist put in the person's plan. */
export function PlanTag({ author }: { author?: string | null }) {
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: brand.cacauText }}>
      <T style={{ fontSize: 10, fontFamily: fonts.bold, color: brand.creme }}>{author ? `Do seu plano · ${author}` : 'Do seu plano'}</T>
    </View>
  );
}

/** P/C/G line under a recipe name. */
export function MacroLine({ m, kcal = true }: { m: Macros; kcal?: boolean }) {
  return (
    <Row gap={8} wrap>
      {kcal ? <T style={{ fontSize: 12, fontFamily: fonts.bold }}>{m.kcal} kcal</T> : null}
      <T style={{ fontSize: 12 }} tone="muted">P {m.proteinG} g</T>
      <T style={{ fontSize: 12 }} tone="muted">C {m.carbsG} g</T>
      <T style={{ fontSize: 12 }} tone="muted">G {m.fatG} g</T>
    </Row>
  );
}

/** The nutritionist's notes, kept line by line as written ("Opção de preparo", lists, steps). */
export function NoteText({ text }: { text: string }) {
  return (
    <View style={{ gap: 8 }}>
      {text.split('\n').filter((l) => l.trim()).map((l, k) => {
        const head = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{6,}$/.test(l.trim()) || /:$/.test(l.trim());
        return <T key={k} v="bodyS" tone={head ? 'text' : 'text2'} style={head ? { fontFamily: fonts.bold } : undefined}>{l}</T>;
      })}
    </View>
  );
}
