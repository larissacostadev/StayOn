import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useDietTemplate, useSaveDietTemplate } from '@/api/hooks';
import type { DietTemplate } from '@/api/types';
import { Field } from '@/components/Controls';
import { checkDraft, DEFAULT_TARGETS, DietEditor, draftsOf, emptyMeals, type DietDraft } from '@/components/DietEditor';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Note, Screen, TopBar } from '@/components/Layout';

const copyName = (n: string) => `${n.replace(/ \(cópia\)$/, '')} (cópia)`.slice(0, 60);

/** Create a diet template (blank, or a copy of `from`) or edit one of yours (`id`). */
export default function ModeloDieta() {
  const p = useLocalSearchParams<{ id?: string; from?: string }>();
  const id = Number(p.id ?? 0); const from = Number(p.from ?? 0);
  const q = useDietTemplate(id || from);
  if ((id || from) && q.isLoading) return <Screen><TopBar title="Modelo de dieta" /><Loading /></Screen>;
  if ((id || from) && !q.data) return <Screen><TopBar title="Modelo de dieta" /><ErrorState error={q.error ?? new Error('Modelo não encontrado.')} onRetry={() => q.refetch()} /></Screen>;
  return <Editor id={id || undefined} source={q.data} copy={!!from} />;
}

function Editor({ id, source, copy }: { id?: number; source?: DietTemplate; copy: boolean }) {
  const toast = useToast();
  const save = useSaveDietTemplate();
  const [name, setName] = useState(source ? (copy ? copyName(source.name) : source.name) : '');
  const [description, setDescription] = useState(source?.description ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [initial] = useState<DietDraft>(() => ({ targets: source?.targets ?? DEFAULT_TARGETS, meals: source ? draftsOf(source.meals) : emptyMeals() }));

  const submit = (draft: DietDraft) => {
    if (name.trim().length < 2) return setErr('Dê um nome ao modelo, por exemplo “Dieta fixa 1.200 kcal”.');
    const c = checkDraft(draft);
    if (c.error) return setErr(c.error);
    setErr(null);
    save.mutate({ id, name: name.trim(), description: description.trim(), targets: draft.targets, meals: c.meals.map((m) => ({ time: m.time, name: m.name, foods: m.foods })) }, {
      onSuccess: (t) => { toast(id ? 'Modelo salvo.' : `Modelo “${t.name}” criado.`); router.back(); },
      onError: (e) => setErr(e.message),
    });
  };

  return (
    <DietEditor title={<TopBar title={id ? 'Editar modelo' : 'Novo modelo'} />} initial={initial} saveLabel="Salvar modelo" saving={save.isPending} error={err} onSave={submit}
      noteLabel="Recado que vai junto (opcional)"
      top={() => (
        <View style={{ gap: 12 }}>
          <Field label="Nome do modelo" value={name} onChangeText={setName} placeholder="Dieta fixa 1.200 kcal" maxLength={60} />
          <Field label="Para quem é (opcional)" value={description} onChangeText={setDescription} placeholder="Ex.: emagrecimento, sem lactose" maxLength={300} />
          {copy && source?.starter ? <Note icon="food">Cópia de um modelo do StayOn. Revise as porções antes de mandar para um paciente.</Note> : null}
        </View>
      )} />
  );
}
