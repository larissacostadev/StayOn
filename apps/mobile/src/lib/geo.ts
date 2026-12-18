export type Pt = { lat: number; lng: number; alt: number | null; t: number };

/** Distance in meters between two coordinates (haversine). */
export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Keeps at most `max` points, evenly spaced, always including the last one. */
export function downsample<T>(pts: T[], max = 600): T[] {
  if (pts.length <= max) return pts;
  const step = pts.length / max;
  const out: T[] = [];
  for (let i = 0; i < max - 1; i++) out.push(pts[Math.floor(i * step)]);
  out.push(pts[pts.length - 1]);
  return out;
}

/** Rough energy estimate (kcal) — shown as an estimate, there is no heart-rate sensor connected. */
export function estimateKcal(type: string, distanceM: number, durationS: number, weightKg = 70) {
  const km = distanceM / 1000;
  if (type === 'run') return Math.round(km * weightKg * 1.0);
  if (type === 'walk') return Math.round(km * weightKg * 0.6);
  if (type === 'bike') return Math.round(km * weightKg * 0.3);
  const met: Record<string, number> = { gym: 5, functional: 7, hyrox: 8, swim: 7, yoga: 3, other: 5 };
  return Math.round((met[type] ?? 5) * weightKg * (durationS / 3600));
}

export const OUTDOOR = ['run', 'walk', 'bike'];
