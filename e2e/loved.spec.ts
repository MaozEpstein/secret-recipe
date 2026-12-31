import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

const GOULASH = 'savta-beef-goulash', DAY = 86_400_000;
const heart = (page: Page) => page.locator('.topbar-heart'), chip = (page: Page) => page.locator('.chip-loved');
const how = (page: Page) => page.getByRole('region', { name: 'איך יצא' });
const answer = (page: Page, name: string) => how(page).getByRole('button', { name, exact: true });
const kept = (page: Page, all: Record<string, unknown>) => page.evaluate(x => { for (const [k, v] of Object.entries(x)) localStorage.setItem(`secret-recipe:${k}`, JSON.stringify(v)); }, all);
/** To the last page of the cooking. */
async function cook(page: Page, id: string) {
  await page.goto(`/#/cook/${id}`);
  await page.getByRole('button', { name: 'מוכנים, מתחילים' }).click();
  while (!(await how(page).count())) await page.locator('.cook-nav .main-btn').last().click();
}

/** A recipe that was typed and is not finished has a label beside the heart. */
const typed = () => { const r = JSON.parse(readFileSync(`src/data/recipes/${GOULASH}.json`, 'utf8')) as Record<string, unknown>; return { ...r, id: 'own-typed', title: 'קציצות של שישי', draft: true, source: { kind: 'own', label: 'הקלדתי' } }; };

for (const [width, height] of SIZES) test(`fits the screen: ${width}×${height}`, async ({ page }) => {
  const errors = watchErrors(page), found: string[] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height });
  const check = async (what: string) => { await settle(page); found.push(...(await problems(page)).map(p => `${what}: ${p}`)); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/loved-${what}-${width}x${height}.png` }); };
  await page.goto('/');
  await kept(page, {
    changes: [{ id: 'own-typed', path: 'src/data/recipes/own-typed.json', recipe: typed(), before: null, sha: null, state: 'waiting', edit: 1 }],
    loved: ['own-typed', GOULASH, `${GOULASH}--fit-hot2-sauce2`],
    cooked: [{ id: GOULASH, at: Date.now() - 3 * DAY, how: 'great' }, { id: GOULASH, at: Date.now() - 30 * DAY }, { id: `${GOULASH}--fit-hot2-sauce2`, at: Date.now() - DAY, how: 'change' }, { id: 'own-typed', at: Date.now() - 2 * DAY, how: 'good' }],
    'own-notes': [{ id: 'n1', recipe: GOULASH, date: '2026-12-20', text: 'פחות מים, ועוד חצי שעה על האש' }],
  });
  await page.reload();
  await check('home');
  await chip(page).click();
  await expect(page.locator('.results .dish')).toHaveCount(3);
  await check('list');
  for (const id of ['own-typed', GOULASH, `${GOULASH}--fit-hot2-sauce2`]) {
    await page.goto(`/#/${id}`);
    await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.cooked')).toBeVisible();
    await check(id);
  }
  await page.locator('.cooked').getByRole('button', { name: 'לתקן' }).click();
  await check('fixing');
  await page.goto(`/#/${GOULASH}`);
  await page.getByRole('button', { name: 'הכנתי את זה' }).click();
  await answer(page, 'יש מה לשנות').click();
  await check('made');
  await page.goto('/#/history/cooked');
  await expect(page.locator('.history .dish')).toHaveCount(3);
  await check('history');
  await cook(page, 'own-typed');
  // The question is seen without looking for it.
  const seen = await how(page).getByRole('heading').evaluate(e => e.getBoundingClientRect().bottom < document.querySelector('.cook-nav')!.getBoundingClientRect().top);
  if (!seen) found.push('the question is under the edge');
  await answer(page, 'מצוין').click();
  await check('end');
  expect({ errors, found }).toEqual({ errors: [], found: [] });
});

