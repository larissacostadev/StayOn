/**
 * A real eating plan, copied from a nutritionist's app (screenshots of one Friday). Quantities, swaps and
 * notes are the nutritionist's; calories and macros are estimates per portion from the Brazilian food
 * composition table (TACO, Unicamp), rounded, for the first choice of each line ("ou …" lists the swaps).
 * Used by `npm run dieta:minha`.
 */
import type { Ingredient } from './recipes.js';

const I = (name: string, measure: string, grams: string, kcal: number, proteinG: number, carbsG: number, fatG: number, alt?: string): Ingredient =>
  ({ name, measure, grams, kcal, proteinG, carbsG, fatG, ...(alt ? { alt } : {}) });

export type PlanOption = { title: string; photo: string; extras: Ingredient[]; note?: string };
export type PlanMeal = { time: string; name: string; photo?: string; note?: string; options: PlanOption[] };

const P = (f: string) => `/static/food/${f}.jpg`;

// Ingredients used in several meals
const FRUTA_PRE = 'ou mamão 150 g · maçã 1 un · morango 150 g · kiwi 1 un · abacaxi 150 g · pera 1 un';
const aveia10 = I('Aveia em flocos finos', '1 colher de sopa', '10 g', 39, 1.4, 6.7, 0.9, 'ou granola zero açúcar 10 g');
const banana = (alt: string) => I('Banana', '1 unidade média', '70 g', 69, 0.9, 18, 0.1, alt);
const whey15 = I('Whey protein', '1/2 dose', '15 g', 60, 12, 1.5, 0.8);
const ovos = (n: 1 | 2) => n === 2 ? I('Ovo de galinha', '2 unidades', '100 g', 143, 12.6, 0.7, 9.5) : I('Ovo de galinha', '1 unidade', '50 g', 72, 6.3, 0.4, 4.8);
const queijo30 = I('Queijo mussarela', '1 fatia grossa', '30 g', 87, 6.8, 0.9, 6.4, 'ou minas · cottage · ricota (30 g)');
const cafe = (alt?: string) => I('Café sem açúcar', '1 xícara', '150 ml', 3, 0.2, 0.5, 0, alt);
const salada = I('Salada livre', 'à vontade', '—', 25, 1.5, 5, 0.2, 'pelo menos 1 porção dos vegetais A e 1 dos vegetais B');
const proteinaPrato = I('Filé de frango grelhado', '1 filé', '100 g', 159, 32, 0, 2.5, 'ou patinho cozido 100 g · alcatra assada 100 g · filé de peixe grelhado ou assado 120 g');

const VEGETAIS = [
  'LISTA DE VEGETAIS LIVRES PARA COMPLEMENTAR A REFEIÇÃO',
  'Vegetais A: acelga, abobrinha, agrião, aspargos, aipo, berinjela, brócolis, couve-flor, couve, espinafre, repolho, rúcula, palmito, pepino, tomate, alface, cebola.',
  'Vegetais B: beterraba, cenoura, chuchu, quiabo.',
  'Escolher pelo menos 1 porção de cada grupo.',
  'Para temperar a proteína: açafrão, sal (moderado), ervas finas (orégano, salsa com cebola), alho socado, limão, pitada de pimenta.',
  'Para temperar as saladas: azeite, limão ou vinagre.',
  'Os micronutrientes vindos dos legumes e verduras são tão importantes quanto os macronutrientes. Não deixe de colorir seu prato.',
].join('\n');

export const DIET_NOTE = 'Plano alimentar com substituições em cada refeição. As calorias são estimativas pela tabela TACO.';

