import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useShopping } from '@/api/hooks';
import type { ShoppingList } from '@/api/types';
import { Button } from '@/components/Button';
import { CheckCircle, Chip, Segmented } from '@/components/Controls';
import { EmptyHero, ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { Accordion } from '@/components/Nutrition';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Ticked items stay on this device, so the list keeps its marks in the market without network. */
const KEY = 'stayon-shopping';
function loadChecks(): string[] {
  try {
    if (Platform.OS === 'web') return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '[]');
    const f = new File(Paths.document, `${KEY}.json`);
    return f.exists ? JSON.parse(f.textSync()) : [];
  } catch { return []; }
}
function saveChecks(keys: string[]) {
  try {
    if (Platform.OS === 'web') { globalThis.localStorage?.setItem(KEY, JSON.stringify(keys)); return; }
    const f = new File(Paths.document, `${KEY}.json`);
    if (!f.exists) f.create();
    f.write(JSON.stringify(keys));
  } catch { /* marks still work until the app closes */ }
}

const DAYS = [{ key: '3', label: '3 dias' }, { key: '7', label: '1 semana' }, { key: '14', label: '2 semanas' }] as const;

function asText(l: ShoppingList, checked: Set<string>) {
  const lines = [`Lista de compras · ${l.days === 7 ? '1 semana' : l.days === 14 ? '2 semanas' : `${l.days} dias`} (StayOn)`];
  for (const g of l.groups) {
    const left = g.items.filter((i) => !checked.has(i.key));
    if (!left.length) continue;
    lines.push('', g.name.toUpperCase(), ...left.map((i) => `☐ ${i.name}: ${i.amount}${i.detail ? ` (${i.detail})` : ''}`));
  }
  return lines.join('\n');
}

/** What to buy for the diet plan: the option picked for each meal, times the days, by market section. */
export default function ListaCompras() {
  const t = useTheme();
  const toast = useToast();
  const [days, setDays] = useState<'3' | '7' | '14'>('7');
  const [pick, setPick] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(() => new Set(loadChecks()));
  const q = useShopping(Number(days), pick);
  const l = q.data;

  const toggle = (key: string) => setChecked((old) => {
    const next = new Set(old);
    if (next.has(key)) next.delete(key); else next.add(key);
    saveChecks([...next]);
    return next;
  });
  const clear = () => { setChecked(new Set()); saveChecks([]); toast('Marcações limpas.'); };
  const share = async () => {
    if (!l) return;
    const text = asText(l, checked);
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) { await nav.share({ title: 'Lista de compras', text }); return; }
        await Clipboard.setStringAsync(text);
        toast('Lista copiada. Cole no WhatsApp ou nas notas.');
        return;
      }
      await Share.share({ message: text, title: 'Lista de compras' });
    } catch { /* closed the share sheet */ }
  };

  const total = l?.count ?? 0;
  const done = l ? l.groups.reduce((n, g) => n + g.items.filter((i) => checked.has(i.key)).length, 0) : 0;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      bottom={total ? <Button title="Compartilhar lista" icon="share" full onPress={share} /> : undefined}>
      <TopBar title="LISTA DE COMPRAS" />
      <Segmented items={[...DAYS]} value={days} onChange={setDays} />
      {q.isLoading ? <Loading /> : q.isError && !l ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !l || !l.meals.length ? (
        <EmptyHero icon="food" title="Sem plano alimentar" sub="A lista é montada a partir das refeições do seu plano. Quando houver refeições, ela aparece aqui." />
      ) : (
        <>
          <Row gap={10}>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28 }}>{done}/{total}</T>
              <T v="caption" tone="muted">itens marcados</T>
            </View>
            {done ? <Button title="Limpar marcados" kind="ghost" size="m" onPress={clear} /> : null}
          </Row>
          <Accordion icon="food" title="Opção de cada refeição" sub="A lista usa a opção que você mais escolhe. Troque aqui.">
            <View style={{ gap: 14 }}>
              {l.meals.filter((m) => m.options.length > 1).map((m) => (
                <View key={m.id} style={{ gap: 6 }}>
                  <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">{m.time} · {m.name}</T>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {m.options.map((o) => <Chip key={o.id} label={o.title} on={m.optionId === o.id} onPress={() => setPick((p) => ({ ...p, [m.id]: o.id }))} />)}
                  </ScrollView>
                </View>
              ))}
              {l.meals.every((m) => m.options.length <= 1) ? <T v="bodyS" tone="muted">Cada refeição do seu plano tem uma opção só.</T> : null}
            </View>
          </Accordion>
          {l.groups.map((g) => (
            <Card key={g.name} gap={2} pad={16}>
              <H2>{g.name}</H2>
              {g.items.map((i) => {
                const on = checked.has(i.key);
                return (
                  <Pressable key={i.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${i.name}, ${i.amount}`} onPress={() => toggle(i.key)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.divider, opacity: on ? 0.55 : 1 }}>
                    <CheckCircle on={on} size={26} />
                    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                      <T style={{ fontSize: 15, fontFamily: fonts.semibold, textDecorationLine: on ? 'line-through' : 'none' }}>{i.name}</T>
                      <T v="caption" tone="muted" numberOfLines={1}>{i.meals.join(' · ')}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T style={{ fontSize: 15, fontFamily: fonts.bold }}>{i.amount}</T>
                      {i.detail ? <T v="caption" tone="muted">{i.detail}</T> : null}
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ))}
          <Note icon="food">As quantidades somam a porção do plano por dia. Compre um pouco a mais de frutas e verduras, que perdem peso ao limpar.</Note>
          <Row gap={6} style={{ justifyContent: 'center' }}>
            <Icon name="lock" size={14} color={t.muted} />
            <T v="caption" tone="muted">As marcações ficam só neste aparelho.</T>
          </Row>
        </>
      )}
    </Screen>
  );
}
