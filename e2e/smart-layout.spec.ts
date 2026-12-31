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
    // Too little time for any soup: the quickest one comes, and it says so.
    await expect(page.locator('.instead section')).toHaveCount(2);
    await expect(page.locator('.instead')).toContainText('הכי מהר');
    await look('nothing-near');
    await page.goto('/#/shopping');
    await look('shopping-empty');
    await page.goto('/#/savta-orange-cake');
    await look('recipe-to-shop');
    await page.locator('.shop-btn').first().click();
    await page.getByRole('button', { name: 'יותר, רבע כמות' }).first().click();
    await expect(page.locator('.shop-state').getByRole('button', { name: /^לעדכן ל/ })).toBeVisible();
    await look('recipe-listed');
    // Long names, many recipes, things of one's own, things that are taken and things that are at home.
    await page.evaluate(() => {
      localStorage.setItem('secret-recipe:shopping', JSON.stringify({ recipes: [['savta-challah', 1], ['savta-orange-cake', 1], ['savta-kneidlach', 2], ['savta-jerusalem-mix', 1.5], ['savta-gefilte-fish', 3], ['savta-stuffed-cabbage', 1]].map(([id, scale]) => ({ id, scale })), own: [{ id: 'a', text: 'נייר סופג' }, { id: 'b', text: 'שקיות אשפה גדולות עם שרוך לפח של המטבח' }], done: { sugar: 1e6, onion: 1e6 }, need: [] }));
      localStorage.setItem('secret-recipe:stock', JSON.stringify(['flour', 'oil', 'salt', 'blackpepper']));
    });
    await page.goto('/#/');
    await page.reload();
    await look('home-shopping');
    await page.goto('/#/shopping');
    await look('shopping');
    await page.locator('.pantry-main').evaluate(e => e.scrollTo(0, e.scrollHeight));
    await look('shopping-end');
    await page.locator('.pantry-foot .main-btn').click();
    await look('shopping-finish');
    await page.evaluate(() => localStorage.removeItem('secret-recipe:stock'));
    await page.goto('/#/pantry');
    await page.reload();
    await look('shelves-empty');
    await page.evaluate(have => localStorage.setItem('secret-recipe:stock', JSON.stringify(have)), HAVE);
    await page.reload();
    await look('shelves');
    await page.goto('/#/pantry/ideas');
    await look('ideas');
    // Everything that can matter in one evening, with the longest lines it makes.
    const today = page.locator('.tonight');
    await today.locator('summary').click();
    for (const name of ['חזה עוף', 'גזר', 'ביצים', 'עד חצי שעה', 'סיר או מחבת אחת', 'בלי אגוזים', 'בלי שומשום']) await today.getByRole('button', { name, exact: true }).click();
    await look('today');
    await today.locator('summary').click();
    await look('ideas-today');
    await page.goto(`/${MIX}`);
    await look('mix');
    await page.getByRole('button', { name: 'הפתעה' }).click();
    await look('mix-surprise');
    await page.locator('.mix-diet summary').click();
    await page.locator('.mix-main').evaluate(e => e.scrollTo(0, e.scrollHeight));
    await look('mix-end');
    await page.locator('.mix-foot a').click();
    await look('mix-recipe');
    await page.goto(`/${MIX.replace('improvise/', '')}`);
    await page.getByRole('button', { name: 'מצרכים', exact: true }).click();
    await page.locator('.item').filter({ hasText: 'גזר' }).first().dblclick();
    await expect(page.locator('.sub-real')).toBeVisible();
    await look('mix-swap');
    await page.locator('.sheet-close').click();
    await page.goto('/#/no-such-recipe');
    await look('gone');
    await page.goto('/#/cook/lemon-cake');
    await page.locator('.cook-nav .main-btn').last().click();
    await page.locator('.cook-rescue').click();
    await page.locator('.rescue-sheet summary').first().click();
    await look('rescue');
    expect(found).toEqual([]);
    expect(errors).toEqual([]);
  });
