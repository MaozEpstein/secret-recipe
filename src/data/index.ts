import { recipeSchema, type Recipe } from '../domain/recipe';

const files = import.meta.glob<unknown>('./recipes/*.json', { eager: true, import: 'default' });

/** Every recipe is checked as it loads, so that a broken file never reaches the screen half-working. */
export const recipes: Recipe[] = Object.entries(files).map(([path, data]) => {
  const result = recipeSchema.safeParse(data);
  if (!result.success) throw new Error(`${path}: ${result.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  return result.data;
});

export const findRecipe = (id: string) => recipes.find(r => r.id === id);
