import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, type AudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { api, filePart } from '@/api/client';

/**
 * Voice for the On assistant, free and working in Expo Go:
 * - listening: the clip is recorded on the phone and the server turns it into text (Whisper on Groq);
 * - speaking: the phone's own voice reads the answer (expo-speech), nothing is sent anywhere.
 */

const RECORDING = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };
export const useVoiceRecorder = () => useAudioRecorder(RECORDING);

/** Starts recording. False when the person did not allow the microphone. */
export async function startRecording(rec: AudioRecorder): Promise<boolean> {
  const perm = await requestRecordingPermissionsAsync();
  if (!perm.granted) return false;
  await Speech.stop();
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  await rec.prepareToRecordAsync();
  rec.record();
  return true;
}

/** Stops and gives the clip back; the speaker is used again for the answer. */
export async function stopRecording(rec: AudioRecorder): Promise<{ uri: string; ms: number } | null> {
  const ms = rec.getStatus().durationMillis;
  try { await rec.stop(); } catch { return null; }
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
  return rec.uri ? { uri: rec.uri, ms } : null;
}

/** Sends the clip to the server and gets the text. The server does not keep the audio. */
export async function transcribe(uri: string): Promise<string> {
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
/** The best Portuguese (Brazil) voice installed on the phone; the enhanced ones sound far better. */
async function bestVoice(): Promise<string | undefined> {
  if (voiceId !== null) return voiceId;
  try {
    const voices = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language?.toLowerCase().replace('_', '-') === 'pt-br');
    voiceId = (voices.find((v) => String(v.quality) === 'Enhanced') ?? voices[0])?.identifier;
  } catch { voiceId = undefined; }
  return voiceId;
}

/** Reads the text aloud; resolves when it ends or is interrupted. */
export async function say(text: string): Promise<void> {
  const voice = await bestVoice();
  return new Promise((resolve) => {
    Speech.speak(forSpeech(text), { language: 'pt-BR', voice, onDone: () => resolve(), onStopped: () => resolve(), onError: () => resolve() });
  });
}

export const stopSpeaking = () => Speech.stop();
