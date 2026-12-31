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

test('only what suits is shown when that is asked for, and what is hidden is not denied', async ({ page }) => {
  await page.goto('/#/');
  const chip = page.locator('.chips').getByRole('button', { name: 'רק מה שמתאים' });
  await expect(page.locator('.home h1 small')).toBeVisible();
  await expect(chip).toHaveCount(0);
  await eat(page, 'צמחוני');
  await page.goto('/#/category/meat');
  await expect(page.locator('.big-x').first()).toBeVisible();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.big-x')).toHaveCount(0);
  await expect(page.locator('.home h1 small')).toContainText('מתאימים מתוך');
  await expect(page.locator('.card').filter({ hasText: 'בשר ועוף' })).toContainText('אין מתאימים');
  await page.reload();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.search-field input').fill('גולש בשר');
  await expect(page.locator('.asked-doubt')).toContainText('שלא מתאי');
  await page.getByRole('button', { name: 'להציג עם איקס' }).click();
  await expect(page.locator('.results .big-x').first()).toBeVisible();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  // The same choice stands in the settings.
  await page.goto('/#/settings');
  await page.locator('.eating').getByRole('button', { name: 'להציג רק מה שמתאים' }).click();
  await expect(page.locator('.eating-said')).toContainText('מוסתרים');
  // Eating everything hides nothing.
  await page.getByRole('radio', { name: /^אוכלים הכול/ }).click();
  await page.goto('/#/category/meat');
  await expect(page.locator('.dish').first()).toBeVisible();
  await expect(chip).toHaveCount(0);
});

test('a leaf stands on what is vegan, and only there; cocoa is an allergy as well', async ({ page }) => {
  await page.goto('/#/category/cakes');
  const dish = (name: string) => page.locator('.dish').filter({ hasText: name }).first();
  await expect(dish('קומפוט חבושים').getByRole('img', { name: 'טבעוני' })).toBeVisible();
  await expect(dish('עוגת מעין').locator('.leaf')).toHaveCount(0);
  await dish('קומפוט חבושים').locator('.dish-main').click();
  await expect(page.locator('.facts .leaf')).toBeVisible();
  await page.goto('/#/settings');
  await page.locator('.eating').getByRole('button', { name: 'בלי קקאו' }).click();
  await page.goto('/#/category/cakes');
  await expect(dish('עוגת מעין')).toContainText('לא מתאים: קקאו');
  await expect(dish('קומפוט חבושים').locator('.big-x')).toHaveCount(0);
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
    await look('vegan-recipe', '#/savta-quince-compote');
    await look('mix', '#/improvise/mix-soup--veg-carrot-onion--body-redlentils--taste-lemon--texture-smooth');
    await look('hidden', '#/', async () => { await page.locator('.search-field input').fill(''); await page.locator('.chips').getByRole('button', { name: 'רק מה שמתאים' }).click(); });
    await look('hidden-found', '#/', () => page.locator('.search-field input').fill('קציצות'));
    await look('recipe', '#/savta-orange-cake');
    await look('recipe-items', '#/savta-orange-cake', () => page.getByRole('button', { name: 'מצרכים', exact: true }).first().click());
    await look('cook', '#/cook/savta-orange-cake');
    await look('shelves', '#/pantry');
    await look('ideas', '#/pantry/ideas');
    expect(found).toEqual([]);
  });
