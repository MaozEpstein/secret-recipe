import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

for (const [width, height] of SIZES)
  test(`home ${width}×${height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    const check = async (state: string) => {
      await settle(page);
      found.push(...(await problems(page)).map(p => `${state}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/home-${width}x${height}-${state}.png` });
    };
    const field = page.getByRole('textbox', { name: 'חיפוש מתכון' });
    await page.goto('/');
    await check('closed');
    await page.getByRole('button', { name: /^בשר ועוף/ }).click();
    await expect(page.locator('.dish').first()).toBeVisible();
    await check('open');
    await page.goto('/#/category/spreads');
    await check('spreads');
    await field.fill('עגבניה');
    await expect(page.locator('.results .dish').first()).toBeVisible();
    await check('search');
    await field.fill('סושי');
    await expect(page.locator('.results-none')).toBeVisible();
    await check('none');
    // The history, full, with short names and long ones.
    const ids = readdirSync('src/data/recipes').filter(f => f.startsWith('savta-')).slice(0, 25).map(f => f.replace('.json', ''));
    await page.evaluate(all => localStorage.setItem('secret-recipe:opened', JSON.stringify(all.map((id, i) => ({ id, at: Date.now() - i * 9e6 })))), ids);
    await page.goto('/#/history');
    await page.reload();
    await expect(page.locator('.dish')).toHaveCount(20);
    await check('history');
    await page.evaluate(() => {
      const list = (at: number, recipes: Array<[string, number]>, own: string[]) => ({ at, recipes: recipes.map(([id, scale]) => ({ id, scale })), own: own.map((text, i) => ({ id: `${at}${i}`, text })), need: ['eggs', 'sugar', 'onion', 'garlic', 'chickpeas'] });
      localStorage.setItem('secret-recipe:shopping-past', JSON.stringify([list(Date.now(), [['savta-challah', 1], ['savta-orange-cake', 1.5], ['savta-kneidlach', 2], ['savta-falafel', 1]], ['נייר סופג']), list(Date.now() - 9e8, [], ['שקיות אשפה גדולות עם שרוך לפח של המטבח', 'חלב'])]));
    });
    await page.goto('/#/history/shopping');
    await page.reload();
    await expect(page.locator('.past-list')).toHaveCount(2);
    for (const more of await page.locator('.past-list summary').all()) await more.click();
    await check('history-lists');
    // Whoever may edit has one more button beside the name.
    await page.evaluate(() => { localStorage.setItem('secret-recipe:key', 'none'); localStorage.setItem('secret-recipe:sync', '{"left":true}'); });
    await page.goto('/#/');
    await page.reload();
    await expect(page.locator('.home-new')).toBeVisible();
    await check('editor');
    const apart = await page.evaluate(() => { const name = document.createRange(); name.selectNodeContents(document.querySelector('.home h1 > span')!); return name.getBoundingClientRect().left - document.querySelector('.home-tools')!.getBoundingClientRect().right; });
    expect(apart).toBeGreaterThanOrEqual(0);
    expect({ errors, found }).toEqual({ errors: [], found: [] });
  });
