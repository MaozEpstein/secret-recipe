import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

/** The five later templates, each with the longest names it can have. */
const DISHES = {
  toast: 'mix-toast--main-yellowcheese--veg-tomato-mushrooms--sauce-pizza--way-pan',
  ptitim: 'mix-ptitim--main-chickenbreast--veg-carrot-onion--taste-tomato',
  schnitzel: 'mix-schnitzel--main-chickenbreast--coat-cornflakes--egg-egg--taste-paprika--way-oven',
  pancake: 'mix-pancake--style-sweet--add-banana-berries--taste-cinnamon--flour-groundalmonds--egg-egg--liquid-yogurt--top-silan',
  almondcake: 'mix-almondcake--taste-orange--add-chocolate--fat-oil',
};

for (const [width, height] of SIZES)
  test(`the later templates fit ${width}×${height}`, async ({ page }) => {
    const errors = watchErrors(page), found: string[] = [];
    await page.setViewportSize({ width, height });
    const look = async (name: string) => {
      await settle(page);
      await page.waitForTimeout(200);
      found.push(...(await problems(page)).map(p => `${name}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}x${height}.png` });
    };
    for (const [name, id] of Object.entries(DISHES)) {
      await page.goto(`/#/improvise/${id}`);
      await expect(page.locator('.mix-hero')).toBeVisible();
      await look(`${name}-mix`);
      await page.locator('.mix-foot a').click();
      await expect(page.locator('.title h1')).toBeVisible();
      await look(`${name}-recipe`);
    }
    await page.goto('/#/pantry');
    const shelf = page.locator('.jar').filter({ hasText: /^(קורנפלקס|שקדים טחונים)$/ });
    await expect(shelf).toHaveCount(2);
    await shelf.first().scrollIntoViewIfNeeded();
    await look('shelf-dry');
    await shelf.last().scrollIntoViewIfNeeded();
    await look('shelf-baking');
    expect([...new Set(found)]).toEqual([]);
    expect(errors).toEqual([]);
  });

test('a pancake without gluten is found by searching, and turns from sweet to savoury', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/');
  await page.locator('.search-field input').fill('פנקייק בלי גלוטן');
  const card = page.locator('.instead .mixes a').filter({ hasText: 'פנקייק' }).first();
  await expect(card).toContainText('שקדים');
  await card.click();
  const hero = page.locator('.mix-hero');
  await expect(hero).toContainText('פנקייק שקדים');
  await page.locator('.mix-options button').filter({ hasText: /^תירס/ }).first().click();
  await expect(hero).toContainText('מלוח');
  await expect(hero).toContainText('שקדים');
  await page.getByRole('button', { name: 'לחזור אחורה' }).click();
  await expect(hero).not.toContainText('מלוח');
  expect(errors).toEqual([]);
});

test('a schnitzel is made with what is at home, fitted, and has its own help', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`/#/${DISHES.schnitzel}`);
  await expect(page.locator('.title h1')).toContainText('שניצל עוף בקורנפלקס');
  await page.getByRole('link', { name: /מתחילים לבשל/ }).click();
  await page.locator('.cook-nav .main-btn').last().click();
  await page.getByRole('button', { name: 'משהו השתבש?' }).click();
  await expect(page.getByText('הציפוי נופל')).toBeVisible();
  await expect(page.getByText('הבצק לא תופח')).toHaveCount(0);
  expect(errors).toEqual([]);
});
