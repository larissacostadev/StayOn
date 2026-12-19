/**
 * Demo recipes and meal options. Nutrition values are approximate, calculated per portion from the
 * Brazilian food composition table (TACO, Unicamp) and rounded. They are examples for the MVP and must be
 * reviewed by a nutritionist before real use.
 */
/** `alt`: what the nutritionist allows in its place ("ou mamão 150 g · maçã 1 un"). */
export type Ingredient = { name: string; measure: string; grams: string; kcal: number; proteinG: number; carbsG: number; fatG: number; alt?: string };
export type RecipeSeed = { key: string; name: string; category: string; minutes: number; difficulty: string; portion: string; ingredients: Ingredient[]; steps: string[]; tip?: string; photo?: string };

const I = (name: string, measure: string, grams: string, kcal: number, proteinG: number, carbsG: number, fatG: number): Ingredient => ({ name, measure, grams, kcal, proteinG, carbsG, fatG });

export const RECIPES: RecipeSeed[] = [
  {
    key: 'crepioca', photo: '/static/food/crepioca-recheada.jpg', name: 'Crepioca de queijo', category: 'Café da manhã', minutes: 10, difficulty: 'Fácil', portion: '1 unidade (≈ 150 g)',
    ingredients: [I('Ovo', '2 unidades', '100 g', 143, 12.6, 0.7, 9.5), I('Goma de tapioca', '2 colheres de sopa', '20 g', 68, 0, 17, 0), I('Queijo minas frescal', '1 fatia', '30 g', 79, 5.2, 0.9, 6), I('Sal e orégano', 'a gosto', '—', 0, 0, 0, 0)],
    steps: ['Bata os ovos com a goma de tapioca e uma pitada de sal até ficar liso.', 'Despeje numa frigideira antiaderente em fogo médio e espalhe como uma panqueca.', 'Quando soltar do fundo, vire, coloque o queijo e o orégano em metade e dobre.', 'Deixe mais 1 minuto para o queijo derreter e sirva.'],
    tip: 'Dá para trocar o queijo por 2 colheres de frango desfiado.',
  },
  {
    key: 'panqueca', photo: '/static/food/panqueca-banana.jpg', name: 'Panqueca de banana', category: 'Café da manhã', minutes: 10, difficulty: 'Fácil', portion: '2 panquecas pequenas',
    ingredients: [I('Banana prata madura', '1 unidade', '70 g', 69, 0.9, 18, 0.1), I('Ovo', '1 unidade', '50 g', 72, 6.3, 0.4, 4.8), I('Aveia em flocos', '2 colheres de sopa', '20 g', 79, 2.8, 13.4, 1.7), I('Canela', 'a gosto', '—', 0, 0, 0, 0)],
    steps: ['Amasse a banana com um garfo.', 'Misture o ovo, a aveia e a canela até virar uma massa.', 'Em frigideira antiaderente untada, faça 2 panquecas em fogo baixo.', 'Vire quando a borda firmar e doure o outro lado.'],
  },
  {
    key: 'acai', photo: '/static/food/acai.jpg', name: 'Açaí proteico', category: 'Pós-treino', minutes: 5, difficulty: 'Fácil', portion: '1 tigela (≈ 300 g)',
    ingredients: [I('Polpa de açaí sem açúcar', '1 pacote', '100 g', 58, 0.8, 6.2, 3.9), I('Whey protein', '1 dose', '30 g', 120, 24, 3, 1.5), I('Banana congelada', '1 unidade', '70 g', 69, 0.9, 18, 0.1), I('Granola sem açúcar', '2 colheres de sopa', '20 g', 85, 2, 13, 2.5)],
    steps: ['Bata a polpa de açaí, o whey e metade da banana no liquidificador até ficar cremoso.', 'Passe para uma tigela.', 'Cubra com o resto da banana em rodelas e a granola.'],
  },
  {
    key: 'cafe-proteico', photo: '/static/food/cafe-proteico.jpg', name: 'Café proteico', category: 'Bebidas', minutes: 3, difficulty: 'Fácil', portion: '1 copo (≈ 280 ml)',
    ingredients: [I('Café coado sem açúcar', '1 xícara', '150 ml', 3, 0.2, 0.5, 0), I('Whey protein sabor baunilha', '1 dose', '30 g', 120, 24, 3, 1.5), I('Leite desnatado', '1/2 copo', '100 ml', 35, 3.4, 5, 0.1), I('Gelo', 'a gosto', '—', 0, 0, 0, 0)],
    steps: ['Deixe o café esfriar um pouco.', 'Bata o café, o whey e o leite no liquidificador ou na coqueteleira.', 'Sirva com gelo.'],
  },
  {
    key: 'pao-de-mel', photo: '/static/food/pao-de-mel.jpg', name: 'Pão de mel fit', category: 'Doces fit', minutes: 35, difficulty: 'Médio', portion: '1 unidade (rende 8)',
    ingredients: [I('Farinha de aveia', '1 1/2 colher de sopa', '15 g', 59, 2.1, 10, 1.3), I('Mel', '1/2 colher de sopa', '8 g', 25, 0, 6.7, 0), I('Cacau em pó 100%', '1 colher de chá', '3 g', 12, 0.6, 1.5, 0.5), I('Ovo', '1/8 de unidade', '6 g', 9, 0.8, 0, 0.6), I('Chocolate 70% para cobrir', '1 quadradinho', '7 g', 40, 0.5, 2.5, 3)],
    steps: ['Misture a aveia, o cacau, o mel e o ovo (a receita inteira usa 1 ovo e rende 8).', 'Distribua em forminhas e asse a 180 °C por cerca de 20 minutos.', 'Espere esfriar e cubra com o chocolate derretido.'],
  },
  {
    key: 'overnight', photo: '/static/food/overnight-oats.jpg', name: 'Overnight oats', category: 'Café da manhã', minutes: 5, difficulty: 'Fácil', portion: '1 pote (≈ 300 g)',
    ingredients: [I('Aveia em flocos', '4 colheres de sopa', '40 g', 158, 5.6, 27, 3.4), I('Iogurte natural', '1/2 pote', '100 g', 51, 4.1, 1.9, 3), I('Leite desnatado', '1/2 copo', '100 ml', 35, 3.4, 5, 0.1), I('Chia', '1 colher de sopa', '10 g', 49, 1.7, 4.2, 3.1), I('Morango', '5 unidades', '50 g', 15, 0.5, 3.4, 0.2)],
    steps: ['Misture a aveia, o iogurte, o leite e a chia num pote.', 'Tampe e deixe na geladeira de um dia para o outro.', 'De manhã, cubra com os morangos.'],
  },
];

