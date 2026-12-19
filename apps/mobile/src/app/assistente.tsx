import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useAiConversation, useAskAi, useClearAi, useSetConsent } from '@/api/hooks';
import type { AiCard, AiMessage } from '@/api/types';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Controls';
import { ErrorState, Loading, Sheet, SheetOption, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Delta, GradientBox, Label, Row } from '@/components/Layout';
import { Ring } from '@/components/Ring';
import { T } from '@/components/Text';
import { VoiceCall } from '@/components/VoiceCall';
import { confirmAction } from '@/lib/confirm';
import { abandonRecording, startRecording, stopRecording, transcribe } from '@/lib/voice';
import { unlockAudio } from '@/lib/unlockAudio';
import { brand, fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Outside AI services, as people know them. */
const PROVIDERS: Record<string, string> = { groq: 'Groq', gemini: 'Google Gemini', openrouter: 'OpenRouter', anthropic: 'Anthropic (Claude)', 'openai-compatible': 'serviço de IA configurado' };

/** Asked once, before the first question goes to an outside AI service. */
function ConsentCard({ provider, onAllow, busy }: { provider: string; onAllow: () => void; busy: boolean }) {
  const t = useTheme();
  return (
    <View style={{ gap: 12, padding: 18, borderRadius: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
      <Row gap={10}><Icon name="shield" size={22} color={t.text} /><T style={{ flex: 1, fontSize: 17, fontFamily: fonts.bold }}>Posso ler seus dados?</T></Row>
      <T v="bodyS" tone="text2">Para responder, o On consulta seus treinos, plano, recordes e, se você permitiu dados de saúde, suas medidas e alimentação.</T>
      <T v="bodyS" tone="text2">Só o necessário para cada pergunta vai para o {PROVIDERS[provider] ?? provider}, que gera a resposta. O On só lê: não muda nada na sua conta.</T>
      <T v="caption" tone="muted">Você pode desligar quando quiser em Privacidade e dados.</T>
      <Row gap={8} wrap>
        <Button title="Permitir" icon="check" size="m" loading={busy} onPress={onAllow} />
        <Button title="Ler a política" kind="ghost" size="m" onPress={() => router.push('/legal/privacidade')} />
      </Row>
    </View>
  );
}

const SUGGESTIONS = ['Como foi a minha semana?', 'Como está minha força?', 'Qual é o meu treino de hoje?', 'Quanto falta para o 10 km?', 'O que comer antes do treino?'];

function Cards({ cards }: { cards: AiCard[] }) {
  const t = useTheme();
  return (
    <>
      {cards.map((c, i) => {
        if (c.type === 'stats') return (
          <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
            {c.items.map((s) => (
              <View key={s.label} style={{ flex: 1, gap: 4, padding: 10, borderRadius: 14, backgroundColor: t.surfaceSunk }}>
                <Label>{s.label}</Label>
                <T style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 23 }} numberOfLines={1} adjustsFontSizeToFit>{s.value}</T>
                {s.delta ? <Delta text={s.delta} good={!s.delta.startsWith('+') || s.label === 'TREINOS' || s.label === 'MÚSCULO'} /> : null}
              </View>
            ))}
          </View>
        );
        if (c.type === 'links') return (
          <View key={i} style={{ gap: 8 }}>
            {c.items.map((l) => (
              <Pressable key={l.title} accessibilityRole="link" onPress={() => router.push(l.route as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: t.surfaceSunk }}>
                <GradientBox style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Icon name={(l.icon as IconName) ?? 'run'} size={18} /></GradientBox>
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 14, fontFamily: fonts.bold }}>{l.title}</T>
                  <T style={{ fontSize: 12 }} tone="muted">{l.subtitle}</T>
                </View>
                <Icon name="chev-r" size={18} color={t.text} />
              </Pressable>
            ))}
          </View>
        );
        if (c.type === 'actions') return (
          <Row key={i} gap={8} wrap>
            {c.items.map((a) => <Button key={a.label} title={a.label} kind={a.kind === 'primary' ? 'primary' : 'ghost'} size="m" onPress={() => (a.route ? router.push(a.route as never) : undefined)} />)}
          </Row>
        );
        return (
          <Pressable key={i} accessibilityRole="link" onPress={() => router.push(c.route as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T style={{ fontSize: 13, fontFamily: fonts.bold }} tone="brasa">{c.label}</T>
            <Icon name="chev-r" size={14} color={t.brasaText} />
          </Pressable>
        );
      })}
    </>
  );
}

function Msg({ m }: { m: AiMessage }) {
  const t = useTheme();
  if (m.role === 'user') return (
    <GradientBox style={{ alignSelf: 'flex-end', maxWidth: 290, paddingHorizontal: 14, paddingVertical: 12, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 6 }}>
      <T style={{ fontSize: 15, lineHeight: 22, color: brand.cacauText }}>{m.content}</T>
    </GradientBox>
  );
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: 320, gap: 10, padding: 14, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 6 }}>
      <T style={{ fontSize: 15, lineHeight: 22 }}>{m.content}</T>
      <Cards cards={m.cards} />
    </View>
  );
}

