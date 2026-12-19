import { useEffect, useState } from 'react';

/** Time helpers for fasting, in the phone's own time zone. */
export const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function dayLabel(ms: number, now = Date.now()) {
  const day = (x: number) => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const diff = Math.round((day(ms) - day(now)) / 86_400_000);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff === -1) return 'ontem';
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const when = (ms: number, now = Date.now()) => `${dayLabel(ms, now)} às ${hhmm(ms)}`;
export function dur(min: number) {
  const h = Math.floor(min / 60), m = Math.max(0, min % 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
/** Clock that ticks: re-renders every `ms`. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return now;
}
