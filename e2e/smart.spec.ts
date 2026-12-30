import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

const MIX = '/#/improvise/mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soy--grain-rice';
const jar = (page: Page, name: string) => page.locator('.jar').filter({ hasText: new RegExp(`^${name}$`) });
const ideas = (page: Page) => page.getByRole('heading', { name: 'מה אפשר להכין' });

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['wide', { width: 1440, height: 900 }]] as const)
  test.describe(name, () => {
    test.use({ viewport });

    test('a sentence is understood, and the window narrows it further', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto('/#/');
      await page.getByRole('searchbox').or(page.locator('.search-field input')).first().fill('עוף עד חצי שעה');
      await expect(page.locator('.asked')).toContainText('עד חצי שעה');
      const before = await page.locator('.dish').count();
      expect(before).toBeGreaterThan(0);
      await page.locator('.chip-more').click();
      const sheet = page.locator('.filter-sheet');
      const lemon = sheet.getByRole('region', { name: 'יש בו' }).getByRole('button', { name: /^לימון/ });
      const promised = Number(await lemon.locator('small').innerText());
      await lemon.click();
      await expect(lemon).toHaveAttribute('aria-pressed', 'true');
      await sheet.getByRole('button', { name: /^להציג/ }).click();
      await expect(sheet).toHaveCount(0);
      await expect(page.locator('.results > [role=status]')).toHaveText(promised === 1 ? 'מתכון אחד' : `${promised} מתכונים`);
      await page.getByRole('button', { name: /^להסיר: .*לימון/ }).click();
      await expect(page.locator('.dish')).toHaveCount(before);
      // Escape and a press outside close it, and the choice stays.
      await page.locator('.chip-more').click();
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('nothing found: it says so, and then shows two other ways', async ({ page }) => {
      await page.goto('/#/');
      const field = page.locator('.search-field input'), none = page.locator('.results-none');
      await field.fill('חזה עוף מלוח');
      await expect(none.locator('p').first()).toContainText('לא מצאתי');
      await expect(none.locator('h2')).toHaveText(['הכי קרוב מהמתכונים שלך', 'לאלתר משהו חדש']);
      await expect(none.locator('.dish-row').first()).toContainText('חזה עוף');
      // The taste is understood: the dishes are salty, and the recipes say how they taste instead.
      await expect(none.locator('.dish-row').first()).toContainText('לא מלוח');
      await expect(none.locator('.mixes a').first()).toContainText('סויה ושום');
      const card = none.locator('.mixes a').first(), title = await card.locator('b').innerText();
      await card.click();
      await expect(page.locator('h1').filter({ hasText: title })).toBeVisible();
      await page.goBack();
      await field.fill('סושי');
      await expect(none).toContainText('סושי');
      await expect(none.locator('h2')).toHaveCount(0);
      await none.locator('.results-clear').click();
      await expect(none).toHaveCount(0);
      await expect(field).toHaveValue('');
    });

    test('from what is at home to a recipe', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto('/#/');
      await page.getByRole('link', { name: 'מה מכינים ממה שיש?' }).click();
      await page.getByLabel('להוסיף מצרכים').fill('חזה עוף, שני גזרים, אורז, דבש, שום ורוטב סויה');
      await expect(page.locator('.jar')).toHaveCount(6);
      await page.keyboard.press('Enter');
      await expect(page.getByText('נוספו:')).toContainText('חזה עוף');
      await expect(jar(page, 'גזר')).toHaveAttribute('aria-pressed', 'true');
      await jar(page, 'בצל').click();
      await page.reload(); // remembered
      await expect(jar(page, 'בצל')).toHaveAttribute('aria-pressed', 'true');
      if (name === 'phone') await page.getByRole('link', { name: 'מה אפשר להכין?' }).click();
      await expect(ideas(page)).toBeVisible();
      await expect(page.locator('.ideas-own .dish').first()).toBeVisible();
      const stirfry = page.locator('.mixes a').filter({ hasText: 'מוקפץ' }).first();
      await expect(stirfry).toContainText('יש הכול');
      await stirfry.click();
      await expect(page).toHaveURL(/improvise\/mix-stirfry.*chickenbreast/);
      await expect(page.locator('.mix-missing')).toHaveClass(/ready/);
      expect(errors).toEqual([]);
    });
  });

