/**
 * Shopping lists from the diet plan. Every food the plan allows (each option of each meal, and each swap
 * the nutritionist wrote in "ou …") becomes one item, split in two lists:
 *  - week:  what spoils fast (fruit, vegetables, eggs, dairy, bread);
 *  - month: what keeps (rice, beans, pasta, meat, the pantry).
 * Amounts are for eating that food every day it appears (the biggest portion in each meal), so a person
 * who alternates buys less: the screen says so. Pure functions, so tests can check them.
 */
export type ShopIngredient = { name: string; measure: string; grams: string; alt?: string };
export type ShopMeal = { name: string; note?: string | null; options: { ingredients: ShopIngredient[] }[] };
export type ShopKind = 'week' | 'month';
export type ShopItem = { key: string; name: string; amount: string; detail: string | null; must: boolean; meals: string[]; custom?: boolean };
export type ShopGroup = { name: string; hint: string | null; items: ShopItem[] };

export const SHOP_DAYS: Record<ShopKind, number> = { week: 7, month: 30 };

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const num = (s: string) => { const f = s.match(/^(\d+)\/(\d+)$/); return f ? Number(f[1]) / Number(f[2]) : Number(s.replace(',', '.')); };
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
/** Whole words only ("maca" is not "macarrao"), plurals allowed. */
const hasWord = (n: string, w: string) => new RegExp(`(^|[^a-z])${w}(s|es)?([^a-z]|$)`).test(n);
const any = (n: string, words: string[]) => words.some((w) => hasWord(n, w));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const FRUITS = ['banana', 'maca', 'mamao', 'morango', 'kiwi', 'abacaxi', 'manga', 'uva', 'laranja', 'melancia', 'melao', 'pera', 'abacate', 'limao', 'mirtilo', 'goiaba', 'maracuja', 'acerola', 'fruta'];
const VEGETABLES = ['alface', 'tomate', 'cenoura', 'brocolis', 'abobrinha', 'abobora', 'cebola', 'alho', 'pepino', 'rucula', 'espinafre', 'couve', 'couve-flor', 'beterraba', 'chuchu', 'vagem', 'repolho', 'pimentao', 'acelga', 'agriao', 'aspargo', 'aipo', 'berinjela', 'palmito', 'quiabo', 'gengibre', 'hortela', 'cheiro verde', 'salsinha', 'legume', 'verdura'];
const FRESH = ['ovo', 'clara', 'iogurte', 'queijo', 'requeijao', 'ricota', 'cottage', 'pao', 'kefir'];
const CARBS = ['arroz integral', 'batata', 'batata-doce', 'batata inglesa', 'inhame', 'mandioca', 'aipim', 'cuscuz', 'quinoa', 'lentilha', 'grao de bico'];
const MEATS = ['frango', 'patinho', 'alcatra', 'carne', 'peixe', 'tilapia', 'salmao', 'atum', 'sardinha', 'hamburguer', 'peito de peru', 'camarao'];

/** The always-there items: a person can't plan a month of meals without them. */
const MUST: { key: string; name: string; words: string[] }[] = [
  { key: 'arroz', name: 'Arroz', words: ['arroz'] },
  { key: 'feijao', name: 'Feijão', words: ['feijao'] },
  { key: 'macarrao', name: 'Macarrão', words: ['macarrao', 'massa'] },
];

/** Groups in screen order, with the advice shown above them. */
const GROUPS: Record<ShopKind, { name: string; hint: string | null }[]> = {
  week: [
    { name: 'Frutas', hint: 'Escolha 2 ou 3 frutas para a semana. Não precisa levar todas: elas são as trocas que a nutri liberou.' },
    { name: 'Verduras e legumes', hint: 'Para as saladas: pelo menos 1 verdura e 1 legume. Quanto mais cor no prato, melhor.' },
    { name: 'Ovos, laticínios e pães', hint: 'Frescos: duram cerca de uma semana na geladeira.' },
  ],
  month: [
    { name: 'Indispensáveis', hint: 'Arroz, feijão e macarrão nunca podem faltar.' },
    { name: 'Carnes e proteínas', hint: 'Tenha sempre pelo menos uma carne. Se já leva frango e patinho, não precisa das outras: só se quiser variar.' },
    { name: 'Outros carboidratos', hint: 'Não precisa de 3 tipos de carboidrato: o arroz já resolve. Estes são para variar, se você quiser.' },
    { name: 'Despensa', hint: 'Duram bastante: 1 pacote de cada costuma render o mês.' },
  ],
};
export const CUSTOM_GROUP = 'Seus itens';