test('a heart keeps a recipe, and the hearts are a filter like the others', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.home')).toBeVisible();
  await expect(chip(page)).toHaveCount(0);
  await page.goto(`/#/${GOULASH}`);
  await heart(page).click();
  await page.goto('/#/savta-orange-cake');
  await heart(page).click();
  await page.reload();
  await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/#/');
  await chip(page).click();
  await expect(page.locator('.results .dish')).toHaveCount(2);
  await expect(page.locator('.results .loved')).toHaveCount(2);
  const field = page.getByRole('textbox', { name: 'חיפוש מתכון' });
  await field.fill('גולש');
  await expect(page.locator('.results .dish')).toHaveCount(1);
  // Not among them: it is said, and the rest of the book is one press away.
  await field.fill('קיגל');
  await expect(page.locator('.results-none')).toContainText('לא מצאתי במועדפים');
  await page.getByRole('button', { name: 'לחפש בכל המתכונים' }).click();
  await expect(page.locator('.results .dish').first()).toContainText('קיגל');
  // Back from a recipe the hearts are still chosen; without the last one, everything is there again.
  await field.fill('');
  await chip(page).click();
  for (const left of [1, 0]) {
    await page.locator('.results .dish-main').first().click();
    await heart(page).click();
    await page.locator('.topbar a').click();
    if (left) await expect(page.locator('.results .dish')).toHaveCount(left);
  }
  await expect(page.locator('.results')).toHaveCount(0);
  await expect(chip(page)).toHaveCount(0);
  await expect(page.locator('.card').first()).toBeVisible();
});

test('hearts and what does not suit the settings', async ({ page }) => {
  await page.goto('/');
  await kept(page, { loved: [GOULASH, 'savta-orange-cake'], eating: 'vegetarian', 'only-fit': true });
  await page.reload();
  await chip(page).click();
  await expect(page.locator('.results .dish')).toHaveCount(1);
  await expect(page.locator('.results')).toContainText('יש עוד מתכון אחד שלא מתאים להגדרות');
  await page.getByRole('button', { name: 'להציג עם איקס' }).click();
  await expect(page.locator('.results .dish')).toHaveCount(2);
});

