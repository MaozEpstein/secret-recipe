import { readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

/** How many recipes the app is built with. */
const BOOK = ['src/data/recipes', 'src/test/recipes'].flatMap(d => readdirSync(d)).filter(f => f.endsWith('.json')).length;
const CAKE = 'src/test/recipes/lemon-cake.json';
const ownFile = (gh: { files: Map<string, string> }) => [...gh.files.keys()].find(f => f.includes('/own-'))!;
const waiting = (page: Page) => page.getByRole('link', { name: /לשליחה|בדרך|לא תקף|לבחור גרסה/ });
/** Makes a recipe of one's own out of a sample, and stays on it. */
async function makeOwn(page: Page, label = 'שלי') {
  await page.goto('/#/edit/lemon-cake');
  await page.getByLabel('כמות: סוכר', { exact: true }).fill('½');
  await page.getByRole('button', { name: 'לשמור כמתכון שלי' }).click();
  await page.getByLabel('שם הגרסה').fill(label);
  await page.getByRole('dialog').getByRole('button', { name: 'לשמור' }).click();
  await expect(page).toHaveURL(/#\/own-/);
}

test('a device without a key only reads', async ({ page }) => {
  await page.goto('/#/lemon-cake');
  await expect(page.getByRole('button', { name: 'מקור המתכון' })).toBeVisible();
  await expect(page.getByRole('link', { name: /לערוך|עריכת/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'הערה לפעם הבאה' })).toHaveCount(0);
  await page.goto('/#/edit/lemon-cake');
  await expect(page.getByRole('heading', { name: 'עריכת מתכונים' })).toBeVisible();
});

test('connecting explains what is wrong with a key, and keeps a good one', async ({ page, context }) => {
  const gh = await fakeGitHub(context);
  await page.goto('/#/settings');
  const connect = async (key: string) => { await page.getByLabel('המפתח האישי').fill(key); await page.getByRole('button', { name: 'לחבר' }).click(); };
  await connect('wrong');
  await expect(page.getByRole('alert')).toContainText('לא מכיר את המפתח');
  gh.state.mode = 'readonly'; await connect(gh.key);
  await expect(page.getByRole('alert')).toContainText('אין לו הרשאה');
  gh.state.mode = 'offline'; await connect(gh.key);
  await expect(page.getByRole('alert')).toContainText('חיבור לאינטרנט');
  gh.state.mode = 'ok'; await connect(` ${gh.key} `);
  await expect(page.getByText('המכשיר הזה מחובר')).toBeVisible();
  await page.getByRole('link', { name: 'חזרה למתכונים' }).click();
  await expect(page.getByRole('link', { name: 'מתכון חדש' })).toBeVisible();
});

test.describe('with a key', () => {
  test.beforeEach(({ context }) => allowEditing(context));

  test('a sample is saved as a recipe of one\'s own, and the sample stays', async ({ page, context }) => {
    const errors = watchErrors(page);
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await expect(page.getByRole('navigation', { name: /גרסאות של/ }).getByRole('link')).toHaveText(['שלי', /.+/]);
    await expect.poll(() => gh.state.log).toEqual(['Add recipe: עוגת לימון בחושה']);
    const saved = gh.recipe(ownFile(gh));
    expect(saved.parts[0].ingredients.find((i: { id: string }) => i.id === 'sugar').amount).toBe(0.5);
    expect(saved).not.toHaveProperty('isSample');
    expect(gh.files.has(CAKE)).toBe(false);
    // Still there after the app is opened again, before the change is published.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('עוגת לימון בחושה');
    await expect(page.getByText('½ כוס').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('editing one\'s own recipe, a step text included', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await expect.poll(() => gh.state.log.length).toBe(1);
    await page.getByRole('link', { name: 'עריכת המתכון' }).click();
    await page.getByLabel('שם המתכון').fill('עוגת לימון של שבת');
    const step = page.getByRole('listitem').filter({ has: page.getByLabel('שלב 2: מה עושים, במילה אחת') });
    const short = step.getByLabel('בקצר');
    await short.fill('ביצים וסוכר, עד שבהיר');
    await step.getByRole('button', { name: 'ביצים' }).click();
    await step.getByRole('button', { name: 'סוכר', exact: true }).click();
    await expect(short).toHaveValue('[ביצים] ו-[סוכר], עד שבהיר');
    // One press of backspace removes a whole label; the ingredient is then offered again.
    await short.press('Backspace');
    await expect(short).toHaveValue('[ביצים] ו-, עד שבהיר');
    await step.getByRole('button', { name: 'סוכר', exact: true }).click();
    await expect(short).toHaveValue('[ביצים] ו-[סוכר], עד שבהיר');
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('עוגת לימון של שבת');
    await expect(page.locator('.step-text', { hasText: 'עד שבהיר' })).toHaveText('3 ביצים ו-½ כוס סוכר, עד שבהיר');
    await expect.poll(() => gh.state.log).toEqual(['Add recipe: עוגת לימון בחושה', 'Edit recipe: עוגת לימון של שבת']);
    expect(gh.recipe(ownFile(gh)).steps[1].short).toBe('{eggs} ו-{sugar}, עד שבהיר');
  });

  test('notes are written and removed on the recipe itself', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
    await page.getByLabel('הערה לפעם הבאה').fill('פחות סוכר');
    await page.getByRole('button', { name: 'לשמור' }).click();
    await expect(page.getByRole('heading', { name: 'לפעם הבאה' })).toBeVisible();
    await expect.poll(() => gh.files.size && gh.recipe(ownFile(gh)).notes?.[0].text).toBe('פחות סוכר');
    page.once('dialog', d => d.accept());
    await page.getByRole('button', { name: /למחוק את ההערה/ }).click();
    await expect(page.getByText('פחות סוכר')).toHaveCount(0);
    await expect.poll(() => gh.recipe(ownFile(gh)).notes).toBeUndefined();
  });

  test('a recipe from scratch', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await page.goto('/#/category/salads');
    await page.getByRole('link', { name: 'מתכון חדש' }).click();
    await page.getByLabel('שם המתכון').fill('סלט אבוקדו');
    // What is missing is said in words, and leads to its field.
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('לא נבחר בשרי, חלבי או פרווה (ועוד 3)');
    await expect(page.getByLabel('כשרות')).toBeFocused();
    await page.getByLabel('כשרות').selectOption('פרווה');
    await page.getByLabel('זמן, בדקות').fill('10');
    await page.getByLabel('שם המצרך').first().fill('עגבניות');
    await page.getByLabel('כמות: עגבניות').fill('2');
    await page.getByLabel('יחידה: עגבניות').selectOption('יחידה');
    await page.getByLabel(/שלב 1: מה עושים/).fill('חותכים');
    await page.getByLabel('בקצר').fill('עגבניות לקוביות');
    await page.getByRole('button', { name: 'עגבניות', exact: true }).click();
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('סלט אבוקדו');
    await expect(page.getByText('חסר פירוט')).toBeVisible();
    await expect(page.getByText('2 עגבניות')).toBeVisible();
    await expect.poll(() => gh.state.log).toEqual(['Add recipe: סלט אבוקדו']);
    await page.goBack();
    await expect(page.getByRole('link', { name: /סלט אבוקדו/ })).toBeVisible();
  });

  test('a closed app loses nothing that was typed', async ({ page, context }) => {
    await fakeGitHub(context);
    await page.goto('/#/new');
    await page.getByLabel('שם המתכון').fill('עוגיות טחינה');
    await page.waitForTimeout(450);
    await page.reload();
    await expect(page.getByLabel('שם המתכון')).toHaveValue('עוגיות טחינה');
    await page.getByRole('button', { name: 'להתחיל מחדש' }).click();
    await expect(page.getByLabel('שם המתכון')).toHaveValue('');
  });

  test('without a connection the change waits, and goes out when it returns', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    gh.state.mode = 'offline';
    await makeOwn(page);
    await page.goto('/#/');
    await expect(waiting(page)).toHaveText('שינוי אחד ממתין לשליחה');
    await page.reload();
    await expect(waiting(page)).toHaveText('שינוי אחד ממתין לשליחה');
    gh.state.mode = 'ok';
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(waiting(page)).toHaveCount(0);
    expect(gh.state.log).toHaveLength(1);
  });

  test('an answer that was lost does not create the recipe twice', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    gh.state.mode = 'lost-answer';
    await makeOwn(page);
    await expect.poll(() => gh.state.log.length).toBe(1);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: 'לשלוח עכשיו' }).click();
    await expect(page.getByText(/נשמר\. יופיע/)).toBeVisible();
    expect(gh.state.log).toHaveLength(1);
  });

  test('an expired key is explained, and nothing is lost', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    gh.state.mode = 'expired';
    await makeOwn(page);
    await page.goto('/#/');
    await expect(waiting(page)).toHaveText('המפתח לא תקף. שינוי אחד שמור במכשיר');
    await waiting(page).click();
    page.once('dialog', d => d.accept());
    await page.getByRole('button', { name: 'לנתק את המכשיר הזה' }).click();
    gh.state.mode = 'ok';
    await page.getByLabel('המפתח האישי').fill(gh.key);
    await page.getByRole('button', { name: 'לחבר' }).click();
    await expect.poll(() => gh.state.log.length).toBe(1);
  });

  test('the same recipe changed on two devices: notes are joined, other changes are chosen', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await expect.poll(() => gh.state.log.length).toBe(1);
    const file = ownFile(gh);
    const note = async (text: string) => { await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click(); await page.getByLabel('הערה לפעם הבאה').fill(text); await page.getByRole('button', { name: 'לשמור' }).click(); };
    gh.change(file, r => { r.title = 'שם מהטלפון'; });
    await note('מהמחשב');
    await expect.poll(() => { const r = gh.recipe(file); return [r.title, r.notes?.[0].text]; }).toEqual(['שם מהטלפון', 'מהמחשב']);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('שם מהטלפון');

    await page.getByRole('link', { name: 'עריכת המתכון' }).click();
    await page.getByLabel('שם המתכון').fill('שם מהמחשב');
    gh.change(file, r => { r.title = 'שם אחר מהטלפון'; });
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await page.goto('/#/');
    await waiting(page).click();
    await expect(page.getByText('שם אחר מהטלפון')).toBeVisible();
    expect(gh.recipe(file).title).toBe('שם אחר מהטלפון');
    await page.getByRole('button', { name: 'את שלי, מהמכשיר הזה' }).click();
    await expect.poll(() => gh.recipe(file).title).toBe('שם מהמחשב');
  });

  test('a form that was open while the recipe changed in another window loses neither', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await expect.poll(() => gh.state.log.length).toBe(1);
    await page.getByRole('link', { name: 'עריכת המתכון' }).click();
    await page.getByLabel('שם המתכון').fill('שם חדש');
    const other = await context.newPage();
    await other.goto(page.url().replace('edit/', ''));
    await other.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
    await other.getByLabel('הערה לפעם הבאה').fill('פחות סוכר');
    await other.getByRole('button', { name: 'לשמור' }).click();
    await expect.poll(() => gh.recipe(ownFile(gh)).notes?.[0]?.text).toBe('פחות סוכר');
    // Even when the form itself was closed in the middle and came back.
    await page.waitForTimeout(450);
    await page.reload();
    await expect(page.getByLabel('שם המתכון')).toHaveValue('שם חדש');
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await expect.poll(() => { const r = gh.recipe(ownFile(gh)); return [r.title, r.notes?.[0]?.text]; }).toEqual(['שם חדש', 'פחות סוכר']);
  });

  test('deleting asks first, and removes only that recipe', async ({ page, context }) => {
    const gh = await fakeGitHub(context);
    await makeOwn(page);
    await expect.poll(() => gh.state.log.length).toBe(1);
    const file = ownFile(gh);
    await page.getByRole('link', { name: 'עריכת המתכון' }).click();
    page.once('dialog', d => d.dismiss());
    await page.getByRole('button', { name: 'למחוק את המתכון' }).click();
    await expect(page.getByLabel('שם המתכון')).toBeVisible();
    page.once('dialog', d => d.accept());
    await page.getByRole('button', { name: 'למחוק את המתכון' }).click();
    await expect(page.getByText(`${BOOK} מתכונים`)).toBeVisible();
    await expect.poll(() => gh.recipe(file)).toBeNull();
  });
});
