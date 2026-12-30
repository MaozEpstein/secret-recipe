import shas from 'virtual:recipe-shas';
import { bookProblems } from '../domain/book';
import { recipeSchema, type Recipe } from '../domain/recipe';

/** Real recipes are in recipes/, sample recipes only in recipes/samples/: deleting that folder removes them all. */
const files = import.meta.glob<unknown>('./recipes/**/*.json', { eager: true, import: 'default' });

/** Where each recipe is kept in the repository. */
export const paths: Record<string, string> = {};

/**
 * The recipes of this build. Every one is checked as it loads, so that a broken file never reaches the screen
 * half-working. Screens read them through library.ts, which adds the changes made on this device.
 */
export const recipes: Recipe[] = Object.entries(files).map(([path, data]) => {
  const result = recipeSchema.safeParse(data);
  if (!result.success) throw new Error(`${path}: ${result.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  if (path.includes('/samples/') !== Boolean(result.data.isSample)) throw new Error(`${path}: sample recipes, and only they, belong in recipes/samples/`);
  paths[result.data.id] = path.replace('./', 'src/data/');
  return result.data;
});

const problems = bookProblems(recipes);
if (problems.length) throw new Error(problems.join('; '));

export { shas };
