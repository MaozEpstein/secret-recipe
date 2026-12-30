import { NO_FILTER, type Filter } from '../domain/search';

/**
 * What the home screen looked like when it was left, so that coming back from a recipe
 * lands on the same category, search and scroll position. Lives until the page is reloaded.
 */
export const homeMemory = {
  hash: '#/',
  filter: NO_FILTER as Filter,
  scroll: 0,
  /** Set by the search button of the recipe screen. */
  focusSearch: false,
  /** The part of the history that was the last list seen, so a recipe leads back to it. */
  fromHistory: null as string | null,
};

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };

const versionKey = (dish: string) => `secret-recipe:last-version:${dish}`;
export const lastVersion = (dish: string) => read(versionKey(dish));
export const rememberVersion = (dish: string, recipeId: string) => write(versionKey(dish), recipeId);

const CATEGORY_KEY = 'secret-recipe:last-category';
export const lastCategory = () => read(CATEGORY_KEY);
export const rememberCategory = (id: string) => write(CATEGORY_KEY, id);