test('the end of the cooking asks once, and the answer is seen the next time', async ({ page }) => {
  const errors = watchErrors(page);
  await cook(page, GOULASH);
  await answer(page, 'יש מה לשנות').click();
  await expect(how(page).getByRole('status')).toContainText('נרשם שהכנת היום');
  await how(page).getByLabel('הערה לפעם הבאה').fill('פחות מים');
  await how(page).getByRole('button', { name: 'לשמור' }).click();
  await answer(page, 'טוב').click();
  await expect(answer(page, 'יש מה לשנות')).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('link', { name: 'חזרה למתכון' }).click();
  await expect(page.locator('.cooked')).toContainText('הכנת היום · יצא טוב');
  await expect(page.locator('.notes')).toContainText('פחות מים');
  await page.reload();
  await expect(page.locator('.notes')).toContainText('במכשיר הזה');
  await page.goto('/#/history');
  await page.getByRole('link', { name: 'הכנתי' }).click();
  await expect(page.locator('.history .dish')).toContainText('יצא טוב · היום');
  await page.locator('.history .dish-main').click();
  // A mistake can be taken back.
  await page.getByRole('button', { name: 'לתקן' }).click();
  await how(page).getByRole('button', { name: 'לבטל' }).click();
  await expect(page.locator('.cooked')).toHaveCount(0);
  await page.goto('/#/history');
  await expect(page.getByRole('link', { name: 'הכנתי' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('without the cooking screen there is a small button on the recipe', async ({ page }) => {
  await page.goto(`/#/${GOULASH}`);
  await page.getByRole('button', { name: 'הכנתי את זה' }).click();
  await answer(page, 'מצוין').click();
  await how(page).getByRole('button', { name: 'להוסיף למועדפים' }).click();
  await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await how(page).getByRole('button', { name: 'לבטל' }).click();
  await expect(how(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'הכנתי את זה' })).toHaveAttribute('aria-expanded', 'false');
});

test('an adapted dish that came out well: once it was made it is not "untried", and saving takes everything with it', async ({ page, context }) => {
  const github = await fakeGitHub(context);
  await allowEditing(context, { key: github.key });
  await page.goto(`/#/${GOULASH}--fit-hot2`);
  await expect(page.locator('.fit-bar')).toContainText('עוד לא נוסה');
  await cook(page, `${GOULASH}--fit-hot2`);
  await answer(page, 'מצוין').click();
  await how(page).getByRole('button', { name: 'להוסיף למועדפים' }).click();
  await how(page).getByRole('button', { name: 'הערה לפעם הבאה' }).click();
  // Written, and never saved by hand.
  await how(page).getByLabel('הערה לפעם הבאה').fill('להגיש עם אורז');
  await page.getByRole('button', { name: 'לשמור כגרסה' }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cooked')).toContainText('יצא מצוין');
  await expect(page.locator('.notes')).toContainText('להגיש עם אורז');
  await page.goto(`/#/${GOULASH}--fit-hot2`);
  await expect(page.locator('.cooked')).toHaveCount(0);
  await page.goto('/#/');
  await chip(page).click();
  await expect(page.locator('.results .dish')).toHaveCount(1);
});

test('an improvised dish can have a heart, and keeps it when it is saved', async ({ page, context }) => {
  const github = await fakeGitHub(context);
  await allowEditing(context, { key: github.key });
  await page.goto('/#/pantry/ideas');
  await page.locator('.mixes a').first().click();
  await page.locator('.mix-foot a').click();
  await expect(page.locator('.mix-bar')).toContainText('עוד לא נוסה');
  const id = new URL(page.url()).hash.slice(2);
  await heart(page).click();
  await page.goto('/#/');
  await chip(page).click();
  await expect(page.locator('.results .dish')).toContainText('אלתור');
  await cook(page, id);
  await answer(page, 'טוב').click();
  await page.getByRole('link', { name: 'חזרה למתכון' }).click();
  await expect(page.locator('.mix-bar')).not.toContainText('עוד לא נוסה');
  await page.getByRole('button', { name: 'לשמור במתכונים שלי' }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cooked')).toContainText('יצא טוב');
});

test('whoever may edit writes the note into the recipe, also without pressing save', async ({ page, context }) => {
  const github = await fakeGitHub(context);
  await allowEditing(context, { key: github.key });
  await cook(page, GOULASH);
  await answer(page, 'יש מה לשנות').click();
  await how(page).getByLabel('הערה לפעם הבאה').fill('פחות פפריקה');
  await page.getByRole('link', { name: 'חזרה למתכון' }).click();
  await expect(page.locator('.notes')).toContainText('פחות פפריקה');
  await expect(page.locator('.notes')).not.toContainText('במכשיר הזה');
  // The same page later the same evening remembers the answer, and does not ask for another note.
  await cook(page, GOULASH);
  await expect(answer(page, 'יש מה לשנות')).toHaveAttribute('aria-pressed', 'true');
  await expect(how(page).getByLabel('הערה לפעם הבאה')).toHaveCount(0);
  await expect.poll(() => [...github.files.values()].some(f => f.includes('פחות פפריקה'))).toBe(true);
});

test('two windows know the same hearts', async ({ page, context }) => {
  await page.goto(`/#/${GOULASH}`);
  const other = await context.newPage();
  await other.goto(`/#/${GOULASH}`);
  await heart(page).click();
  await expect(heart(other)).toHaveAttribute('aria-pressed', 'true');
  await other.goto('/#/savta-orange-cake');
  await heart(other).click();
  await page.goto('/#/');
  await chip(page).click();
  await expect(page.locator('.results .dish')).toHaveCount(2);
});
