/** pt-BR formatting helpers used across screens. */
const nf = (d: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export const num = (n: number | null | undefined, d = 0) => (n == null ? '—' : nf(d).format(n));
export const km = (m: number | null | undefined, d = 2) => (m == null ? '—' : nf(d).format(m / 1000));

export function pace(sPerKm: number | null | undefined) {
  if (!sPerKm) return '—';
  const s = Math.round(sPerKm);
  return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`;
}

/** 42:57, 1:45:34 */
export function clock(totalS: number | null | undefined) {
  if (totalS == null) return '—';
  const s = Math.round(totalS);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

/** 1h05, 55 min */
export function duration(totalS: number | null | undefined) {
  if (!totalS) return '—';
  const m = Math.round(totalS / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}

const parse = (s: string) => new Date(s.length <= 10 ? `${s}T12:00:00` : s.replace(' ', 'T'));
const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const WEEK_SHORT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** "Hoje, 6:42", "Ontem, 19:10", "Domingo", "12/11" */
export function when(s: string) {
  const d = parse(s);
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = s.slice(0, 10);
  const t = todayISO();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yISO = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  if (day === t) return `Hoje, ${hm}`;
  if (day === yISO) return `Ontem, ${hm}`;
  const diff = (Date.parse(t) - Date.parse(day)) / 864e5;
  if (diff < 7) return cap(WEEK[d.getDay()]);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** "há 42 min", "1 h", "2 d" — for comments */
export function ago(s: string) {
  const diff = (Date.now() - parse(s).getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} d`;
}

export const weekdayShort = (iso: string) => WEEK_SHORT[parse(iso).getDay()];
export const dayOfMonth = (iso: string) => String(parse(iso).getDate());
export const ddmm = (iso: string) => { const d = parse(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const monthName = (iso: string) => MONTHS[parse(iso).getMonth()];
export const longDate = (iso = todayISO()) => { const d = parse(iso); return `${cap(WEEK[d.getDay()])}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };
export const brDate = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
export const isoFromBr = (br: string) => { const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
