/**
 * Safari on the iPhone asks for the microphone again every time a page opens a new microphone stream.
 * Dictation and the call open one per clip, so it would ask at every sentence. Here the first stream is
 * kept and each recording gets a copy of it (no new question). It is let go after a few idle minutes,
 * or when the app goes to the background, so the microphone is not left on.
 */
const IDLE_MS = 3 * 60_000;
let master: MediaStream | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let installed = false;

function release() {
  if (timer) clearTimeout(timer);
  timer = null;
  master?.getTracks().forEach((t) => t.stop());
  master = null;
}

export function installMicReuse() {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  if (installed || !md?.getUserMedia) return;
  installed = true;
  const original = md.getUserMedia.bind(md);
  md.getUserMedia = async (c?: MediaStreamConstraints) => {
    if (!c?.audio || c.video) return original(c);
    if (!master || master.getAudioTracks().every((t) => t.readyState === 'ended')) master = await original({ audio: true });
    if (timer) clearTimeout(timer);
    timer = setTimeout(release, IDLE_MS);
    return master.clone();
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') release(); });
}
