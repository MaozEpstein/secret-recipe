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
  await expect(title).toHaveText('מוקפץ עוף בסויה ודבש');
  await expect(page.locator('.mix-table > *')).toHaveCount(8); // chicken, peppers, carrots, soy, honey, garlic, cornflour, rice
  const vegetables = page.getByRole('region', { name: 'ירקות' });
  await vegetables.getByRole('button', { name: /^גזר/ }).click();
  await vegetables.getByRole('button', { name: /^פלפלים/ }).click();
  await expect(vegetables.getByRole('status')).toContainText('לפחות אחד');
  await vegetables.getByRole('button', { name: /^כרוב(?!ית)/ }).click();
  await expect(vegetables.getByRole('status')).toHaveCount(0);
  await page.getByRole('region', { name: 'הרוטב' }).getByRole('button', { name: /^לימון ושום/ }).click();
  await expect(title).toContainText('לימון');
  const chosen = await title.innerText();
  await page.getByRole('link', { name: 'למתכון' }).click();
  await expect(title).toHaveText(chosen);
  await page.goBack();
  await expect(title).toHaveText(chosen);
  await expect(vegetables.getByRole('button', { name: /^כרוב(?!ית)/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'הפתעה' }).click();
  await expect(title).not.toHaveText(chosen);
  await expect(page).toHaveTitle(new RegExp(`^${await title.innerText()} · `));
  await page.getByRole('button', { name: 'לחזור אחורה' }).click();
  await expect(title).toHaveText(chosen);
  expect(errors).toEqual([]);
});

test('meat takes the place of milk, and says so', async ({ page }) => {
  await page.goto('/#/improvise/mix-pasta--sauce-cream--veg-mushrooms');
  await expect(page.locator('.mix-hero')).toContainText('חלבי');
  await expect(page.getByText('בשר וחלב לא נבחרים יחד.').first()).toBeVisible();
  const meat = page.locator('.mix-options button').filter({ hasText: /^(בשר טחון|חזה עוף|עוף)/ }).first();
  await expect(meat).toContainText('במקום שמנת');
  await meat.click();
  await expect(page.locator('.mix-hero')).toContainText('בשרי');
  await expect(page.locator('.mix-said')).toContainText('יצא: שמנת');
  await page.getByRole('button', { name: 'לחזור אחורה' }).click();
  await expect(page.locator('.mix-hero')).toContainText('חלבי');
});

