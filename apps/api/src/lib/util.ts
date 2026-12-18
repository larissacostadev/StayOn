/** Local date (YYYY-MM-DD) in America/Sao_Paulo, so "today" matches the user. */
export function today(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ_APP ?? 'America/Sao_Paulo' }).format(d);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `date` (weeks start on Monday in Brazil's fitness apps). */
export function weekStart(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  return addDays(date, -dow);
}

export function weekdayIndex(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? '';
  return (first + last).toUpperCase();
}

export function paceSecondsPerKm(distanceM: number | null | undefined, durationS: number): number | null {
  if (!distanceM || distanceM < 50) return null;
  return Math.round(durationS / (distanceM / 1000));
}
