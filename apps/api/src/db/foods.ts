import { MEAL_OPTIONS, RECIPES, type Ingredient } from './recipes.js';

/** StayOn food list for diets: values per household portion (approximate, based on the TACO table). */
export type FoodSeed = { name: string; measure: string; grams: string; kcal: number; proteinG: number; carbsG: number; fatG: number };
const F = (name: string, measure: string, grams: string, kcal: number, proteinG: number, carbsG: number, fatG: number): FoodSeed => ({ name, measure, grams, kcal, proteinG, carbsG, fatG });

const BASE: FoodSeed[] = [
  F('Arroz branco cozido', '4 colheres de sopa', '100 g', 128, 2.5, 28.1, 0.2),
  F('Arroz integral cozido', '4 colheres de sopa', '100 g', 124, 2.6, 25.8, 1),
  F('Feijão carioca cozido', '1 concha', '86 g', 66, 4.1, 11.7, 0.4),
  F('Feijão preto cozido', '1 concha', '86 g', 66, 3.9, 12.1, 0.5),
  F('Lentilha cozida', '1 concha', '86 g', 80, 5.4, 14.3, 0.4),
  F('Grão-de-bico cozido', '4 colheres de sopa', '80 g', 132, 7.1, 22, 2.1),
  F('Batata-doce cozida', '1 unidade média', '150 g', 116, 0.9, 27.6, 0.2),
  F('Batata inglesa cozida', '1 unidade média', '140 g', 73, 1.7, 16.7, 0),
  F('Mandioca cozida', '1 pedaço médio', '100 g', 125, 0.6, 30.1, 0.3),
  F('Macarrão integral cozido', '1 escumadeira', '110 g', 137, 5.5, 27, 1),
  F('Cuscuz de milho', '1 fatia média', '100 g', 113, 2.2, 25.3, 0.7),
  F('Pão francês', '1 unidade', '50 g', 150, 4, 29.3, 1.6),
  F('Pão integral', '2 fatias', '50 g', 127, 4.7, 25, 1.8),
  F('Goma de tapioca', '2 colheres de sopa', '20 g', 68, 0, 17, 0),
  F('Aveia em flocos', '2 colheres de sopa', '30 g', 118, 4.3, 20, 2.6),
  F('Granola sem açúcar', '3 colheres de sopa', '30 g', 128, 3, 20, 3.8),
  F('Peito de frango grelhado', '1 filé médio', '100 g', 159, 32, 0, 2.5),
  F('Patinho moído refogado', '4 colheres de sopa', '100 g', 219, 35.9, 0, 7.3),
  F('Alcatra grelhada', '1 bife médio', '100 g', 241, 31.9, 0, 11.6),
  F('Filé de tilápia grelhado', '1 filé', '100 g', 128, 26, 0, 2.7),
  F('Salmão grelhado', '1 posta', '100 g', 229, 23.9, 0, 14),
  F('Atum em água', '1/2 lata', '60 g', 70, 15.6, 0, 0.6),
  F('Ovo cozido', '1 unidade', '50 g', 73, 6.3, 0.3, 4.8),
  F('Clara de ovo', '3 unidades', '100 g', 52, 11, 0.7, 0.2),
  F('Peito de peru', '3 fatias', '30 g', 33, 6, 0.6, 0.6),
  F('Queijo minas frescal', '1 fatia', '30 g', 79, 5.2, 0.9, 6),
  F('Queijo cottage', '2 colheres de sopa', '50 g', 49, 5.6, 1.7, 2.2),
  F('Requeijão light', '1 colher de sopa', '30 g', 55, 3.4, 1.2, 4.2),
  F('Iogurte natural', '1 pote', '170 g', 87, 7, 3.2, 5.1),
  F('Iogurte grego zero', '1 pote', '100 g', 60, 9, 4, 0.5),
  F('Leite desnatado', '1 copo', '200 ml', 70, 6.8, 10, 0.2),
  F('Whey protein', '1 scoop', '30 g', 120, 24, 3, 1.5),
  F('Banana prata', '1 unidade', '70 g', 69, 0.9, 18, 0.1),
  F('Maçã', '1 unidade média', '130 g', 73, 0.4, 19.9, 0.1),
  F('Mamão papaia', '1/2 unidade pequena', '100 g', 40, 0.5, 10, 0.1),
  F('Morango', '10 unidades', '120 g', 36, 1.1, 8.2, 0.4),
  F('Laranja', '1 unidade', '180 g', 67, 1.8, 16.6, 0.2),
  F('Uva', '1 cacho pequeno', '100 g', 53, 0.7, 13.6, 0.2),
  F('Abacate', '2 colheres de sopa', '50 g', 48, 0.6, 3.1, 4.2),
  F('Pasta de amendoim', '1 colher de sopa', '15 g', 88, 3.8, 3, 7.4),
  F('Castanha-do-pará', '2 unidades', '8 g', 52, 1.2, 1.2, 5.1),
  F('Chia', '1 colher de sopa', '10 g', 49, 1.7, 4.2, 3.1),
  F('Mel', '1 colher de sopa', '15 g', 46, 0, 12, 0),
  F('Azeite de oliva', '1 colher de sopa', '8 ml', 72, 0, 0, 8),
  F('Salada de folhas', 'à vontade', '100 g', 15, 1.3, 2.4, 0.2),
  F('Brócolis cozido', '4 ramos', '60 g', 15, 1.3, 2.6, 0.3),
  F('Cenoura ralada', '3 colheres de sopa', '50 g', 17, 0.7, 3.8, 0.1),
  F('Tomate', '1 unidade', '100 g', 15, 1.1, 3.1, 0.2),
  F('Abobrinha refogada', '3 colheres de sopa', '80 g', 20, 1, 3.4, 0.4),
  F('Café sem açúcar', '1 xícara', '150 ml', 3, 0.2, 0.5, 0),
];

/** The base list plus every ingredient used in the library recipes and meal options (first portion wins). */
export const FOOD_LIBRARY: FoodSeed[] = (() => {
  const seen = new Set(BASE.map((f) => f.name.toLowerCase()));
  const extra: Ingredient[] = [...RECIPES.flatMap((r) => r.ingredients), ...Object.values(MEAL_OPTIONS).flat().flatMap((o) => o.extras)];
  const out = [...BASE];
  for (const i of extra) {
    const k = i.name.toLowerCase();
    if (seen.has(k) || i.kcal <= 0 || i.grams === '—') continue;
    seen.add(k);
    out.push(F(i.name, i.measure, i.grams, i.kcal, i.proteinG, i.carbsG, i.fatG));
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
})();