test('an improvised dish is cooked, and has help on the way', async ({ page }) => {
  await page.goto(MIX);
  await page.getByRole('link', { name: 'למתכון' }).click();
  await page.getByRole('link', { name: /מתחילים לבשל/ }).click();
  await page.locator('.cook-nav .main-btn').last().click();
  await page.getByRole('button', { name: 'משהו השתבש?' }).click();
  await page.getByText('יצא מלוח מדי').click();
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

test('saving another one makes a second version, and saving the same one opens it', async ({ page, context }) => {
  await allowEditing(context);
  const gh = await fakeGitHub(context), errors = watchErrors(page);
  const save = async (mix = MIX) => { await page.goto(mix.replace('improvise/', '')); await page.getByRole('button', { name: 'לשמור במתכונים שלי' }).click(); await expect(page).toHaveURL(/#\/own-/); };
  await save();
  await expect.poll(() => gh.state.log.length).toBe(1);
  await expect(page.locator('.mix-bar')).toHaveCount(0);
  const first = page.url();
  await save();
  await expect(page).toHaveURL(first);
  // The same name with other vegetables is another version.
  await save(MIX.replace('carrot', 'cabbage'));
  await expect.poll(() => gh.state.log.length).toBe(2);
  const saved = [...gh.files.keys()].filter(f => f.includes('/own-')).map(f => gh.recipe(f));
  expect(saved.map(r => r.source.label).sort()).toEqual(['אלתור בשרי', 'אלתור בשרי 2']);
  await expect(page.getByRole('navigation', { name: /גרסאות של/ }).getByRole('link')).toHaveCount(2);
  await page.goto(`/#/edit/${saved[0].id}`);
  await expect(page.getByLabel('כמות: אורז', { exact: true }).or(page.getByLabel(/^כמות: אורז/)).first()).toBeVisible();
  expect(errors).toEqual([]);
});

const SHELVES = ['oil', 'salt', 'blackpepper', 'water', 'chickenbreast', 'eggs', 'onion', 'carrot', 'potato', 'zucchini', 'pepper', 'tomato', 'rice', 'pasta', 'oliveoil', 'soy', 'honey', 'garlic', 'lemon', 'crushedtomatoes', 'yellowcheese', 'cottage', 'flour'];
const stocked = (page: Page) => page.addInitScript(ids => { if (!localStorage.getItem('secret-recipe:stock')) localStorage.setItem('secret-recipe:stock', JSON.stringify(ids)); }, SHELVES);

test('what matters today changes the ideas, and what somebody does not eat is remembered', async ({ page }) => {
  const errors = watchErrors(page);
  await stocked(page);
  await page.goto('/#/pantry/ideas');
  const today = page.locator('.tonight'), cards = page.locator('.mixes a');
  await today.locator('summary').click();
  await today.getByRole('region', { name: 'לגמור קודם' }).getByRole('button', { name: 'קישוא', exact: true }).click();
  await expect(cards.first()).toContainText('מתוך מה שדחוף');
  await today.getByRole('button', { name: 'עד חצי שעה' }).click();
  await expect(page.getByText(/^לא מתאים להיום: .*עוגה/)).toBeVisible();
  await expect(cards.filter({ hasText: 'שעה' })).toHaveCount(0);
  expect(await cards.count()).toBeGreaterThan(0);
  await today.getByRole('button', { name: 'בלי ביצים' }).click();
  await expect(today.locator('summary')).toContainText('קודם קישוא · עד חצי שעה · בלי ביצים');
  await expect(cards.filter({ hasText: 'ביצים' })).toHaveCount(0);
  expect(await cards.count()).toBeGreaterThan(0);
  await page.reload();
  await expect(today.locator('summary')).toContainText('בלי ביצים');
  await expect(today.locator('summary')).not.toContainText('חצי שעה');
  await page.getByRole('button', { name: 'תפתיעו אותי' }).click();
  await expect(page).toHaveURL(/#\/improvise\/mix-/);
  await expect(page.locator('.mix-options button').filter({ hasText: 'יש בו ביצים' }).or(page.locator('.mix-missing')).first()).toBeVisible();
  await page.goto('/#/improvise/mix-eggpan--veg-tomato-onion');
  await expect(page.locator('.mix-against')).toContainText('ביצים');
  expect(errors).toEqual([]);
});

test('for how many is chosen before the recipe, and stays', async ({ page }) => {
  await page.goto(MIX);
  const people = page.getByRole('group', { name: 'לכמה אנשים' });
  await people.getByRole('button', { name: 'יותר' }).click();
  await people.getByRole('button', { name: 'יותר' }).click();
  await expect(people).toContainText('6 מנות');
  await page.getByRole('link', { name: 'למתכון' }).click();
  await expect(page.locator('.facts')).toContainText('6 מנות');
  await page.goBack();
  await expect(people).toContainText('6 מנות');
  await page.goto('/#/');
  await page.locator('.search-field input').fill('מוקפץ ל-8');
  await expect(page.locator('#mix-title')).toContainText('ל-8');
  await page.locator('.instead .mixes a').first().click();
  await expect(people).toContainText('8 מנות');
});

test('an ingredient that ran out is changed for another inside the dish', async ({ page }) => {
  await stocked(page);
  await page.goto(MIX.replace('improvise/', ''));
  await page.getByRole('button', { name: 'מצרכים', exact: true }).click();
  await page.locator('.item').filter({ hasText: 'גזר' }).first().dblclick();
  const real = page.getByRole('region', { name: 'להחליף באלתור' });
  await expect(real).toContainText('יש בבית');
  await real.getByRole('button', { name: /^קישואים/ }).click();
  await expect(page).toHaveURL(/zucchini/);
  await expect(page.locator('.sub-sheet')).toHaveCount(0);
  await expect(page.locator('.item').filter({ hasText: 'קישוא' }).first()).toBeVisible();
  await expect(page.locator('.item').filter({ hasText: 'גזר' })).toHaveCount(0);
});

test('an address that picked something up on the way still opens, and one that leads nowhere says so', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${MIX}/?fbclid=abc`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('מוקפץ עוף');
  await page.goto('/#/improvise/challah');
  await expect(page.locator('h1').first()).toBeVisible();
  await page.goto('/#/no-such-recipe');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('המתכון הזה כבר לא נמצא כאן');
  await page.getByRole('link', { name: 'חזרה למתכונים' }).click();
  await expect(page.locator('.search-field')).toBeVisible();
  expect(errors).toEqual([]);
});

const search = async (page: Page, text: string) => { await page.goto('/#/'); await page.locator('.search-field input').first().fill(text); };
const chosen = (page: Page, name: RegExp) => page.locator('.mix-options button[aria-pressed=true]').filter({ hasText: name });

test('an allergy that was typed goes on to the dish, through every surprise, and can be kept for good', async ({ page }) => {
  await stocked(page);
  await search(page, 'מוקפץ, אלרגי לסויה');
  await page.locator('.mixes a').first().click();
  await expect(page.locator('.mix-spoken')).toContainText('בלי סויה');
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'הפתעה' }).click();
    await expect(page.locator('.mix-against')).toHaveCount(0);
    await expect(chosen(page, /סויה|טופו/)).toHaveCount(0);
  }
  // A phone that closed the app in the middle still knows.
  await page.reload();
  await expect(page.locator('.mix-spoken')).toContainText('בלי סויה');
  await page.getByRole('button', { name: 'לזכור תמיד' }).click();
  await expect(page.locator('.mix-spoken')).toHaveCount(0);
  await page.goto('/#/pantry/ideas');
  await expect(page.locator('.tonight summary')).toContainText('בלי סויה');
  // Clearing the evening does not clear an allergy.
  await page.locator('.tonight summary').click();
  await page.getByRole('button', { name: 'עד חצי שעה' }).click();
  await page.getByRole('button', { name: 'לנקות את של היום' }).click();
  await expect(page.locator('.tonight summary')).not.toContainText('חצי שעה');
  await expect(page.locator('.tonight summary')).toContainText('בלי סויה');
});

test('an allergy to something that has no button goes on to the dish as well', async ({ page }) => {
  await stocked(page);
  await search(page, 'פסטה אלרגי לעגבניות');
  await page.locator('.mixes a').first().click();
  await expect(page.locator('.mix-spoken')).toHaveText('לפי החיפוש: בלי עגבניות. לזכור תמיד');
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'הפתעה' }).click();
    await expect(page.locator('.mix-against')).toHaveCount(0);
    await expect(chosen(page, /עגבני/)).toHaveCount(0);
  }
  await expect(page.locator('.mix-options button').filter({ hasText: 'יש בו עגבניות' }).first()).toBeDisabled();
  // Another dish that has it says who asked.
  await page.goto('/#/mix-pasta--sauce-tomato--veg-zucchini');
  await expect(page.getByText('ובחיפוש ביקשת בלי')).toBeVisible();
  // From the home screen to the shelves and the ideas it is not lost either.
  await search(page, 'אלרגי לביצים');
  await page.locator('.home-pantry').click();
  await page.goto('/#/pantry/ideas');
  await expect(page.locator('.tonight summary')).toContainText('בלי ביצים');
  // Remembered for good, it moves to the settings, and another search does not cancel it.
  await search(page, 'פסטה אלרגי לעגבניות');
  await page.locator('.mixes a').first().click();
  await page.getByRole('button', { name: 'לזכור תמיד' }).click();
  await expect(page.locator('.mix-spoken')).toHaveCount(0);
  await search(page, 'קציצות');
  await page.goto('/#/settings');
  await expect(page.locator('.eating-own')).toHaveText(['בלי עגבניות']);
});

test('a sentence that may be a refusal is asked about, and one press leaves the food out', async ({ page }) => {
  await search(page, 'קציצות, יש לו תגובה לביצים');
  await expect(page.locator('.asked-doubt')).toContainText('חיפשתי עם ביצים. התכוונת בלי?');
  await page.locator('.asked-doubt').getByRole('button', { name: 'בלי ביצים' }).click();
  await expect(page.locator('.asked-doubt')).toHaveCount(0);
  await expect(page.locator('.asked')).toContainText('בלי ביצים');
  await page.locator('.mixes a').first().click();
  await expect(page.locator('.mix-spoken')).toContainText('בלי ביצים');
});

test('another search forgets what the last one refused', async ({ page }) => {
  await search(page, 'קציצות אלרגי לדגים');
  await page.locator('.mixes a').first().click();
  await expect(page.locator('.mix-spoken')).toContainText('בלי דגים');
  await search(page, 'קציצות');
  await page.locator('.mixes a').first().click();
  await expect(page.locator('.mix-name, #mix-name')).toBeVisible();
  await expect(page.locator('.mix-spoken')).toHaveCount(0);
});

test('a surprise keeps what has to be used up, and what was asked for', async ({ page }) => {
  await stocked(page);
  await page.goto('/#/pantry/ideas');
  await page.locator('.tonight summary').click();
  await page.getByRole('region', { name: 'לגמור קודם' }).getByRole('button', { name: 'קישוא', exact: true }).click();
  await page.locator('.mixes li').filter({ hasText: 'דחוף' }).first().locator('a').click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'הפתעה' }).click();
    const said = await page.locator('.mix-said [role=status]').innerText();
    if (!/הפעם בלי|אין כאן|לא נמצא/.test(said)) await expect(chosen(page, /קישוא/)).toHaveCount(1);
  }
});

test('cooking leads back to the recipe, and the browser’s back button then leaves it', async ({ page }) => {
  await page.goto('/#/');
  await page.goto('/#/lemon-cake');
  await page.locator('.cook-link').click();
  await expect(page.locator('.cook')).toBeVisible();
  await page.locator('.cook a').first().click();
  await expect(page.locator('.title h1')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
});

test('"for 8" opens for eight, whatever was before', async ({ page }) => {
  await search(page, 'לשון ל-16');
  await page.locator('.dish-main').first().click();
  await expect(page.getByText('16 מנות').first()).toBeVisible();
  await search(page, 'לשון ל-8');
  await page.locator('.dish-main').first().click();
  await expect(page.getByText('8 מנות').first()).toBeVisible();
});
