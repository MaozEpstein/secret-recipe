import { expect, test, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

const eat = async (page: Page, name: string) => { await page.goto('/#/settings'); await page.getByRole('radio', { name: new RegExp(`^${name}`) }).click(); };
const crossed = async (page: Page) => Number((await page.locator('.eating-said').textContent())!.match(/איקס על (\d+)/)![1]);

const stock = (page: Page) => page.addInitScript(() => localStorage.setItem('secret-recipe:stock', JSON.stringify(['chickenbreast', 'carrot', 'onion', 'rice', 'eggs', 'flour', 'tomato', 'zucchini', 'pasta', 'lentils', 'oil', 'salt'])));

test('a vegan home: what does not suit has an X, everywhere, and stays so', async ({ page }) => {
  const errors = watchErrors(page);
  await stock(page);
  await eat(page, 'צמחוני');
  const vegetarian = await crossed(page);
  await page.getByRole('radio', { name: /^טבעוני/ }).click();
  expect(await crossed(page)).toBeGreaterThan(vegetarian);
  // What it already means has no button of its own.
  await expect(page.locator('.eating').getByRole('button', { name: 'בלי חלב' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('radio', { name: /^טבעוני/ })).toBeChecked();

  await page.goto('/#/');
  await expect(page.locator('.home h1 small')).toContainText('מתאימים');
  await page.locator('.search-field input').fill('עוגת תפוזים');
  const cake = page.locator('.results .dish').first();
  await expect(cake.locator('.big-x')).toBeVisible();
  await expect(cake).toContainText('לא מתאים: ');
  await cake.locator('.dish-main').click();
  await expect(page.locator('.against')).toContainText('לא מתאים להגדרות שלך');
  await page.getByRole('button', { name: 'מצרכים', exact: true }).first().click();
  await expect(page.locator('.item-unfit').filter({ hasText: /ביצים|חלמונים/ }).first()).toBeVisible();
  await expect(page.locator('.item-unfit').filter({ hasText: /^.*קמח$/ })).toHaveCount(0);

  await page.goto('/#/pantry');
  await expect(page.locator('.jar').filter({ hasText: 'ביצים' }).locator('.small-x')).toBeVisible();
  await expect(page.locator('.jar').filter({ hasText: 'גזר' }).locator('.small-x')).toHaveCount(0);
  await page.goto('/#/pantry/ideas');
  await expect(page.locator('.tonight summary')).toContainText('טבעוני');
  await expect(page.locator('.mixes li').first()).toBeVisible();

  // Back to everything, and nothing is left of it.
  await eat(page, 'אוכלים הכול');
  await page.goto('/#/');
  await page.locator('.search-field input').fill('עוגת תפוזים');
  await expect(page.locator('.results .dish').first()).toBeVisible();
  await expect(page.locator('.big-x')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('allergies come on top, by button or by name, and each can be taken off', async ({ page }) => {
  await stock(page);
  await eat(page, 'צמחוני');
  const eating = page.locator('.eating'), before = await crossed(page);
  await eating.getByRole('button', { name: 'בלי גלוטן' }).click();
  expect(await crossed(page)).toBeGreaterThan(before);
  await eating.getByRole('textbox').fill('עגבניות, ביצים, בלורגים');
  await eating.getByRole('button', { name: 'להוסיף' }).click();
  await expect(eating.getByRole('status')).toContainText('נוסף: ביצים, עגבניות, בלורגים. לא הכרתי: בלורגים.');
  await expect(eating.getByRole('button', { name: 'בלי ביצים' })).toHaveAttribute('aria-pressed', 'true');
  await eating.getByRole('button', { name: 'להסיר: בלי בלורגים' }).click();
  await page.reload();
  await expect(eating.locator('.eating-own')).toHaveText(['בלי עגבניות']);
  // Improvising does not offer it.
  await page.goto('/#/improvise/mix-pasta--sauce-tomato--veg-zucchini');
  await expect(page.locator('.mix-against')).toContainText('לא מתאים להגדרות שלך');
  await expect(page.locator('.mix-spoken')).toHaveCount(0);
  await page.goto('/#/pantry/ideas');
  await expect(page.locator('.tonight summary')).toContainText('צמחוני · בלי גלוטן · בלי ביצים · בלי עגבניות');
});

for (const [width, height] of SIZES)
  test(`the X fits ${width}×${height}`, async ({ page }) => {
    const found: string[] = [];
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => { localStorage.setItem('secret-recipe:eating', '"vegan"'); localStorage.setItem('secret-recipe:without', '["gluten","legumes"]'); localStorage.setItem('secret-recipe:without-foods', '["עגבניות","פלפל חריף"]'); });
    const look = async (name: string, hash: string, act?: () => Promise<unknown>) => {
      await page.goto(`/${hash}`);
      await act?.();
      await settle(page);
      found.push(...(await problems(page)).map(p => `${name}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}x${height}.png` });
    };
    await look('eating', '#/settings');
    await look('salads', '#/category/salads');
    await look('cakes', '#/category/cakes');
    await look('found', '#/', () => page.locator('.search-field input').fill('קציצות'));
    await look('recipe', '#/savta-orange-cake');
    await look('recipe-items', '#/savta-orange-cake', () => page.getByRole('button', { name: 'מצרכים', exact: true }).first().click());
    await look('cook', '#/cook/savta-orange-cake');
    await look('shelves', '#/pantry');
    await look('ideas', '#/pantry/ideas');
    expect(found).toEqual([]);
  });
