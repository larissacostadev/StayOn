import { getAudioContext } from 'expo-audio/build/AudioUtils.web';

/**
 * Safari on the iPhone only starts audio inside a tap. Called right in the tap that opens the call or
 * starts dictation: it wakes the context that measures the microphone level (to know when you stopped
 * talking) and the speech voice, so they keep working afterwards.
 */
export function unlockAudio() {
  try { const ctx = getAudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* no Web Audio */ }
  try {
    const s = window.speechSynthesis;
    if (s && !s.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; s.speak(u); }
  } catch { /* no speech */ }
}
