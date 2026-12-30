import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

// The longest title, the widest amounts, a dish with several versions, a version with a long name, the longest list of ingredients, and the longest time.
// RECIPES=couscous,salmon checks others instead.
const RECIPES = process.env.RECIPES?.split(',') ?? ['lemon-cake', 'challah', 'sweet-chicken-mom', 'savta-purple-cabbage', 'savta-white-black-white', 'savta-biscuit-cheesecake'];
const VIEWS = { items: 'מצרכים', short: 'קצר', detailed: 'מפורט' };
const SCALES = [1, 1.25, 3.75];

for (const [width, height] of SIZES)
  for (const id of RECIPES)
    test(`${width}×${height} ${id}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      const found: string[] = [];
      await page.goto('/');
      for (const [view, label] of Object.entries(VIEWS))
        for (const scale of SCALES) {
          // Moving through the list screen re-reads the saved state without loading the page again.
          await page.evaluate(() => { location.hash = '#/'; });
          await expect(page.locator('.home')).toBeVisible();
          await page.evaluate(([recipe, value]) => { localStorage.setItem(`secret-recipe:${recipe}`, value!); location.hash = `#/${recipe}`; }, [id, JSON.stringify({ scale, view, ticked: [] })]);
          await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true');
          if (view === 'short') { const fold = page.locator('.fold'); if (await fold.count()) await fold.click(); }
          await settle(page);
          found.push(...(await problems(page)).map(p => `${view} ×${scale}: ${p}`));
          if (scale === 1.25 && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}-${width}x${height}-${view}.png` });
        }
      expect({ errors, found }).toEqual({ errors: [], found: [] });
    });
