import { AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, type AudioRecorder } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { api, filePart } from '@/api/client';
import { installMicReuse } from './micStream';
import { audioSession, webSay, webStop } from './webSpeech';

installMicReuse();

/**
 * Voice for the On assistant, free and working in Expo Go:
 * - listening: the clip is recorded on the phone and the server turns it into text (Whisper on Groq);
 * - speaking: the phone's own voice reads the answer (expo-speech), nothing is sent anywhere.
 */

const PRESET = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };

/** The recorder options for this platform (what expo-audio's own hook passes to the native side). */
function platformOptions() {
  const { ios, android, web, ...common } = PRESET;
  return { ...common, ...(Platform.OS === 'ios' ? ios : Platform.OS === 'android' ? android : web) };
}

/**
 * One recorder per clip, owned here and not by a React hook: it is released only after the clip's
 * file was read, so leaving the screen or a re-render can never free it in the middle of a recording.
 */
let current: AudioRecorder | null = null;
type RecorderClass = new (options: object) => AudioRecorder;
const Native = AudioModule as unknown as { AudioRecorder?: RecorderClass; AudioRecorderWeb?: RecorderClass };
const Recorder = (Platform.OS === 'web' ? Native.AudioRecorderWeb : Native.AudioRecorder) as RecorderClass;

function release(rec: AudioRecorder | null) {
  try { (rec as unknown as { release?: () => void } | null)?.release?.(); } catch { /* already gone */ }
}

/** Starts recording. False when the person did not allow the microphone. */
export async function startRecording(): Promise<boolean> {
  const perm = await requestRecordingPermissionsAsync();
  if (!perm.granted) return false;
  abandonRecording();
  await stopSpeaking();
  if (Platform.OS === 'web') audioSession('play-and-record');
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  const rec = new Recorder(platformOptions());
  current = rec;
  await rec.prepareToRecordAsync();
  if (current !== rec) { release(rec); return false; } // cancelled while preparing
  rec.record();
  return true;
}

/** Stops and gives the clip back; the speaker is used again for the answer. */
export async function stopRecording(): Promise<{ uri: string; ms: number } | null> {
  const rec = current;
  current = null;
  if (!rec) return null;
  let ms = 0;
  let uri: string | null = null;
  try {
    ms = rec.getStatus().durationMillis;
    await rec.stop();
    uri = rec.uri;
  } catch { uri = null; }
  release(rec);
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
  return uri ? { uri, ms } : null;
}

/** On leaving the screen or hanging up: stop and throw the clip away. */
export function abandonRecording() {
  const rec = current;
  current = null;
  if (!rec) return;
  try { rec.stop().catch(() => undefined).finally(() => release(rec)); } catch { release(rec); }
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
}

/** Microphone level in dB (silence when not recording). */
export function micLevel(): number {
  try { return current?.getStatus().metering ?? -160; } catch { return -160; }
}

/** Sends the clip to the server and gets the text. The server does not keep the audio. */
export async function transcribe(uri: string): Promise<string> {
  if (Platform.OS !== 'web') {
    let ok = true;
    try { const f = new File(uri); ok = f.exists && (f.size ?? 0) > 0; } catch { ok = true; }
    if (!ok) throw new Error('A gravação não foi salva no celular. Tente de novo.');
  }
  const form = new FormData();
  if (Platform.OS === 'web') form.append('audio', await (await fetch(uri)).blob(), 'fala.webm');
  else form.append('audio', filePart(uri, 'fala.m4a', 'audio/mp4'));
  const r = await api<{ text: string }>('/ai/transcribe', { method: 'POST', form });
  return r.text.trim();
}

/** Text as it should be read aloud: no markdown, links or emoji. */
export function forSpeech(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#`>~|]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

let voiceId: string | undefined | null = null;
/** Female Brazilian Portuguese voices that sound natural (iOS: Luciana, Fernanda; Android names vary). */
const PREFERRED = ['luciana', 'fernanda', 'francisca', 'thalita', 'vitoria', 'female'];
/** iOS novelty voices: they exist in pt-BR but sound robotic. */
const NOVELTY = ['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'felipe', 'male'];

/**
 * The best young-sounding female pt-BR voice installed on the phone. Premium/enhanced versions sound far
 * more natural; they are free downloads in the phone's settings.
 */
async function bestVoice(): Promise<string | undefined> {
  if (voiceId !== null) return voiceId;
  try {
    const all = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language?.toLowerCase().replace('_', '-') === 'pt-br');
    const score = (v: { name?: string; identifier: string; quality?: unknown }) => {
      const id = `${v.name ?? ''} ${v.identifier}`.toLowerCase();
      if (NOVELTY.some((n) => id.includes(n))) return -1;
      const pref = PREFERRED.findIndex((n) => id.includes(n));
      const premium = id.includes('premium') ? 4 : String(v.quality) === 'Enhanced' || id.includes('enhanced') ? 2 : 0;
      return premium + (pref >= 0 ? 2 - pref * 0.1 : 0);
    };
    const best = all.map((v) => ({ v, s: score(v) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0]?.v;
    voiceId = best?.identifier;
  } catch { voiceId = undefined; }
  return voiceId;
}

/** Reads the text aloud; resolves when it ends or is interrupted. `onWord` fires as each word is spoken (iOS). */
export async function say(text: string, onWord?: () => void): Promise<void> {
  const spoken = forSpeech(text);
  if (Platform.OS === 'web') {
    // Same safety net as below: if Safari never reports the end, listening starts again anyway.
    return Promise.race([webSay(spoken, { pitch: 1.1, rate: 1.05, onWord }), new Promise<void>((r) => setTimeout(r, 8000 + spoken.length * 110))]);
  }
  const voice = await bestVoice();
  return new Promise((resolve) => {
    let done = false;
    const end = () => { if (!done) { done = true; clearTimeout(guard); resolve(); } };
    // Safety net: if the phone never reports the end, listening starts again anyway.
    const guard = setTimeout(end, 8000 + spoken.length * 110);
    Speech.speak(spoken, { language: 'pt-BR', voice, pitch: 1.12, rate: Platform.OS === 'ios' ? 1.06 : 1.08, onDone: end, onStopped: end, onError: end, onBoundary: () => onWord?.() });
  });
}

export const stopSpeaking = async () => { if (Platform.OS === 'web') webStop(); else await Speech.stop(); };
