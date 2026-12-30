import shas from 'virtual:recipe-shas';
import { settled } from '../domain/book';
import { recipeSchema, type Recipe } from '../domain/recipe';

const files = {
  ...import.meta.glob<unknown>('./recipes/**/*.json', { eager: true, import: 'default' }),
  // Made-up recipes that the tests stand on, so that editing or deleting a real recipe breaks none of them. Never published.
  ...(import.meta.env.MODE === 'test' ? import.meta.glob<unknown>('../test/recipes/*.json', { eager: true, import: 'default' }) : {}),
};

/** Where each recipe is kept in the repository. */
export const paths: Record<string, string> = {};

/**
 * The recipes of this build. Every one is checked as it loads, so that a broken file never reaches the screen
 * half-working. Screens read them through library.ts, which adds the changes made on this device.
 */
export const recipes: Recipe[] = settled(Object.entries(files).map(([path, data]) => {
  const result = recipeSchema.safeParse(data);
  if (!result.success) throw new Error(`${path}: ${result.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  if (path.startsWith('../test/') !== Boolean(result.data.isSample)) throw new Error(`${path}: sample recipes, and only they, belong in src/test/recipes/`);
  paths[result.data.id] = path.replace('../', 'src/').replace('./', 'src/data/');
  return result.data;
}));

export { shas };
