import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Platform, Pressable, Share, View } from 'react-native';
import { useShopping, useShoppingActions } from '@/api/hooks';
import type { ShopItem, ShopKind, ShoppingList } from '@/api/types';
import { Button } from '@/components/Button';
import { CheckCircle, Field, Segmented } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon } from '@/components/Icon';
import { Badge, Card, H2, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const KINDS = [{ key: 'week', label: 'Da semana' }, { key: 'month', label: 'Do mês' }] as const;
const ABOUT: Record<ShopKind, string> = {
  week: 'Frutas, verduras, legumes, ovos e frescos: o que estraga rápido e você repõe toda semana.',
  month: 'A compra grande: arroz, feijão, macarrão, carnes e tudo da despensa que a sua nutri passou.',
};

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

function confirm(title: string, msg: string, ok: string, run: () => void) {
  if (Platform.OS === 'web') { if (globalThis.confirm?.(`${title}\n\n${msg}`)) run(); return; }
  Alert.alert(title, msg, [{ text: 'Voltar', style: 'cancel' }, { text: ok, onPress: run }]);
}

function asText(l: ShoppingList, checked: Set<string>) {
  const lines = [`Lista de compras ${l.kind === 'week' ? 'da semana' : 'do mês'} (StayOn)`];
  for (const g of l.groups) {
    const left = g.items.filter((i) => !checked.has(i.key));
    if (!left.length) continue;
    lines.push('', g.name.toUpperCase(), ...left.map((i) => `☐ ${i.name}${i.amount && i.amount !== 'a gosto' ? `: ${i.amount}` : ''}`));
  }
  return lines.join('\n');
}

/** Two shopping lists from the diet plan: the week (fresh food) and the month (what keeps). */
export default function ListaCompras() {
  const t = useTheme();
  const toast = useToast();
  const [kind, setKind] = useState<ShopKind>('week');
  const [name, setName] = useState('');
  const q = useShopping(kind);
  const act = useShoppingActions(kind);
  const l = q.data;
  const checked = new Set(l?.checked ?? []);
  const total = l?.count ?? 0;
  const done = l?.checked.length ?? 0;

  const add = () => {
    const n = name.trim();
    if (!n) return;
    act.add.mutate(n, { onSuccess: () => { setName(''); toast('Item adicionado.'); }, onError: (e) => toast(e.message) });
  };
  const save = () => act.save.mutate(undefined, { onSuccess: (r) => toast(`Compra salva: ${r.checked} ${r.checked === 1 ? 'item' : 'itens'}.`), onError: (e) => toast(e.message) });
  const reset = () => confirm('Começar uma nova lista?', 'Tudo volta a ficar desmarcado. Os itens que você adicionou continuam.', 'Nova lista',
    () => act.reset.mutate(undefined, { onSuccess: () => toast('Lista nova pronta.'), onError: (e) => toast(e.message) }));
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

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      bottom={l ? (
        <Row gap={10}>
          <Button title="Enviar" icon="share" kind="ghost" onPress={share} accessibilityLabel="Compartilhar lista" />
          <View style={{ flex: 1 }}>
            <Button title={l.savedAt ? 'Salvar de novo' : 'Salvar compra'} icon="check" full disabled={!done} loading={act.save.isPending} onPress={save} />
          </View>
        </Row>
      ) : undefined}>
      <TopBar title="LISTA DE COMPRAS" />
      <Segmented items={[...KINDS]} value={kind} onChange={setKind} />
      {q.isLoading ? <Loading /> : q.isError && !l ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !l ? null : (
        <>
          <T v="bodyS" tone="text2">{ABOUT[kind]}</T>
          <Row gap={10}>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28 }}>{done}/{total}</T>
              <T v="caption" tone="muted">{l.savedAt ? `compra salva em ${dayMonth(l.savedAt)}` : 'no carrinho'}</T>
            </View>
            {done || l.savedAt ? <Button title="Nova lista" icon="refresh" kind="ghost" size="m" loading={act.reset.isPending} onPress={reset} /> : null}
          </Row>
          {l.resetDue ? (
            <Note icon="refresh" bg={t.okBg}>Esta lista tem mais de {kind === 'week' ? 'uma semana' : 'um mês'}. Hora de começar outra? Toque em “Nova lista”.</Note>
          ) : null}
          {!l.hasPlan ? (
            <Note icon="food">Você ainda não tem plano alimentar. Por enquanto a lista mostra os indispensáveis e os itens que você adicionar.</Note>
          ) : (
            <Note icon="comment">As quantidades valem se você comer aquele item todos os dias. Se for alternar com as trocas, leve menos de cada.</Note>
          )}
          {l.groups.map((g) => (
            <Card key={g.name} gap={2} pad={16}>
              <H2>{g.name}</H2>
              {g.hint ? <T v="bodyS" tone="muted" style={{ marginBottom: 6 }}>{g.hint}</T> : null}
              {g.items.map((i) => (
                <ItemRow key={i.key} i={i} on={checked.has(i.key)} onToggle={() => act.check.mutate({ key: i.key, on: !checked.has(i.key) })}
                  onRemove={i.custom ? () => act.remove.mutate(i.key) : undefined} />
              ))}
            </Card>
          ))}
          <Card gap={10} pad={16}>
            <H2>Quer levar mais alguma coisa?</H2>
            <Row gap={8}>
              <Field containerStyle={{ flex: 1 }} placeholder="Ex.: azeite, papel toalha" value={name} onChangeText={setName} maxLength={60} returnKeyType="done" onSubmitEditing={add} accessibilityLabel="Novo item" />
              <Button title="Pôr" icon="plus" size="m" disabled={!name.trim()} loading={act.add.isPending} onPress={add} accessibilityLabel="Adicionar item" />
            </Row>
          </Card>
          <Row gap={6} style={{ justifyContent: 'center' }}>
            <Icon name="lock" size={14} color={t.muted} />
            <T v="caption" tone="muted">Só você vê a sua lista.</T>
          </Row>
        </>
      )}
    </Screen>
  );
}

function ItemRow({ i, on, onToggle, onRemove }: { i: ShopItem; on: boolean; onToggle: () => void; onRemove?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: t.divider }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${i.name}${i.amount ? `, ${i.amount}` : ''}`} onPress={onToggle}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: on ? 0.55 : 1 }}>
        <CheckCircle on={on} size={26} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <T style={{ fontSize: 15, fontFamily: fonts.semibold, textDecorationLine: on ? 'line-through' : 'none' }}>{i.name}</T>
            {i.must ? <Badge text="Indispensável" gradient={brand.ouro} /> : null}
          </Row>
          {i.amount && i.amount !== 'a gosto' ? <T v="caption" tone="text2">{i.amount}{i.detail ? ` · ${i.detail}` : ''}</T> : i.detail ? <T v="caption" tone="muted">{i.detail}</T> : null}
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Tirar ${i.name}`} onPress={onRemove} hitSlop={8} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" size={18} color={t.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}
