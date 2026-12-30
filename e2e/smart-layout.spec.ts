import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

const HAVE = ['chickenbreast', 'carrot', 'onion', 'rice', 'eggs', 'flour', 'tomato', 'soy', 'oil', 'salt'];
const MIX = '#/improvise/mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soy--grain-rice';

for (const [width, height] of SIZES)
  test(`the smart screens fit ${width}×${height}`, async ({ page }) => {
    const errors = watchErrors(page), found: string[] = [];
    await page.setViewportSize({ width, height });
    const look = async (name: string) => {
      await settle(page);
      await page.waitForTimeout(300);
      found.push(...(await problems(page)).map(p => `${name}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}x${height}.png` });
    };
    await page.goto('/#/');
    await look('home');
    await page.locator('.chip-more').click();
    await look('filter');
    await page.locator('.filter-row button:enabled').first().click();
    await page.locator('.filter-foot .main-btn').click();
    await page.locator('.search-field input').fill('עוף בלי ביצים');
    await look('results');
    await page.reload(); // without the time chosen above
    await page.locator('.search-field input').fill('חזה עוף מלוח');
    await expect(page.locator('.instead section')).toHaveCount(2);
    await look('nothing');
    await page.locator('.search-field input').fill('מרק דלעת עד 20 דקות');
    await expect(page.locator('.instead section')).toHaveCount(1);
    await look('nothing-near');
    await page.goto('/#/pantry');
    await look('shelves-empty');
    await page.evaluate(have => localStorage.setItem('secret-recipe:stock', JSON.stringify(have)), HAVE);
    await page.reload();
    await look('shelves');
    await page.goto('/#/pantry/ideas');
    await look('ideas');
    await page.goto(`/${MIX}`);
    await look('mix');
    await page.locator('.mix-foot a').click();
    await look('mix-recipe');
    await page.goto('/#/cook/lemon-cake');
    await page.locator('.cook-nav .main-btn').last().click();
    await page.locator('.cook-rescue').click();
    await page.locator('.rescue-sheet summary').first().click();
    await look('rescue');
    expect(found).toEqual([]);
    expect(errors).toEqual([]);
  });
