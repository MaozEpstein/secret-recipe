import { expect, test, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

const sheet = (page: Page) => page.locator('.fit-sheet');
const group = (page: Page, name: string) => sheet(page).getByRole('button', { name: new RegExp(`^${name}`) }).click();
const pick = (page: Page, name: string) => sheet(page).getByRole('button', { name, exact: true }).click();
const SHOTS = process.env.SHOTS;

for (const [width, height] of SIZES) test(`fits the screen: ${width}×${height}`, async ({ page }) => {
  const errors = watchErrors(page), shot = async (what: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/fit-${what}-${width}.png` }); };
  await page.setViewportSize({ width, height });
  await page.goto('/#/savta-beef-goulash');
  await settle(page);
  expect(await problems(page)).toEqual([]);
  await shot('0recipe');
  await page.getByRole('button', { name: 'להתאים אלי' }).click();
  await settle(page);
  expect(await problems(page)).toEqual([]);
  await shot('1window');
  await group(page, 'טעם');
  await pick(page, 'חריף יותר, הרבה');
  await group(page, 'אופי');
  await pick(page, 'עם יותר רוטב, הרבה');
  await settle(page);
  expect(await problems(page)).toEqual([]);
  await shot('2group');
  await pick(page, 'לראות מה ישתנה');
  await settle(page);
  expect(await problems(page)).toEqual([]);
  await shot('3changes');
  await pick(page, 'לעדכן את המתכון');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('.fit-bar')).toContainText('הרבה יותר חריף, הרבה יותר רוטב');
  for (const view of ['קצר', 'מצרכים', 'מפורט']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await settle(page);
    expect(await problems(page), view).toEqual([]);
    await shot(`4${view}`);
  }
  expect(errors).toEqual([]);
});

const GOULASH = 'savta-beef-goulash';
/** Opens the window, presses the directions and shows what would change. "אופי > סמיך יותר, קצת" */
async function ask(page: Page, ...wishes: string[]) {
  await page.getByRole('button', { name: 'להתאים אלי' }).click();
  for (const w of wishes) { const [g, d] = w.split(' > ') as [string, string]; if (!(await sheet(page).getByRole('button', { name: d, exact: true }).isVisible())) await group(page, g); await pick(page, d); }
  await pick(page, 'לראות מה ישתנה');
}
const apply = (page: Page) => pick(page, 'לעדכן את המתכון');

test('from the recipe to the pot: chosen, seen, cooked, found again, and back to how it was', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`/#/${GOULASH}`);
  await ask(page, 'טעם > חריף יותר, הרבה', 'אופי > עם יותר רוטב, הרבה');
  await expect(sheet(page).getByRole('heading')).toHaveText('הרבה יותר חריף, הרבה יותר רוטב');
  await expect(sheet(page).locator('.fit-change').filter({ hasText: '6 כוסות מים' })).toContainText('במקום 4');
  await expect(sheet(page)).toContainText('עוד לא נוסו');
  await apply(page);
  await expect(page).toHaveURL(/savta-beef-goulash--fit-hot2-sauce2$/);
  await expect(page.locator('.step-added').filter({ hasText: 'פלפלים חריפים' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'מצרכים', exact: true }).click();
  const water = page.locator('.item').filter({ hasText: /[^ו]מים/ });
  await expect(water).toContainText('היה 4');
  await expect(water).toHaveClass(/item-fit/);
  // What changed stands first.
  await expect(page.locator('.item').first()).toHaveClass(/item-fit/);
  // It is a recipe like any other: the amount changes, and a reload keeps it.
  await page.getByRole('button', { name: 'להגדיל את הכמות' }).or(page.getByRole('button', { name: /להוסיף|יותר/ })).first().click();
  await page.reload();
  await expect(page.locator('.fit-bar')).toContainText('מותאם אליך');
  await page.goto(`/#/cook/${GOULASH}--fit-hot2-sauce2`);
  await expect(page.locator('.cook .fit-bar')).toContainText('הרבה יותר חריף');
  await page.getByRole('button', { name: 'מוכנים, מתחילים' }).click();
  await expect(page.locator('.cook-text .step-added')).toContainText('פלפלים חריפים');
  await page.goto('/#/history');
  await expect(page.locator('.dishes li').first()).toContainText('מותאם: הרבה יותר חריף');
  await page.goto(`/#/${GOULASH}--fit-hot2-sauce2`);
  await page.getByRole('button', { name: 'לחזור למקור' }).click();
  await expect(page).toHaveURL(new RegExp(`${GOULASH}$`));
  await expect(page.locator('.fit-bar, .item-fit, .step-added')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'להתאים אלי' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a change that is not wanted is taken out, and without all of them nothing happens', async ({ page }) => {
  await page.goto(`/#/${GOULASH}`);
  await ask(page, 'טעם > חריף יותר, הרבה');
  const rows = sheet(page).locator('.fit-change');
  await rows.first().click();
  await expect(rows.first()).toHaveAttribute('aria-pressed', 'false');
  await apply(page);
  await expect(page).toHaveURL(/--fit-hot2--off-[a-z0-9]+$/);
  await page.getByRole('button', { name: 'לשנות', exact: true }).click();
  await pick(page, 'לראות מה ישתנה');
  await expect(rows.first()).toHaveAttribute('aria-pressed', 'false');
  for (const row of await rows.all()) if (await row.getAttribute('aria-pressed') === 'true') await row.click();
  await expect(sheet(page)).toContainText('המתכון נשאר כמו שהוא');
  await apply(page);
  await expect(page).toHaveURL(new RegExp(`${GOULASH}$`));
});

test('opposite wishes: the last one stays, and it is said', async ({ page }) => {
  await page.goto(`/#/${GOULASH}`);
  await page.getByRole('button', { name: 'להתאים אלי' }).click();
  await group(page, 'טעם');
  await pick(page, 'חריף יותר, הרבה');
  await pick(page, 'עדין יותר, קצת');
  await expect(sheet(page).getByRole('status')).toContainText('מושכים לכיוונים הפוכים');
  await expect(sheet(page).getByRole('button', { name: 'חריף יותר, הרבה' })).toHaveAttribute('aria-pressed', 'false');
  await pick(page, 'לנקות');
  await expect(sheet(page).getByRole('button', { name: 'בוחרים כיוון אחד או יותר' })).toBeDisabled();
});

test('a dish is offered only what suits it', async ({ page }) => {
  await page.goto('/#/savta-orange-cake');
  await page.getByRole('button', { name: 'להתאים אלי' }).click();
  await group(page, 'טעם');
  await expect(sheet(page).getByRole('button', { name: /^חריף/ })).toHaveCount(0);
  await expect(sheet(page).getByRole('button', { name: /^מתוק יותר/ }).first()).toBeVisible();
  await expect(sheet(page)).toContainText('לא מתאים למנה הזו:');
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
});

test('the back button closes the window, and leads from the adapted recipe to the one it was made of', async ({ page }) => {
  await page.goto('/#/');
  await page.goto(`/#/${GOULASH}`);
  await ask(page, 'אופי > סמיך יותר, קצת');
  await apply(page);
  await expect(page.locator('.fit-bar')).toBeVisible();
  // One try after another leaves nothing in between.
  await page.getByRole('button', { name: 'לשנות', exact: true }).click();
  await group(page, 'טעם');
  await pick(page, 'חמוץ יותר, קצת');
  await pick(page, 'לראות מה ישתנה');
  await apply(page);
  await expect(page).toHaveURL(/--fit-thick1-sour1$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${GOULASH}$`));
});

test('for whoever does not eat milk, the recipe itself offers to be without it', async ({ page }) => {
  await page.goto('/#/settings');
  await page.locator('.eating').getByRole('button', { name: 'בלי חלב' }).click();
  await page.goto('/#/savta-coffee-layer-cake');
  await page.locator('.against').getByRole('button', { name: /^להתאים: בלי חלב/ }).click();
  await expect(sheet(page)).toContainText('מרגרינה');
  await apply(page);
  await expect(page.locator('.fit-bar')).toContainText('בלי חלב');
  await expect(page.locator('.against, .item-unfit')).toHaveCount(0);
  await expect(page.locator('.facts')).toContainText('פרווה');
});

test('the shopping list follows the change', async ({ page }) => {
  await page.goto(`/#/${GOULASH}`);
  await page.getByRole('button', { name: /לרשימת הקניות/ }).first().click();
  await ask(page, 'טעם > חריף יותר, הרבה');
  await apply(page);
  await page.goto('/#/shopping');
  await expect(page.locator('.shopping-recipes li')).toHaveCount(1);
  await expect(page.locator('.shopping')).toContainText('פלפלים חריפים');
});

/** Asked by the user: "קצת" and "הרבה" had the same ten minutes, and three spoons of lemon were lost in the pot. */
test('a thicker sauce takes longer the thicker it is, and lemon comes at the end too', async ({ page }) => {
  for (const [level, minutes, all] of [['קצת', 5, '55 דקות'], ['הרבה', 10, 'שעה']] as const) {
    await page.goto('/#/moroccan-fish');
    await ask(page, `אופי > סמיך יותר, ${level}`);
    await expect(sheet(page)).toContainText(`לצמצם עוד ${minutes} דקות`);
    await expect(sheet(page)).toContainText(`${all} סך הכול, במקום 50 דקות`);
    await page.reload();
  }
  await ask(page, 'טעם > חמוץ יותר, הרבה', 'אופי > סמיך יותר, הרבה');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/fish.png` });
  await apply(page);
  await expect(page.locator('.step-added').filter({ hasText: 'מיץ לימון' })).toHaveCount(2);
  await page.getByRole('button', { name: /לרשימת הקניות/ }).first().click();
  await page.goto('/#/shopping');
  // Both of them are one line to buy.
  await expect(page.getByRole('button', { name: /^לימונים .* 2$/ })).toHaveCount(1);
});

test('an improvised dish can be adapted as well', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('secret-recipe:stock', JSON.stringify(['chickenbreast', 'carrot', 'onion', 'rice', 'zucchini', 'oil', 'salt', 'soy', 'garlic'])));
  await page.goto('/#/pantry/ideas');
  await page.locator('.mixes a').first().click();
  if (page.url().includes('improvise')) await page.getByRole('link', { name: /למתכון|להכין/ }).first().click();
  await expect(page).toHaveURL(/#\/mix-/);
  await ask(page, 'טעם > חריף יותר, קצת');
  await apply(page);
  await expect(page.locator('.fit-bar')).toContainText('קצת יותר חריף');
  await page.getByRole('button', { name: 'לחזור למקור' }).click();
  await expect(page.locator('.mix-bar')).toBeVisible();
});

test('kept as a version beside the one it was made of', async ({ page, context }) => {
  await fakeGitHub(context);
  await allowEditing(context);
  await page.goto(`/#/${GOULASH}`);
  await ask(page, 'טעם > חריף יותר, הרבה', 'אופי > עם יותר רוטב, קצת');
  await apply(page);
  await page.getByRole('button', { name: 'לשמור כגרסה' }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await expect(page.locator('.versions a')).toHaveCount(2);
  await expect(page.locator('.versions a[aria-current]')).toHaveText('חריף יותר ועוד');
  await expect(page.locator('.fit-bar')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'עריכת המתכון' })).toBeVisible();
});
