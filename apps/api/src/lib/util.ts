/** Local date (YYYY-MM-DD) in America/Sao_Paulo, so "today" matches the user. */
export function today(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ_APP ?? 'America/Sao_Paulo' }).format(d);
}

/** Any ISO date-time (with Z or offset) as the app's local time, "YYYY-MM-DDTHH:MM:SS", like stored activities. */
export function localDateTime(iso: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.TZ_APP ?? 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .format(new Date(iso)).replace(' ', 'T');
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