/** Which list and group a food goes to. */
export function placeOf(name: string): { kind: ShopKind; group: string; must: string | null } {
  const n = norm(name);
  if (/^pa(o|es)\b/.test(n)) return { kind: 'week', group: 'Ovos, laticínios e pães', must: null };
  if (/\b(molho|extrato)\b/.test(n)) return { kind: 'month', group: 'Despensa', must: null };
  if (hasWord(n, 'arroz') && !hasWord(n, 'integral')) return { kind: 'month', group: 'Indispensáveis', must: 'arroz' };
  for (const m of MUST.slice(1)) if (any(n, m.words)) return { kind: 'month', group: 'Indispensáveis', must: m.key };
  if (any(n, MEATS) || hasWord(n, 'whey')) return { kind: 'month', group: 'Carnes e proteínas', must: null };
  if (any(n, CARBS)) return { kind: 'month', group: 'Outros carboidratos', must: null };
  if (/leite em po|doce de leite|rap ?10|torrada/.test(n)) return { kind: 'month', group: 'Despensa', must: null };
  if (any(n, FRUITS)) return { kind: 'week', group: 'Frutas', must: null };
  if (any(n, VEGETABLES)) return { kind: 'week', group: 'Verduras e legumes', must: null };
  if (any(n, FRESH) || hasWord(n, 'leite')) return { kind: 'week', group: 'Ovos, laticínios e pães', must: null };
  return { kind: 'month', group: 'Despensa', must: null };
}

/** The name to look for at the market: "Filé de frango grelhado" → "Frango", "patinho cozido" → "Patinho". */
export function shopName(name: string): string {
  const n = norm(name);
  const pairs: [RegExp, string][] = [
    [/\barroz integral\b/, 'Arroz integral'], [/\barroz\b/, 'Arroz'], [/\bfeijao\b/, 'Feijão'],
    [/\b(frango)\b/, 'Peito de frango'], [/\bpatinho\b/, 'Patinho (bife ou moído)'], [/\balcatra\b/, 'Alcatra'],
    [/\b(peixe|tilapia)\b/, 'Filé de peixe'], [/\batum\b/, 'Atum em lata'], [/\b(ovo|ovos|clara|claras)\b/, 'Ovos'],
    [/\bwhey\b/, 'Whey protein'], [/\bcafe\b/, 'Café'], [/^minas\b/, 'Queijo minas'], [/^cottage\b/, 'Queijo cottage'],
    [/^(creme de )?ricota\b/, 'Ricota (ou creme de ricota light)'], [/^creme cottage\b/, 'Queijo cottage'],
    [/\btapioca\b/, 'Tapioca (goma)'], [/\bbatata-?doce\b/, 'Batata-doce'], [/\bbatata inglesa\b/, 'Batata inglesa'],
    [/\b(macarrao|massa)\b/, 'Macarrão'],
  ];
  for (const [re, out] of pairs) if (re.test(n)) return out;
  const clean = name.replace(/\([^)]*\)/g, '').replace(/\b(cozid[oa]s?|assad[oa]s?|grelhad[oa]s?|desfiad[oa]s?|moíd[oa]s?|seco|picad[oa]s?)\b(\s+ou\s+\S+)?/gi, '').replace(/\s+/g, ' ').trim();
  return cap(clean || name.trim());
}

type Portion = { g?: number; ml?: number; un?: number };
/** "70 g" / "200 ml" / "1,5 kg" and "2 unidades" / "1 un" → portion; units only for things sold by the unit. */
function portionOf(measure: string, grams: string): Portion {
  const p: Portion = {};
  const w = norm(grams).match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|gramas?|kg|ml|l|litros?)\b/);
  if (w) {
    const v = num(w[1]); const u = w[2];
    if (u === 'kg') p.g = v * 1000; else if (u === 'l' || u.startsWith('litro')) p.ml = v * 1000; else if (u === 'ml') p.ml = v; else p.g = v;
  }
  const c = norm(measure).match(/^(\d+(?:[.,]\d+)?|\d\/\d)\s+(un|unidades?|claras?|ovos?)\b/);
  if (c) p.un = num(c[1]);
  return p;
}

/** "ou mamão 150 g · maçã 1 un" / "ou minas · cottage · ricota (30 g)" → swaps with their portion. */
export function parseAlt(alt: string | undefined, main: Portion): { name: string; portion: Portion }[] {
  if (!alt) return [];
  let s = alt.trim().replace(/^ou\s+/i, '');
  if (/^(pelo menos|a gosto)/i.test(s)) return [];
  let shared: Portion | null = null;
  const tail = s.match(/\((\d+(?:[.,]\d+)?\s*(?:g|ml))\)\s*$/i);
  if (tail) { shared = portionOf('', tail[1]); s = s.slice(0, tail.index).trim(); }
  return s.split(/\s*·\s*/).filter(Boolean).flatMap((part) => {
    const m = part.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(g|ml|un|unidades?|fatias?)$/i);
    if (!m) return [{ name: part.trim(), portion: shared ?? main }];
    const u = m[3].toLowerCase();
    const portion = u === 'g' || u === 'ml' ? portionOf('', `${m[2]} ${u}`) : u.startsWith('fatia') ? { g: main.g, ml: main.ml } : { un: num(m[2]) };
    return [{ name: m[1].trim(), portion }];
  });
}

