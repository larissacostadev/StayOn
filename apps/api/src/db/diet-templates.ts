/**
 * StayOn starting diet templates for nutritionists: 1.200, 1.500 and 1.800 kcal, built from the StayOn food
 * list (db/foods.ts, TACO values). They are a starting point to copy and adapt, never sent as they are:
 * the screen says so. Targets are the sum of the foods.
 */
import { FOOD_LIBRARY } from './foods.js';

export type TemplateFood = { foodId: number | null; name: string; measure: string; grams: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number };
export type TemplateMeal = { time: string; name: string; foods: TemplateFood[] };
export type TemplateTargets = { kcal: number; proteinG: number; carbsG: number; fatG: number; waterMl: number; freeMeals: number; note: string };
export type StarterTemplate = { slug: string; name: string; description: string; meals: TemplateMeal[]; waterMl: number };

const food = (name: string, qty = 1): TemplateFood => {
  const f = FOOD_LIBRARY.find((x) => x.name === name);
  if (!f) throw new Error(`Alimento fora da lista do StayOn: ${name}`);
  return { foodId: null, name: f.name, measure: f.measure, grams: f.grams, qty, kcal: f.kcal, proteinG: f.proteinG, carbsG: f.carbsG, fatG: f.fatG };
};
const meal = (time: string, name: string, ...foods: TemplateFood[]): TemplateMeal => ({ time, name, foods });

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    slug: 'stayon-1200', name: 'Dieta fixa 1.200 kcal', waterMl: 2000,
    description: 'Ponto de partida para emagrecimento com 5 refeições e boa proteína. Revise as porções para cada paciente.',
    meals: [
      meal('07:00', 'Café da manhã', food('Pão integral'), food('Ovo cozido'), food('Requeijão light', 0.5), food('Mamão papaia'), food('Café sem açúcar')),
      meal('10:00', 'Lanche da manhã', food('Iogurte grego zero'), food('Morango')),
      meal('12:30', 'Almoço', food('Arroz branco cozido'), food('Feijão carioca cozido'), food('Peito de frango grelhado'), food('Salada de folhas'), food('Brócolis cozido'), food('Azeite de oliva', 0.5)),
      meal('16:00', 'Lanche da tarde', food('Maçã'), food('Queijo cottage'), food('Castanha-do-pará')),
      meal('19:30', 'Jantar', food('Batata-doce cozida', 0.5), food('Filé de tilápia grelhado'), food('Abobrinha refogada'), food('Salada de folhas'), food('Azeite de oliva', 0.5)),
    ],
  },
  {
    slug: 'stayon-1500', name: 'Dieta fixa 1.500 kcal', waterMl: 2500,
    description: 'Manutenção leve ou emagrecimento com treino. 5 refeições, proteína em todas.',
    meals: [
      meal('07:00', 'Café da manhã', food('Pão integral'), food('Ovo cozido', 2), food('Mamão papaia'), food('Café sem açúcar')),
      meal('10:00', 'Lanche da manhã', food('Iogurte natural'), food('Aveia em flocos', 0.5), food('Morango')),
      meal('12:30', 'Almoço', food('Arroz branco cozido'), food('Feijão carioca cozido'), food('Peito de frango grelhado', 1.5), food('Salada de folhas'), food('Cenoura ralada'), food('Azeite de oliva', 0.5)),
      meal('16:00', 'Lanche da tarde', food('Banana prata'), food('Pasta de amendoim')),
      meal('19:30', 'Jantar', food('Batata-doce cozida'), food('Patinho moído refogado'), food('Brócolis cozido'), food('Salada de folhas')),
    ],
  },
  {
    slug: 'stayon-1800', name: 'Dieta fixa 1.800 kcal', waterMl: 3000,
    description: 'Para quem treina forte ou quer ganhar massa. Pré e pós-treino com carboidrato e proteína.',
    meals: [
      meal('07:00', 'Café da manhã', food('Pão integral'), food('Ovo cozido', 2), food('Banana prata'), food('Café sem açúcar')),
      meal('10:00', 'Lanche da manhã', food('Iogurte natural'), food('Aveia em flocos', 0.5), food('Morango')),
      meal('12:30', 'Almoço', food('Arroz branco cozido'), food('Feijão carioca cozido'), food('Peito de frango grelhado', 1.5), food('Salada de folhas'), food('Brócolis cozido'), food('Azeite de oliva', 0.5)),
      meal('16:00', 'Pré-treino', food('Pão francês'), food('Peito de peru'), food('Maçã')),
      meal('19:00', 'Pós-treino', food('Whey protein'), food('Banana prata')),
      meal('20:30', 'Jantar', food('Batata-doce cozida'), food('Filé de tilápia grelhado'), food('Abobrinha refogada'), food('Salada de folhas'), food('Azeite de oliva', 0.5)),
    ],
  },
];

/** Daily targets from the foods of the meals. */
export function targetsOf(meals: TemplateMeal[], waterMl = 2500, freeMeals = 1, note = ''): TemplateTargets {
  const t = meals.flatMap((m) => m.foods).reduce((a, f) => ({ kcal: a.kcal + f.kcal * f.qty, p: a.p + f.proteinG * f.qty, c: a.c + f.carbsG * f.qty, g: a.g + f.fatG * f.qty }), { kcal: 0, p: 0, c: 0, g: 0 });
  return { kcal: Math.round(t.kcal), proteinG: Math.round(t.p), carbsG: Math.round(t.c), fatG: Math.round(t.g), waterMl, freeMeals, note };
}
