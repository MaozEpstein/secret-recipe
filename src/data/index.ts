import { bookProblems } from '../domain/book';
import { recipeSchema, type Recipe } from '../domain/recipe';

/** Real recipes are in recipes/, sample recipes only in recipes/samples/: deleting that folder removes them all. */
const files = import.meta.glob<unknown>('./recipes/**/*.json', { eager: true, import: 'default' });

/** Every recipe is checked as it loads, so that a broken file never reaches the screen half-working. */
export const recipes: Recipe[] = Object.entries(files).map(([path, data]) => {
  const result = recipeSchema.safeParse(data);
  if (!result.success) throw new Error(`${path}: ${result.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  if (path.includes('/samples/') !== Boolean(result.data.isSample)) throw new Error(`${path}: sample recipes, and only they, belong in recipes/samples/`);
  return result.data;
});

const problems = bookProblems(recipes);
if (problems.length) throw new Error(problems.join('; '));

export const findRecipe = (id: string) => recipes.find(r => r.id === id);
