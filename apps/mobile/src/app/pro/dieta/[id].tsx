import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { useDietTemplates, useProClient, useSaveDiet, useSaveDietTemplate } from '@/api/hooks';
import type { DietTemplate, ProClientDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { checkDraft, DEFAULT_TARGETS, DietEditor, draftsOf, emptyMeals, type DietDraft } from '@/components/DietEditor';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Note, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { fonts } from '@/theme/tokens';

export default function Dieta() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const q = useProClient(id);
  if (q.isLoading) return <Screen><TopBar title="Dieta" /><Loading /></Screen>;
  if ((q.isError && !q.data) || !q.data) return <Screen><TopBar title="Dieta" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  return <ClientDiet d={q.data} />;
}

function ask(title: string, msg: string, ok: string, run: () => void) {
  if (Platform.OS === 'web') { if (globalThis.confirm?.(`${title}\n\n${msg}`)) run(); return; }
  Alert.alert(title, msg, [{ text: 'Voltar', style: 'cancel' }, { text: ok, onPress: run }]);
}

/** The client's diet: start from a template if wanted, adapt it to this person, save. */
function ClientDiet({ d }: { d: ProClientDetail }) {
  const toast = useToast();
  const save = useSaveDiet(d.client.id);
  const saveTpl = useSaveDietTemplate();
  const templates = useDietTemplates();
  const first = d.client.name.split(' ')[0];
  const [err, setErr] = useState<string | null>(null);
  // A new key remounts the editor with the template's meals.
  const [version, setVersion] = useState(0);
  const [initial, setInitial] = useState<DietDraft>(() => {
    const mine = d.diet.meals.filter((m) => !m.byClient);
    return {
      targets: d.diet.targets ?? DEFAULT_TARGETS,
      meals: mine.length ? mine.map((m) => ({ key: `m${m.id}`, id: m.id, time: m.time, name: m.name, foods: m.foods })) : emptyMeals(),
    };
  });
  const [from, setFrom] = useState<string | null>(null);

  const apply = (tpl: DietTemplate, current: DietDraft) => {
    const go = () => {
      setInitial({ targets: { ...tpl.targets, note: current.targets.note }, meals: draftsOf(tpl.meals) });
      setVersion((v) => v + 1); setFrom(tpl.name); setErr(null);
      toast(`Modelo “${tpl.name}” carregado. Ajuste para ${first} e salve.`);
    };
    if (current.meals.some((m) => m.foods.length)) ask(`Usar “${tpl.name}”?`, `As refeições que estão na tela são trocadas pelas do modelo. Nada muda para ${first} até você salvar.`, 'Usar modelo', go);
    else go();
  };
  const submit = (draft: DietDraft) => {
    const c = checkDraft(draft);
    if (c.error) return setErr(c.error);
    setErr(null);
    save.mutate({ targets: draft.targets, meals: c.meals.map((m) => ({ id: m.id, time: m.time, name: m.name, foods: m.foods })) }, {
      onSuccess: () => { toast(`Dieta de ${first} salva. ${first} já vê no app.`); router.back(); },
      onError: (e) => setErr(e.message),
    });
  };
  const asTemplate = (draft: DietDraft) => {
    const c = checkDraft(draft);
    if (c.error) return setErr(c.error);
    const name = `${Math.round(draft.targets.kcal)} kcal · modelo de ${first}`.slice(0, 60);
    saveTpl.mutate({ name, description: '', targets: { ...draft.targets, note: '' }, meals: c.meals.map((m) => ({ time: m.time, name: m.name, foods: m.foods })) }, {
      onSuccess: (t) => toast(`Salvo como modelo “${t.name}”. Renomeie em Modelos de dieta.`),
      onError: (e) => setErr(e.message),
    });
  };

  return (
    <DietEditor key={version} title={<TopBar title={`Dieta de ${first}`} />} initial={initial} saveLabel="Salvar dieta" saving={save.isPending} error={err} onSave={submit}
      top={(draft) => (
        <View style={{ gap: 8 }}>
          <T style={{ fontSize: 13, fontFamily: fonts.semibold }} tone="text2">Começar de um modelo</T>
          {templates.isLoading ? <Loading /> : templates.data?.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {templates.data.map((tpl) => <Chip key={tpl.id} icon="copy" label={`${tpl.name} · ${tpl.kcal} kcal`} on={from === tpl.name} onPress={() => apply(tpl, draft)} />)}
            </ScrollView>
          ) : <T v="caption" tone="muted">Você ainda não tem modelos.</T>}
          {from ? <Note icon="food">Montado a partir de “{from}”. Troque o que {first} não come (por exemplo, arroz por batata-doce): o modelo não muda.</Note> : null}
        </View>
      )}
      footer={(draft) => (
        <>
          <Button title="Salvar também como modelo" kind="outline" icon="copy" full loading={saveTpl.isPending} onPress={() => asTemplate(draft)} />
          <Button title="Ver meus modelos" kind="ghost" icon="plan" full onPress={() => router.push('/pro/modelos-dieta')} />
          <Note icon="food">Refeições sem alimentos não são salvas. As que {first} cadastrou por conta própria continuam como estão.</Note>
        </>
      )} />
  );
}
