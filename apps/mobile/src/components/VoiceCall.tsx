import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Orb } from '@/components/Orb';
import { GradientBox } from '@/components/Layout';
import { T } from '@/components/Text';
import { unlockAudio } from '@/lib/unlockAudio';
import { abandonRecording, micLevel, say, startRecording, stopRecording, stopSpeaking, transcribe } from '@/lib/voice';
import { brand, fonts } from '@/theme/tokens';

type Phase = 'listening' | 'thinking' | 'speaking' | 'error';

const LABEL: Record<Phase, string> = { listening: 'Ouvindo…', thinking: 'Pensando…', speaking: 'Falando…', error: 'Pausado' };
const HINT: Record<Phase, string> = {
  listening: 'Fale normalmente. Quando você parar, eu respondo. Ou toque na esfera.',
  thinking: 'Consultando os seus dados do StayOn.',
  speaking: 'Toque na esfera para me interromper.',
  error: '',
};

// Voice activity, from the microphone level in dB (iOS/Android metering, -160 to 0).
const SPEECH_DB = -35;
const SILENCE_DB = -42;
const END_SILENCE_MS = 1300;
const MAX_TURN_MS = 45_000;
const clock = () => Date.now();

/**
 * A voice conversation with On, like a call: listens, sends what was said, reads the answer aloud and
 * listens again. Every turn also goes into the chat history. Mounted only while the call is open.
 */
export function VoiceCall({ onClose, ask }: { onClose: () => void; ask: (text: string) => Promise<string> }) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('listening');
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const level = useRef(new Animated.Value(0)).current;
  const alive = useRef(true);
  const busy = useRef(false);
  const vad = useRef({ spoke: false, silentSince: 0, startedAt: 0 });
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  const lastWord = useRef(0);
  /** While On speaks, the orb moves like a voice: bigger on each spoken word, small in between. */
  const talkMotion = () => {
    const id = setInterval(() => {
      const fresh = clock() - lastWord.current < 260;
      const target = fresh ? 0.55 + Math.random() * 0.45 : 0.12 + Math.random() * 0.38;
      Animated.timing(level, { toValue: target, duration: 130, useNativeDriver: true }).start();
    }, 140);
    return () => { clearInterval(id); Animated.timing(level, { toValue: 0, duration: 200, useNativeDriver: true }).start(); };
  };

  const stopPoll = () => { if (poll.current) clearInterval(poll.current); poll.current = null; level.setValue(0); };

  const listen = async () => {
    if (!alive.current) return;
    setPhase('listening'); setError('');
    const ok = await startRecording().catch(() => false);
    if (!alive.current) return;
    if (!ok) { setPhase('error'); setError('Permita o microfone para o StayOn (ou o Expo Go) nos Ajustes do iPhone para conversar com o On.'); return; }
    vad.current = { spoke: false, silentSince: 0, startedAt: clock() };
    stopPoll();
    poll.current = setInterval(() => {
      const db = micLevel();
      Animated.timing(level, { toValue: Math.max(0, Math.min(1, (db + 55) / 45)), duration: 110, useNativeDriver: true }).start();
      const v = vad.current;
      const now = clock();
      if (db > SPEECH_DB) { v.spoke = true; v.silentSince = 0; }
      else if (v.spoke && db < SILENCE_DB) {
        if (!v.silentSince) v.silentSince = now;
        else if (now - v.silentSince > END_SILENCE_MS) void finish();
      }
      if (now - v.startedAt > MAX_TURN_MS) void finish();
    }, 110);
  };

  const finish = async () => {
    if (busy.current || !alive.current) return;
    busy.current = true;
    stopPoll();
    try {
      const clip = await stopRecording();
      if (!alive.current) return;
      if (!clip || clip.ms < 500) { busy.current = false; void listen(); return; }
      setPhase('thinking');
      const text = await transcribe(clip.uri);
      if (!alive.current) return;
      if (!text) { busy.current = false; void listen(); return; }
      setHeard(text); setReply('');
      const answer = await ask(text);
      if (!alive.current) return;
      setReply(answer); setPhase('speaking');
      const stopTalk = talkMotion();
      await say(answer, () => { lastWord.current = clock(); });
      stopTalk();
      busy.current = false;
      void listen();
    } catch (e) {
      busy.current = false;
      if (!alive.current) return;
      setPhase('error');
      setError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');
    }
  };

  useEffect(() => {
    alive.current = true;
    activateKeepAwakeAsync('voice-call').catch(() => undefined); // the screen stays on during the call
    void listen();
    return () => {
      alive.current = false;
      stopPoll();
      void stopSpeaking();
      try { void Promise.resolve(deactivateKeepAwake('voice-call')).catch(() => undefined); } catch { /* not active (web without wake lock) */ }
      abandonRecording();
    };
    // Runs once per call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tapOrb = () => {
    unlockAudio();
    if (phase === 'listening') void finish();
    else if (phase === 'speaking') void stopSpeaking(); // `say` resolves and listening starts again
    else if (phase === 'error') void listen();
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <GradientBox colors={brand.cacau} style={{ flex: 1, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28, paddingHorizontal: 24 }}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <T style={{ fontFamily: fonts.bold, fontSize: 18, color: '#FFFFFF' }}>On</T>
          <T style={{ fontSize: 14, color: brand.heroMuted }} accessibilityLiveRegion="polite">{LABEL[phase]}</T>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={phase === 'listening' ? 'Terminei de falar' : phase === 'speaking' ? 'Interromper' : 'Tentar de novo'} onPress={tapOrb}>
            <Orb size={180} mode={phase === 'error' ? 'idle' : phase} level={level} />
          </Pressable>
          {phase === 'error' ? (
            <T center style={{ fontSize: 15, lineHeight: 22, color: brand.heroAccent, maxWidth: 300 }}>{error}</T>
          ) : (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <T center style={{ fontSize: 13, lineHeight: 19, color: brand.heroFaint, maxWidth: 280 }}>{HINT[phase]}</T>
              {/* The browser can't tell if the iPhone is on silent: the tip shows while On talks. */}
              {phase === 'speaking' && Platform.OS === 'web' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', maxWidth: 300 }}>
                  <Icon name="bell" size={16} color={brand.heroAccent} />
                  <T style={{ flex: 1, fontSize: 12, lineHeight: 17, color: brand.heroMuted }}>Sem som? Tire o iPhone do modo silencioso e aumente o volume.</T>
                </View>
              ) : null}
            </View>
          )}
        </View>

        <ScrollView style={{ maxHeight: 210, flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
          {heard ? <T style={{ fontSize: 14, lineHeight: 20, color: brand.heroMuted }}><T style={{ fontSize: 14, fontFamily: fonts.bold, color: brand.heroMuted }}>Você: </T>{heard}</T> : null}
          {reply ? <T style={{ fontSize: 16, lineHeight: 23, color: '#FFFFFF' }}>{reply}</T> : null}
        </ScrollView>

        <View style={{ alignItems: 'center', marginTop: 20, gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Encerrar conversa" onPress={onClose}
            style={({ pressed }) => ({ width: 72, height: 72, borderRadius: 36, backgroundColor: '#E5383B', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
            <View style={{ transform: [{ rotate: '135deg' }] }}><Icon name="call" size={30} color="#FFFFFF" /></View>
          </Pressable>
          <T style={{ fontSize: 12, color: brand.heroFaint }}>Encerrar</T>
        </View>
      </GradientBox>
    </Modal>
  );
}
