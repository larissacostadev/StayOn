/**
 * Speech for the web app (Safari on the iPhone), straight on the browser's speechSynthesis.
 * expo-speech waits for a "voices changed" event that Safari often never sends, so it could stay
 * silent forever. Here the voice list is read with a short wait, and the utterance is kept in memory
 * (Safari drops the end event of an utterance it has garbage-collected).
 */
const synth = () => (typeof window !== 'undefined' ? window.speechSynthesis : undefined);

let current: SpeechSynthesisUtterance | null = null;

/**
 * Safari 17+: "playback" lets the page's sound play even with the iPhone on silent; while the
 * microphone records it must be "play-and-record". Older Safari has no such setting (nothing happens).
 */
export function audioSession(type: 'playback' | 'play-and-record' | 'auto') {
  try { const n = navigator as unknown as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = type; } catch { /* not supported */ }
}
let chosen: SpeechSynthesisVoice | null | undefined;

const PREFERRED = ['luciana', 'fernanda', 'francisca', 'thalita', 'vitoria', 'female'];
const NOVELTY = ['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'felipe', 'male'];

async function voices(): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  if (!s) return [];
  const now = s.getVoices();
  if (now.length) return now;
  return new Promise((resolve) => {
    const done = () => { clearTimeout(t); s.removeEventListener?.('voiceschanged', done); resolve(s.getVoices()); };
    const t = setTimeout(done, 800);
    s.addEventListener?.('voiceschanged', done);
  });
}

async function voice(): Promise<SpeechSynthesisVoice | null> {
  if (chosen !== undefined) return chosen;
  const pt = (await voices()).filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('pt-br'));
  const score = (v: SpeechSynthesisVoice) => {
    const id = `${v.name} ${v.voiceURI}`.toLowerCase();
    if (NOVELTY.some((n) => id.includes(n))) return -1;
    const pref = PREFERRED.findIndex((n) => id.includes(n));
    return (id.includes('premium') ? 4 : id.includes('enhanced') ? 2 : 0) + (pref >= 0 ? 2 - pref * 0.1 : 0) + (v.localService ? 0.5 : 0);
  };
  const best = pt.map((v) => ({ v, s: score(v) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0]?.v ?? null;
  // An empty list can just mean "not loaded yet": try again next time.
  if (pt.length) chosen = best;
  return best;
}

/** Called inside a tap: Safari only lets a page speak after it spoke once in a tap. */
export function unlockSpeech() {
  const s = synth();
  audioSession('playback');
  if (!s || s.speaking) return;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'pt-BR'; s.speak(u); } catch { /* no speech */ }
}

export async function webSay(text: string, opts: { pitch: number; rate: number; onWord?: () => void }): Promise<void> {
  const s = synth();
  if (!s || !text) return;
  const v = await voice();
  audioSession('playback');
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    if (v) u.voice = v;
    u.pitch = opts.pitch;
    u.rate = opts.rate;
    u.volume = 1;
    let done = false;
    const end = () => { if (!done) { done = true; if (current === u) current = null; resolve(); } };
    u.onend = end; u.onerror = end;
    u.onboundary = () => opts.onWord?.();
    current = u;
    if (s.speaking || s.pending) s.cancel();
    if (s.paused) s.resume();
    s.speak(u);
  });
}

export function webStop() {
  const s = synth();
  if (s && (s.speaking || s.pending)) s.cancel();
}