/** "Vegetais A: acelga, abobrinha, …" lines of a meal's note → the vegetables, for the salad. */
export function vegetablesOf(note: string | null | undefined): string[] {
  if (!note) return [];
  return note.split('\n').filter((l) => /^\s*vegetais\s+[a-z]\s*:/i.test(l))
    .flatMap((l) => l.replace(/^[^:]*:/, '').replace(/\.\s*$/, '').split(',').map((v) => cap(v.trim()))).filter(Boolean);
}

/** Things that are not bought as such ("Salada livre", "suco verde", "Alface e tomate" splits in two). */
function expand(name: string): string[] {
  const n = norm(name);
  if (/^(salada|suco)\b/.test(n)) return [];
  const pair = name.replace(/\([^)]*\)/g, '').trim().match(/^(\S+)\s+e\s+(\S+)$/i);
  return pair ? [cap(pair[1]), cap(pair[2])] : [name];
}

function amountOf(p: Portion, days: number, kind: ShopKind, byUnit: boolean): { amount: string; detail: string | null } {
  if (byUnit && p.un != null) p = { un: p.un };
  const w = p.g != null ? { v: p.g * days, u: 'g' } : p.ml != null ? { v: p.ml * days, u: 'ml' } : null;
  const per = kind === 'week' ? 'semana' : 'mês';
  const un = p.un != null ? `${fmt(Math.ceil(p.un * days))} unidades` : null;
  if (!w && !un) return { amount: 'a gosto', detail: null };
  const ws = w ? (w.v >= 1000 ? `${fmt(w.v / 1000)} ${w.u === 'g' ? 'kg' : 'L'}` : `${fmt(Math.ceil(w.v / 10) * 10)} ${w.u}`) : null;
  return { amount: `≈ ${ws ?? un} por ${per}`, detail: ws && un ? `ou ${un}` : null };
}

/** The list of one kind: groups in order, items by name, the must-haves always there. */
export function shoppingList(meals: ShopMeal[], kind: ShopKind): ShopGroup[] {
  const days = SHOP_DAYS[kind];
  // per food: per meal, the biggest portion among its options; then summed over meals
  const acc = new Map<string, { name: string; perMeal: Map<string, Portion>; loose: boolean }>();
  const add = (rawName: string, portion: Portion, meal: string) => {
    const parts = expand(rawName);
    for (const n of parts) {
      const name = shopName(n);
      const key = norm(name);
      if (!key) continue;
      // a shared portion ("Alface e tomate 20 g") or coffee by the cup says nothing about what to buy
      if (parts.length > 1 || key === 'cafe') portion = {};
      const a = acc.get(key) ?? { name, perMeal: new Map<string, Portion>(), loose: false };
      // rice and beans are weighed cooked in the plan; they're bought raw (about 2.5× less)
      const pt = /^(arroz|feijao)/.test(key) && portion.g ? { ...portion, g: portion.g / 2.5 } : portion;
      const prev = a.perMeal.get(meal) ?? {};
      a.perMeal.set(meal, { g: max(prev.g, pt.g), ml: max(prev.ml, pt.ml), un: max(prev.un, pt.un) });
      acc.set(key, a);
    }
  };
  for (const m of meals) {
    for (const o of m.options) for (const ing of o.ingredients) {
      const main = portionOf(ing.measure, ing.grams);
      add(ing.name, main, m.name);
      for (const s of parseAlt(ing.alt, main)) add(s.name, s.portion, m.name);
    }
    for (const v of vegetablesOf(m.note)) add(v, {}, m.name);
  }
  for (const m of MUST) if (![...acc.keys()].some((k) => placeOf(k).must === m.key)) acc.set(m.key, { name: m.name, perMeal: new Map(), loose: true });

  const groups = new Map<string, ShopItem[]>();
  for (const [key, a] of acc) {
    const place = placeOf(a.name);
    if (place.kind !== kind) continue;
    const total: Portion = {};
    for (const p of a.perMeal.values()) for (const u of ['g', 'ml', 'un'] as const) if (p[u] != null) total[u] = (total[u] ?? 0) + p[u]!;
    const { amount, detail } = a.perMeal.size ? amountOf(total, days, kind, key === 'ovos') : { amount: 'a gosto', detail: 'Não está no seu plano: combine a porção com a sua nutri' };
    const raw = /^(arroz|feijao)/.test(key) && a.perMeal.size ? 'peso cru' : null;
    const item: ShopItem = { key, name: a.name, amount, detail: detail ?? raw, must: !!place.must, meals: [...a.perMeal.keys()] };
    groups.set(place.group, [...(groups.get(place.group) ?? []), item]);
  }
  const byName = (x: ShopItem, y: ShopItem) => x.name.localeCompare(y.name, 'pt-BR');
  return GROUPS[kind].filter((g) => groups.has(g.name)).map((g) => ({ ...g, items: groups.get(g.name)!.sort(byName) }));
}
const max = (a?: number, b?: number) => (a == null ? b : b == null ? a : Math.max(a, b));
