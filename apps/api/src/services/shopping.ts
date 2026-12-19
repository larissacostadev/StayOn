/**
 * Shopping list from the diet plan: the ingredients of the option picked for each meal, times the
 * number of days, summed by food and grouped by market section. Pure functions, so tests can check them.
 */
export type ShopIngredient = { name: string; measure: string; grams: string };
export type ShopItem = { key: string; name: string; amount: string; detail: string | null; meals: string[] };
export type ShopGroup = { name: string; items: ShopItem[] };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const num = (s: string) => { const f = s.match(/^(\d+)\/(\d+)$/); return f ? Number(f[1]) / Number(f[2]) : Number(s.replace(',', '.')); };
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Market sections, checked in order: the first whose words match the food's name. */
const SECTIONS: [string, string[]][] = [
  ['Proteínas', ['frango', 'carne', 'patinho', 'alcatra', 'file', 'peixe', 'tilapia', 'salmao', 'atum', 'sardinha', 'ovo', 'clara', 'whey', 'peito de peru', 'presunto', 'camarao', 'tofu', 'proteina']],
  ['Laticínios', ['iogurte', 'queijo', 'leite', 'requeijao', 'ricota', 'cottage', 'manteiga', 'kefir', 'creme de leite']],
  ['Frutas', ['banana', 'maca', 'mamao', 'morango', 'kiwi', 'abacaxi', 'manga', 'uva', 'laranja', 'melancia', 'melao', 'pera', 'acai', 'abacate', 'limao', 'mirtilo', 'goiaba', 'fruta']],
  ['Verduras e legumes', ['alface', 'tomate', 'cenoura', 'brocolis', 'abobrinha', 'abobora', 'cebola', 'alho', 'pepino', 'rucula', 'espinafre', 'couve', 'beterraba', 'chuchu', 'vagem', 'repolho', 'pimentao', 'legume', 'salada', 'vegetais', 'batata', 'mandioca', 'inhame', 'cheiro verde', 'salsinha']],
  ['Grãos, pães e massas', ['arroz', 'feijao', 'lentilha', 'grao de bico', 'aveia', 'granola', 'pao', 'tapioca', 'macarrao', 'massa', 'cuscuz', 'milho', 'quinoa', 'wrap', 'rap10', 'torrada', 'biscoito', 'farinha', 'crepioca']],
  ['Oleaginosas e sementes', ['castanha', 'amendoim', 'pasta de amendoim', 'amendoa', 'noz', 'chia', 'linhaca', 'gergelim', 'semente']],
];
export const SECTION_ORDER = [...SECTIONS.map(([s]) => s), 'Outros'];
/** Whole words only ("maca" is not "macarrao"), plurals allowed. */
const hasWord = (n: string, w: string) => new RegExp(`(^|[^a-z])${w}(s|es)?([^a-z]|$)`).test(n);
export const sectionOf = (name: string) => { const n = norm(name); return SECTIONS.find(([, words]) => words.some((w) => hasWord(n, w)))?.[0] ?? 'Outros'; };

/** "70 g", "200 ml", "1,5 kg" → amount in g or ml. */
function weight(grams: string): { v: number; u: 'g' | 'ml' } | null {
  const m = norm(grams).match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|gramas?|kg|ml|l|litros?)\b/);
  if (!m) return null;
  const v = num(m[1]); const u = m[2];
  if (u === 'kg') return { v: v * 1000, u: 'g' };
  if (u === 'l' || u.startsWith('litro')) return { v: v * 1000, u: 'ml' };
  return { v, u: u === 'ml' ? 'ml' : 'g' };
}
/** "2 unidades", "1/2 dose", "3 fatias" → count and unit word (singular). */
function count(measure: string): { v: number; u: string } | null {
  const m = norm(measure).match(/^(\d+(?:[.,]\d+)?|\d\/\d)\s+([a-z]+(?: de [a-z]+)?)/);
  if (!m) return null;
  const u = m[2].replace(/^(unidade|fatia|dose|pote|colher|xicara|concha|scoop|copo|lata|ramo|folha|file|pedaco)s?\b/, '$1').replace(/^colheres/, 'colher');
  return { v: num(m[1]), u };
}
const plural = (u: string, v: number) => (v <= 1 ? u : u.replace(/^(\w+?)(r)?(\b.*)$/, (_a, w: string, r: string | undefined, rest: string) => `${w}${r ? 'res' : 's'}${rest}`));

export function shoppingList(entries: { meal: string; ingredients: ShopIngredient[] }[], days: number): ShopGroup[] {
  const acc = new Map<string, { name: string; w: Map<string, number>; c: Map<string, number>; loose: boolean; meals: Set<string> }>();
  for (const e of entries) for (const ing of e.ingredients) {
    const key = norm(ing.name).replace(/\s+/g, ' ');
    if (!key) continue;
    const a = acc.get(key) ?? { name: ing.name.trim(), w: new Map(), c: new Map(), loose: false, meals: new Set<string>() };
    const w = weight(ing.grams); const c = count(ing.measure);
    if (w) a.w.set(w.u, (a.w.get(w.u) ?? 0) + w.v * days);
    if (c) a.c.set(c.u, (a.c.get(c.u) ?? 0) + c.v * days);
    if (!w && !c) a.loose = true;
    a.meals.add(e.meal);
    acc.set(key, a);
  }
  const groups = new Map<string, ShopItem[]>();
  for (const [key, a] of acc) {
    const ws = [...a.w].map(([u, v]) => (u === 'g' && v >= 1000 ? `${fmt(v / 1000)} kg` : u === 'ml' && v >= 1000 ? `${fmt(v / 1000)} L` : `${fmt(v)} ${u}`));
    const cs = [...a.c].map(([u, v]) => `${fmt(v)} ${plural(u, v)}`);
    const amount = ws[0] ?? cs[0] ?? 'a gosto';
    const detail = ws.length && cs.length === 1 ? `≈ ${cs[0]}` : null;
    const item = { key, name: a.name, amount, detail, meals: [...a.meals] };
    const s = sectionOf(a.name);
    groups.set(s, [...(groups.get(s) ?? []), item]);
  }
  return SECTION_ORDER.filter((s) => groups.has(s)).map((s) => ({ name: s, items: groups.get(s)!.sort((x, y) => x.name.localeCompare(y.name, 'pt-BR')) }));
}