export const DIET_PLAN: PlanMeal[] = [
  {
    time: '06:50', name: 'Desjejum / pré-treino',
    options: [
      { title: 'Vitamina de frutas com whey e aveia', photo: P('vitamina'), note: 'Opção de preparo: vitamina de frutas com whey e aveia.',
        extras: [aveia10, banana(FRUTA_PRE), I('Leite em pó desnatado', '2 colheres de sopa', '20 g', 72, 6.9, 10.6, 0.2), whey15] },
      { title: 'Iogurte com whey, fruta e aveia', photo: P('iogurte-granola'),
        extras: [I('Iogurte natural 2 ingredientes', '1 pote', '170 g', 87, 7, 3.2, 5.1), whey15, banana(FRUTA_PRE), aveia10] },
    ],
  },
  {
    time: '08:30', name: 'Café da manhã',
    note: [
      'Ao preparar os ovos, invista nos temperos: cúrcuma (açafrão), antioxidante e anti-inflamatório, e orégano. Pode fazer cozidos, mexidos ou omelete.',
      'Se optar pelo café, adoce com adoçante.',
      'Opções de suco verde (200 ml):',
      '• Couve: 1 limão + 1 folha de couve + lascas de gengibre + 200 ml de água.',
      '• Maracujá: 1 maracujá + 1 folha grande de couve + 1 pedaço pequeno de pepino + 1 fatia fina de gengibre + 200 ml de água. Faça primeiro um suco com a água e o maracujá, depois bata com o resto e tente beber sem coar.',
      '• Melancia e morango: 2 ramos de hortelã + 1 fatia de melancia + 4 morangos + 1 pedaço pequeno de gengibre + 1 pitada de canela. Bata no liquidificador.',
    ].join('\n'),
    options: [
      { title: 'Aveioca com fruta', photo: P('omelete'),
        note: 'Opções de preparo:\n1) Aveioca + fruta. Misture os ovos e a aveia, acrescente os temperos (pode colocar tomate na massa). Leve à frigideira e recheie com o queijo. Em outro prato, pique a banana e adicione canela.\n2) Ovos mexidos ou omelete + fruta com aveia e canela.',
        extras: [ovos(2), banana('ou mamão 150 g · maçã 1 un · kiwi 1 un · morango 150 g · abacaxi 150 g · uva 12 un'), aveia10, queijo30, cafe('ou suco verde 200 ml')] },
      { title: 'Ovos com pão integral e fruta', photo: P('ovos-pao'),
        extras: [ovos(2), I('Pão integral', '1 fatia', '25 g', 63, 2.4, 12.5, 0.9), I('Mamão', '1 fatia', '100 g', 40, 0.5, 10, 0.1, 'ou morango 100 g · uva 5 un · melão 100 g'), queijo30, cafe('ou suco verde 200 ml')] },
      { title: 'Crepioca com fruta', photo: P('crepioca-fruta'), note: 'Opção de preparo: crepioca + fruta.',
        extras: [ovos(2), I('Tapioca (goma)', '2 colheres de sopa', '30 g', 102, 0, 25.5, 0), I('Morango', '10 unidades', '100 g', 30, 0.9, 6.8, 0.3, 'ou melão 100 g · melancia 100 g · kiwi 1 un'), queijo30, cafe()] },
      { title: 'Pão francês com pastinha de ovos', photo: P('pao-pastinha-ovos'),
        note: 'Opções de preparo:\n1) Pão com pastinha de ovos cozidos, orégano e tomates. Cozinhe os ovos, descasque e amasse. Adicione o requeijão e os temperinhos e mexa bem. Coloque no pão e leve à airfryer por 5 min a 180 °C.\n2) Pão torradinho com requeijão + ovos mexidos + fruta com chia.',
        extras: [I('Pão francês', '1 unidade', '50 g', 150, 4, 29, 1.6), ovos(1), I('Queijo mussarela', '1 fatia grossa', '30 g', 87, 6.8, 0.9, 6.4), I('Requeijão light', '1 colher de sopa', '20 g', 36, 2.2, 0.6, 2.8), I('Chia', '1 colher de chá', '5 g', 25, 0.8, 2.1, 1.6),
          I('Abacaxi', '1 fatia fina', '60 g', 29, 0.5, 7.4, 0.1, 'ou mamão · melancia · morango · melão (60 g) · kiwi 1 un')] },
    ],
  },
  {
    time: '12:00', name: 'Almoço', note: VEGETAIS,
    options: [
      { title: 'Arroz, feijão, frango e salada', photo: P('arroz-feijao-frango'),
        extras: [I('Arroz branco cozido', '3 colheres de sopa', '70 g', 90, 1.8, 19.8, 0.2, 'ou arroz integral 70 g · inhame 70 g · mandioca 70 g · batata-doce 110 g · batata inglesa 140 g'),
          I('Feijão cozido', '1 colher de sopa', '20 g', 15, 1, 2.7, 0.1), proteinaPrato, salada, I('Chocolate 60–70% cacau', '2 quadradinhos', '20 g', 115, 1.6, 8.6, 8.4)] },
      { title: 'Prato com mais feijão', photo: P('frango-salada'),
        extras: [I('Arroz branco cozido', '3 colheres de sopa', '70 g', 90, 1.8, 19.8, 0.2, 'ou arroz integral · batata-doce 80 g · inhame 60 g · mandioca 60 g · batata inglesa 140 g'),
          I('Feijão (preto, mulatinho, roxo, rosinha…)', '1 concha pequena', '60 g', 46, 2.9, 8.2, 0.3), proteinaPrato, salada] },
    ],
  },
  {
    time: '16:00', name: 'Lanche', note: 'Sucos menos calóricos: limão, maracujá, abacaxi, acerola, morango, melão.',
    options: [
      { title: 'Sanduíche natural', photo: P('sanduiche-natural'), note: 'Opção de preparo: sanduíche natural.',
        extras: [I('Pão integral', '2 fatias', '50 g', 127, 4.7, 25, 1.8), I('Frango desfiado', '2 colheres de sopa', '50 g', 82, 15.8, 0, 1.6, 'ou atum 50 g'), I('Requeijão light', '1 colher de sopa', '20 g', 36, 2.2, 0.6, 2.8, 'ou creme de ricota light · creme cottage (20 g)'),
          I('Alface e tomate', '1 folha + 1 rodela', '20 g', 4, 0.3, 0.8, 0), cafe('ou suco 200 ml')] },
      { title: 'Panqueca de banana com doce de leite', photo: P('panqueca-banana'),
        note: 'Modo de preparo: amasse a banana, misture com o ovo, a aveia e a canela. Leve à frigideira, assando os dois lados. Recheie com geleia zero ou doce de leite.\nSe quiser na forma de bolinho, adicione fermento na massa e leve ao micro-ondas por 2–3 min ou à airfryer por 5 min.',
        extras: [ovos(2), banana(''), aveia10, I('Doce de leite', '1 colher de sopa', '15 g', 46, 0.9, 8.3, 0.9, 'ou geleia zero 15 g')] },
      { title: 'Crepioca com recheio de frango', photo: P('crepioca-recheada'),
        note: 'Modo de preparo: misture o ovo, sal e temperinhos com a tapioca e leve à frigideira, assando dos 2 lados. Recheie com a pastinha de frango.',
        extras: [ovos(1), I('Frango desfiado', '2 colheres de sopa', '50 g', 82, 15.8, 0, 1.6), I('Tapioca (goma)', '2 colheres de sopa rasas', '25 g', 85, 0, 21, 0), I('Creme de ricota light', '1 colher de sopa', '20 g', 28, 2, 1, 1.8, 'ou cottage · requeijão light (20 g)')] },
      { title: 'Pão integral com ovos e requeijão', photo: P('omelete-pao'),
        note: 'Opções de preparo:\n1) Pão com requeijão e ovos mexidos ou omelete com tomates.\n2) Pão torradinho com pastinha de ovos cozidos com requeijão, orégano e tomates. Cozinhe os ovos, descasque e amasse. Adicione o requeijão e os temperinhos e mexa bem.',
        extras: [I('Pão integral', '2 fatias', '50 g', 127, 4.7, 25, 1.8), ovos(1), I('Clara de ovo', '2 claras', '66 g', 33, 7.2, 0.5, 0.1), I('Requeijão light', '1 colher de sopa rasa', '15 g', 27, 1.7, 0.5, 2.1)] },
    ],
  },
  {
    time: '20:00', name: 'Jantar', note: VEGETAIS,
    options: [
      { title: 'Arroz, proteína e salada', photo: P('peixe-legumes'),
        extras: [I('Arroz branco cozido', '3 colheres de sopa', '70 g', 90, 1.8, 19.8, 0.2, 'ou arroz integral 70 g · inhame 70 g · mandioca 70 g · batata-doce 110 g · batata inglesa 140 g'), proteinaPrato, salada] },
      { title: 'Hambúrguer caseiro', photo: P('hamburguer-caseiro'), note: 'Opção para o final de semana, se quiser comer algo diferente sem sair do plano.',
        extras: [I('Pão de hambúrguer', '1 unidade', '50 g', 135, 4.5, 25, 2, 'ou pão integral 2 fatias'), I('Hambúrguer de patinho moído', '1 unidade', '100 g', 219, 35.9, 0, 7.3), I('Queijo mussarela', '1 fatia', '20 g', 58, 4.5, 0.6, 4.2), I('Alface e tomate', 'a gosto', '—', 5, 0.3, 1, 0)] },
      { title: 'Pastelzinho de Rap10 na airfryer', photo: P('wrap-frango'),
        note: 'Modo de preparo:\n1. Deixe o rap de molho por 2 min na água filtrada.\n2. Retire o rap da água, coloque num prato e passe o requeijão ou creme de ricota por todo o disco.\n3. Coloque a proteína em um lado do disco, como se estivesse fazendo um pastel.\n4. Feche o rap e aperte as bordas com um garfo.\n5. Passe 1 gema de ovo por toda a parte de fora do pastelzinho.\n6. Leve à airfryer por 15 min.\nPode fazer antes e levar para o trabalho. Se preferir, faça na frigideira.',
        extras: [I('Rap10 integral', '1 unidade', '40 g', 115, 3.4, 19, 2.8), I('Frango desfiado', '4 colheres de sopa', '100 g', 163, 31.5, 0, 3.2, 'ou patinho moído 100 g'), I('Requeijão light', '1 colher de sobremesa', '23 g', 41, 2.6, 0.7, 3.2), I('Tomate e alface (opcional)', 'a gosto', '—', 5, 0.3, 1, 0)] },
      { title: 'Pizza de pão sírio', photo: P('pizza-pao-sirio'), note: 'Monte a pizza numa forma e leve para assar até derreter o queijo.',
        extras: [I('Pão sírio integral', '1 unidade', '50 g', 135, 5, 27, 1), I('Atum', '1 lata pequena', '100 g', 110, 25, 0, 1, 'ou frango 100 g'), I('Molho de tomate', '1 colher de sopa', '20 g', 8, 0.3, 1.5, 0.1), I('Orégano seco', '1/2 colher de chá', '—', 0, 0, 0, 0), I('Queijo mussarela', '1 fatia', '20 g', 58, 4.5, 0.6, 4.2)] },
    ],
  },
];