test('a taste is typed, chosen in the window, and put into an improvised dish', async ({ page }) => {
  await page.goto('/#/');
  await page.locator('.search-field input').fill('דג חריף');
  await expect(page.locator('.dish-row, .dish-tile').filter({ hasText: 'דג מרוקאי חריף' })).toBeVisible();
  await expect(page.locator('.asked')).toContainText('טעם חריף');
  await page.locator('.search-field input').fill('');
  await page.locator('.chip-more').click();
  await page.locator('.filter-sheet').getByRole('region', { name: 'טעם' }).getByRole('button', { name: /חמצמץ/ }).click();
  await page.locator('.filter-foot .main-btn').click();
  await expect(page.locator('.results')).toContainText('לימונדה');
  await page.getByRole('button', { name: 'להסיר: טעם חמצמץ' }).click();
  await expect(page.locator('.results')).toHaveCount(0);
  await page.goto('/#/improvise/mix-soup--veg-carrot-onion--body-redlentils--taste-lemon--texture-smooth');
  await expect(page.locator('.mix-hero p')).toContainText('חמצמץ');
  await page.getByRole('button', { name: 'פלפל חריף' }).click();
  await expect(page.locator('h1')).toContainText('חריף');
  await page.locator('.mix-foot a').click();
  await expect(page.getByText('פלפל חריף').first()).toBeVisible();
});

test('choosing changes the dish, and coming back finds the same choice', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(MIX);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('מוקפץ עוף עם פלפלים וגזר');
  await expect(page.locator('.mix-table > *')).toHaveCount(7); // chicken, peppers, carrots, soy, honey, garlic, rice
  const vegetables = page.getByRole('region', { name: 'ירקות' });
  await vegetables.getByRole('button', { name: /^גזר/ }).click();
  await expect(vegetables.getByRole('status')).toContainText('לפחות 2');
  await vegetables.getByRole('button', { name: /^כרוב(?!ית)/ }).click();
  await expect(vegetables.getByRole('status')).toHaveCount(0);
  await vegetables.getByRole('button', { name: /^גזר/ }).click();
  await expect(title).toContainText('כרוב');
  const chosen = await title.innerText();
  await page.getByRole('link', { name: 'למתכון' }).click();
  await expect(title).toHaveText(chosen);
  await page.goBack();
  await expect(title).toHaveText(chosen);
  await page.getByRole('button', { name: 'הפתעה' }).click();
  await expect(title).not.toHaveText(chosen);
  expect(errors).toEqual([]);
});

test('meat and milk are not chosen together', async ({ page }) => {
  await page.goto('/#/improvise/mix-pasta--sauce-cream--add-mushrooms');
  await expect(page.locator('.mix-hero')).toContainText('חלבי');
  await expect(page.getByText('בשר וחלב לא נבחרים יחד.').first()).toBeVisible();
  const meat = page.locator('.mix-options button').filter({ hasText: /^(בשר טחון|חזה עוף|עוף)/ }).first();
  await expect(meat).toBeDisabled();
});

test('an improvised dish is cooked, and has help on the way', async ({ page }) => {
  await page.goto(MIX);
  await page.getByRole('link', { name: 'למתכון' }).click();
  await page.getByRole('link', { name: /מתחילים לבשל/ }).click();
  await page.locator('.cook-nav .main-btn').last().click();
  await page.getByRole('button', { name: 'משהו השתבש?' }).click();
  await page.getByText('חריף מדי').click();
  const fixes = page.locator('.rescue-sheet details[open]');
  await expect(fixes).toHaveCount(1);
  await expect(fixes).not.toContainText('יוגורט'); // there is chicken in it
  await page.getByRole('button', { name: 'סגירה' }).click();
  await expect(page.locator('.rescue-sheet')).toHaveCount(0);
});

test('without a key an improvised dish cannot be saved', async ({ page }) => {
  await page.goto(MIX.replace('improvise/', ''));
  await expect(page.getByRole('link', { name: 'לשנות מצרכים' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'לשמור במתכונים שלי' })).toHaveCount(0);
});

test('saving twice makes two versions, with names of their own', async ({ page, context }) => {
  await allowEditing(context);
  const gh = await fakeGitHub(context), errors = watchErrors(page);
  const save = async () => { await page.goto(MIX.replace('improvise/', '')); await page.getByRole('button', { name: 'לשמור במתכונים שלי' }).click(); await expect(page).toHaveURL(/#\/own-/); };
  await save();
  await expect.poll(() => gh.state.log.length).toBe(1);
  await expect(page.locator('.mix-bar')).toHaveCount(0);
  await save();
  await expect.poll(() => gh.state.log.length).toBe(2);
  const saved = [...gh.files.keys()].filter(f => f.includes('/own-')).map(f => gh.recipe(f));
  expect(saved.map(r => r.source.label).sort()).toEqual(['אלתור', 'אלתור 2']);
  await expect(page.getByRole('navigation', { name: /גרסאות של/ }).getByRole('link')).toHaveCount(2);
  await page.goto(`/#/edit/${saved[0].id}`);
  await expect(page.getByLabel('כמות: אורז', { exact: true }).or(page.getByLabel(/^כמות: אורז/)).first()).toBeVisible();
  expect(errors).toEqual([]);
});