export default function Assistente() {
  const t = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const q = useAiConversation();
  const ask = useAskAi();
  const clear = useClearAi();
  const allow = useSetConsent();
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ text: string; error: string } | null>(null);
  const [menu, setMenu] = useState(false);
  const [call, setCall] = useState(false);
  const [dictation, setDictation] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const dictTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const demo = q.data?.provider === 'demo';

  /** Voice needs the AI on in the server and the person's permission to use it. */
  const voiceReady = () => {
    if (q.data?.needsConsent) { toast('Permita o assistente com IA acima para usar a voz.'); return false; }
    if (!q.data?.voice) { toast('A voz precisa da IA ligada no servidor. Por enquanto, use o microfone do teclado do iPhone.'); return false; }
    return true;
  };

  const stopDictation = async () => {
    if (dictTimer.current) clearTimeout(dictTimer.current);
    setDictation('transcribing');
    try {
      const clip = await stopRecording();
      const said = clip && clip.ms >= 500 ? await transcribe(clip.uri) : '';
      if (said) setText((old) => (old.trim() ? `${old.trim()} ${said}` : said));
      else toast('Não entendi. Tente falar de novo.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não consegui transcrever.', 'error');
    } finally { setDictation('idle'); }
  };

  const toggleDictation = async () => {
    if (dictation === 'transcribing') return;
    if (dictation === 'recording') { void stopDictation(); return; }
    unlockAudio();
    if (!voiceReady()) return;
    const ok = await startRecording().catch(() => false);
    if (!ok) { toast('Permita o microfone nos Ajustes do iPhone para ditar.', 'error'); return; }
    setDictation('recording');
    dictTimer.current = setTimeout(() => { void stopDictation(); }, 60_000);
  };

  useEffect(() => () => { if (dictTimer.current) clearTimeout(dictTimer.current); abandonRecording(); }, []);
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60); }, [q.data?.messages.length, pending, failed]);

  const send = (content: string) => {
    const c = content.trim();
    if (!c || ask.isPending || q.data?.needsConsent) return;
    setText(''); setPending(c); setFailed(null);
    ask.mutate(c, {
      onSuccess: () => setPending(null),
      onError: (e) => {
        setPending(null);
        if (e instanceof ApiError && e.code === 'ai_consent') { void q.refetch(); setText(c); return; }
        setFailed({ text: c, error: e.message });
      },
    });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 10, gap: 10 }}>
        <Row gap={10}>
          <IconButton name="chev-l" label="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))} />
          <Ring size={44} frac={0.75} stroke={14} />
          <View style={{ flex: 1, gap: 1 }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 17 }}>On</T>
            <T style={{ fontSize: 13 }} tone="muted" numberOfLines={1}>Seu assistente</T>
          </View>
          <IconButton name="call" label="Conversar por voz" bordered={false} bg={t.surface2} onPress={() => { unlockAudio(); if (dictation === 'idle' && voiceReady()) setCall(true); }} />
          <IconButton name="more" label="Opções" bordered={false} bg="transparent" onPress={() => setMenu(true)} />
        </Row>
        {demo ? (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: t.okBg }}>
            <Icon name="spark" size={20} color={t.okText} />
            <T style={{ flex: 1, fontSize: 13, lineHeight: 18, color: t.okText }}>
              <T style={{ fontSize: 13, fontFamily: fonts.bold, color: t.okText }}>Modo demonstração. </T>
              As respostas vêm de regras simples sobre os seus dados, sem inteligência artificial ligada.
            </T>
          </View>
        ) : null}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        {q.isLoading ? <Loading /> : (q.isError && !q.data) ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
          <>
            {q.data!.needsConsent ? (
              <ConsentCard provider={q.data!.provider} busy={allow.isPending} onAllow={() => allow.mutate({ purpose: 'ai', granted: true }, { onSuccess: () => { void q.refetch(); }, onError: (e) => toast(e.message, 'error') })} />
            ) : null}
            {!q.data!.messages.length && !pending && !q.data!.needsConsent ? (
              <View style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
                <Ring size={84} frac={0.75} stroke={12} />
                <T v="h2" center>OI, EU SOU O ON</T>
                <T v="bodyS" tone="text2" center style={{ maxWidth: 300 }}>Pergunte sobre seus treinos, sua evolução e a sua rotina. Eu uso os seus dados do StayOn.</T>
              </View>
            ) : null}
            {q.data!.messages.map((m) => <Msg key={m.id} m={m} />)}
            {pending ? (
              <>
                <Msg m={{ id: -1, role: 'user', content: pending, cards: [], provider: 'user', createdAt: '' }} />
                <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }} accessibilityLiveRegion="polite">
                  <ActivityIndicator color={brand.ouroDeep} size="small" />
                  <T v="bodyS" tone="muted">On está pensando…</T>
                </View>
              </>
            ) : null}
            {failed ? (
              <View style={{ alignSelf: 'flex-start', maxWidth: 320, gap: 10, padding: 14, borderRadius: 20, backgroundColor: t.dangerBg }}>
                <T v="bodyS" tone="brasa">Não consegui responder agora: {failed.error}</T>
                <Button title="Tentar de novo" kind="ghost" size="m" icon="refresh" onPress={() => send(failed.text)} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
          {SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}
        </ScrollView>
        <T style={{ fontSize: 12, textAlign: 'center' }} tone="muted">{q.data?.usage ? `${q.data.usage.used} de ${q.data.usage.limit} perguntas hoje · ` : ''}O On não prescreve treino nem dieta.</T>
        <Row gap={8} style={{ paddingHorizontal: 16 }}>
          <TextInput value={text} onChangeText={setText} placeholder={dictation === 'recording' ? 'Ouvindo… toque em parar quando terminar' : dictation === 'transcribing' ? 'Transcrevendo…' : 'Pergunte ao On'} placeholderTextColor={t.faint} accessibilityLabel="Pergunta" onSubmitEditing={() => send(text)} returnKeyType="send" maxLength={1000}
            style={{ flex: 1, height: 50, borderRadius: 25, backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong, paddingHorizontal: 18, fontFamily: fonts.body, fontSize: 15, color: t.text }} />
          {dictation === 'transcribing' ? (
            <View style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface2 }} accessibilityLabel="Transcrevendo"><ActivityIndicator color={brand.ouroDeep} size="small" /></View>
          ) : (
            <IconButton name={dictation === 'recording' ? 'stop' : 'mic'} label={dictation === 'recording' ? 'Parar de ditar' : 'Ditar pergunta'} size={50} bordered={false}
              bg={dictation === 'recording' ? '#E5383B' : t.surface2} color={dictation === 'recording' ? '#FFFFFF' : undefined} onPress={() => { void toggleDictation(); }} />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Enviar" disabled={!text.trim() || ask.isPending} onPress={() => send(text)} style={{ opacity: text.trim() ? 1 : 0.5 }}>
            <GradientBox style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}><Icon name="nav" size={22} /></GradientBox>
          </Pressable>
        </Row>
      </View>
      {call ? <VoiceCall onClose={() => setCall(false)} ask={async (c) => (await ask.mutateAsync({ content: c, voice: true })).assistant.content} /> : null}
      <Sheet visible={menu} onClose={() => setMenu(false)} title="ON">
        <SheetOption icon="trash" title="Limpar conversa" danger onPress={() => {
          setMenu(false);
          confirmAction('Limpar conversa?', 'O histórico com o On será apagado.', 'Limpar', () => clear.mutate(undefined, { onSuccess: () => toast('Conversa apagada.') }));
        }} />
      </Sheet>
    </KeyboardAvoidingView>
  );
}
