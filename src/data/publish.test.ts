import { describe, expect, it } from 'vitest';
import { buildBook } from '../domain/book';
import { paths, recipes, shas } from './index';

/**
 * The only tests that run before every publication (vercel.json). Recipes are saved from the app straight to GitHub, so
 * a test that is stricter than the app would stop everything from being published, and nobody would be told.
 * Whatever is only good to have belongs in the other tests, which run on the computer of whoever changes the code.
 */
describe('the book can be published', () => {
  it('has recipes, and every file is readable', () => expect(recipes.length).toBeGreaterThan(0));
  it('shows every recipe', () => expect(buildBook(recipes).reduce((n, c) => n + c.count, 0)).toBe(recipes.length));
  it('knows the version of every file', () => { for (const r of recipes) expect(shas[paths[r.id]!], r.id).toMatch(/^[0-9a-f]{40}$/); });
});
