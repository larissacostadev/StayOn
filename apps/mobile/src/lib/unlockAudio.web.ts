import { getAudioContext } from 'expo-audio/build/AudioUtils.web';
import { unlockSpeech } from './webSpeech';

/**
 * Safari on the iPhone only starts audio inside a tap. Called right in the tap that opens the call or
 * starts dictation: it wakes the context that measures the microphone level (to know when you stopped
 * talking) and the speech voice, so they keep working afterwards.
 */
export function unlockAudio() {
  try { const ctx = getAudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* no Web Audio */ }
  unlockSpeech();
}