/** Options the nutritionist chose for each meal of the demo client (by meal name). */
export type OptionSeed = { title: string; recipe?: string; extras: Ingredient[]; isDefault?: boolean; photo?: string; note?: string };
export const MEAL_OPTIONS: Record<string, OptionSeed[]> = {
  'Café da manhã': [
    { title: 'Pão com ovos mexidos', photo: '/static/food/ovos-pao.jpg', isDefault: true, extras: [I('Pão integral', '2 fatias', '50 g', 127, 4.7, 25, 1.8), I('Ovos mexidos', '2 unidades', '100 g', 143, 12.6, 0.7, 9.5), I('Mamão papaia', '1/2 unidade pequena', '100 g', 40, 0.5, 10, 0.1), I('Café sem açúcar', '1 xícara', '150 ml', 3, 0.2, 0.5, 0)] },
    { title: 'Crepioca de queijo', recipe: 'crepioca', extras: [I('Mamão papaia', '1/2 unidade pequena', '100 g', 40, 0.5, 10, 0.1), I('Café sem açúcar', '1 xícara', '150 ml', 3, 0.2, 0.5, 0)] },
    { title: 'Panqueca de banana', recipe: 'panqueca', extras: [I('Café com leite desnatado', '1 xícara', '150 ml', 38, 3.4, 5, 0.1)] },
    { title: 'Iogurte com granola', photo: '/static/food/iogurte-granola.jpg', extras: [I('Iogurte natural', '1 pote', '170 g', 87, 7, 3.2, 5.1), I('Granola sem açúcar', '3 colheres de sopa', '30 g', 128, 3, 20, 3.8), I('Banana prata', '1 unidade', '70 g', 69, 0.9, 18, 0.1)] },
  ],
  'Lanche': [
    { title: 'Iogurte natural com granola', photo: '/static/food/iogurte-granola.jpg', isDefault: true, extras: [I('Iogurte natural', '1 pote', '170 g', 87, 7, 3.2, 5.1), I('Granola sem açúcar', '3 colheres de sopa', '30 g', 128, 3, 20, 3.8)] },
    { title: 'Café proteico', recipe: 'cafe-proteico', extras: [] },
    { title: 'Pão de mel fit com fruta', recipe: 'pao-de-mel', extras: [I('Maçã', '1 unidade pequena', '100 g', 56, 0.3, 15, 0)] },
  ],
  'Pré-treino': [
    { title: 'Banana com pasta de amendoim', photo: '/static/food/banana-pasta-amendoim.jpg', isDefault: true, extras: [I('Banana prata', '2 unidades', '140 g', 137, 1.8, 36, 0.2), I('Pasta de amendoim integral', '1 colher de sopa', '15 g', 88, 3.8, 2.8, 7.4)] },
    { title: 'Açaí proteico', recipe: 'acai', extras: [] },
  ],
};
