import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { ImportReply } from '../src/domain/import/found';
import { problems, settle, SIZES, watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

const CAPTION = `עוגיות טחינה של שבת 🍪
מצרכים (ל-20 עוגיות):
• כוס טחינה גולמית
• 200 גרם חמאה רכה
• 2 וחצי כוסות קמח
• 1/2 כוס סוכר
• מלח
אופן ההכנה:
1. מחממים תנור ל-170 מעלות.
2. מערבבים את החמאה, הסוכר והטחינה 3 דקות.
3. מוסיפים את הקמח והמלח.
4. אופים 12-15 דקות עד שהשוליים מזהיבים.
#עוגיות`;
const SHAKSHUKA: ImportReply = { found: { title: 'מתכון לשקשוקה - כך מכינים | אתר', servings: '2 מנות', minutes: 30, parts: [{ name: '', lines: ['300-400 גרם עגבניות', '4 ביצים', 'מלח'] }], steps: ['קוצצים את העגבניות.', 'מוסיפים 4 ביצים ומלח. מבשלים 7 דקות עד שהחלבון מתקשה.'] } };

/** Neither the sites nor Instagram are called: both are answered here. */
async function start(page: Page, context: BrowserContext, replies: Record<string, ImportReply> = {}) {
  const gh = await fakeGitHub(context);
  await allowEditing(context);
  await context.route('**/api/import?*', route => route.fulfill({ json: replies[new URL(route.request().url()).searchParams.get('url')!] ?? { problem: 'refused' } }));
  await context.route('https://www.instagram.com/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<p>פוסט</p>' }));
  await page.goto('/#/import');
  return gh;
}
const box = (page: Page) => page.getByRole('textbox');
const go = async (page: Page, text: string) => { await box(page).fill(text); await page.getByRole('button', { name: 'להמשיך' }).click(); };

test('a link fills the form, says what to look at, and is saved with its source', async ({ page, context }) => {
  const errors = watchErrors(page);
  const gh = await start(page, context, { 'https://www.mako.co.il/a': SHAKSHUKA });
  await page.goto('/#/new');
  await page.getByRole('link', { name: /לייבא מקישור/ }).click();
  await go(page, 'https://www.mako.co.il/a?utm_source=x');
  await expect(page.getByLabel('שם המתכון')).toHaveValue('שקשוקה');
  const checks = page.getByRole('region', { name: 'מה לבדוק' });
  await expect(checks).toContainText('היה כתוב 300-400 גרם, רשמתי 350');
  await expect(checks).toContainText('לא ידעתי לאיזו קטגוריה');
  await checks.getByRole('button', { name: /קטגוריה זה שייך/ }).click();
  await expect(page.getByLabel('קטגוריה')).toBeFocused();
  await expect(page.getByLabel('בקצר').nth(1)).toHaveValue('[ביצים] ו-[מלח]. מבשלים 7 דקות עד שהחלבון מתקשה.');
  await page.getByLabel('קטגוריה').selectOption('dairy');
  // Closing the app loses nothing, and the list of what to look at stays.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(checks).toContainText('350');
  await page.getByRole('button', { name: 'לשמור', exact: true }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await page.getByRole('button', { name: 'מקור המתכון' }).click();
  await expect(page.getByRole('link', { name: 'למתכון המקורי' })).toHaveAttribute('href', 'https://www.mako.co.il/a');
  await expect.poll(() => gh.state.log).toEqual(['Add recipe: שקשוקה']);
  // The same link again.
  await page.goto('/#/new');
  await expect(page.getByLabel('שם המתכון')).toHaveValue('');
  expect(errors).toEqual([]);
});

test('a site that refuses: the text is pasted instead, and the source is still known', async ({ page, context }) => {
  await start(page, context);
  await go(page, 'https://www.10dakot.co.il/x');
  await expect(page.getByText('האתר לא נותן לאפליקציות לקרוא ממנו')).toBeVisible();
  await expect(page.getByRole('link', { name: 'לפתוח את הדף' })).toHaveAttribute('href', 'https://www.10dakot.co.il/x');
  await go(page, 'סתם משהו');
  await expect(page.getByRole('alert')).toContainText('לא מצאתי כאן רשימת מצרכים');
  await go(page, CAPTION);
  await expect(page.getByLabel('שם המתכון')).toHaveValue('עוגיות טחינה של שבת');
  await expect(page.getByLabel('המקור')).toHaveValue('10 דקות');
});

test('an Instagram post is shown, and its text is pasted with one button', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, context);
  await page.evaluate(() => navigator.clipboard.writeText('https://www.instagram.com/reel/AbC123/?igsh=zz'));
  await page.getByRole('button', { name: 'להדביק' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://www.instagram.com/reel/AbC123/embed/captioned/');
  await expect(page.frameLocator('iframe').getByText('פוסט')).toBeVisible();
  await page.evaluate(t => navigator.clipboard.writeText(t), CAPTION);
  await page.getByRole('button', { name: 'להדביק' }).click();
  await expect(page.getByLabel('כמות: קמח', { exact: true })).toHaveValue('2½');
  await expect(page.getByLabel('המקור')).toHaveValue('אינסטגרם');
  await page.getByRole('button', { name: 'לשמור', exact: true }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await expect(page.locator('.title h1')).toHaveText('עוגיות טחינה של שבת');
});

test('what was already being written is not lost without asking', async ({ page, context }) => {
  await start(page, context);
  await page.goto('/#/new');
  await page.getByLabel('שם המתכון').fill('המרק שלי');
  await page.waitForTimeout(500);
  await page.goto('/#/import');
  page.once('dialog', d => { expect(d.message()).toContain('המרק שלי'); void d.dismiss(); });
  await go(page, CAPTION);
  await page.goto('/#/new');
  await expect(page.getByLabel('שם המתכון')).toHaveValue('המרק שלי');
});

test('only a device that may edit imports, and other sites may not use the reader', async ({ page }) => {
  await page.goto('/#/import');
  await expect(page.getByRole('heading', { name: 'עריכת מתכונים' })).toBeVisible();
  const reply = await page.request.get('/api/import?url=http://127.0.0.1/', { headers: { 'sec-fetch-site': 'same-origin' } });
  expect(await reply.json()).toEqual({ problem: 'address' });
  expect((await page.request.get('/api/import?url=https://a.com/', { headers: { 'sec-fetch-site': 'cross-site' } })).status()).toBe(403);
});

for (const [width, height] of SIZES)
  test(`importing at ${width}×${height}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    const look = async (name: string) => {
      await settle(page);
      found.push(...(await problems(page)).map(p => `${name}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}x${height}.png` });
    };
    await start(page, context);
    await look('import');
    await go(page, 'https://www.10dakot.co.il/x');
    await expect(page.getByText('האתר לא נותן')).toBeVisible();
    await box(page).fill('סתם');
    await page.getByRole('button', { name: 'להמשיך' }).click();
    await look('import-refused');
    await page.getByRole('button', { name: 'קישור אחר' }).click();
    await go(page, 'https://www.instagram.com/p/AbC123/');
    await expect(page.locator('iframe')).toBeVisible();
    await look('import-instagram');
    await go(page, CAPTION);
    await expect(page.getByRole('region', { name: 'מה לבדוק' })).toBeVisible();
    await look('import-form');
    await page.goto('/#/settings');
    await page.evaluate(() => localStorage.removeItem('secret-recipe:form:new'));
    await page.goto('/#/new');
    await look('import-new');
    expect(found).toEqual([]);
  });

test('a recipe that was brought from a text can be adapted, although nobody explained its steps', async ({ page, context }) => {
  const errors = watchErrors(page);
  await start(page, context);
  await go(page, `שניצל עוף של הבית
מצרכים (ל-4 מנות):
4 חזה עוף פרוס דק
2 ביצים
2 כוסות פירורי לחם
חצי כוס קמח
1 כפית מלח
1 כוס שמן לטיגון
אופן ההכנה:
1. טורפים את הביצים עם המלח.
2. טובלים את חזה העוף בקמח, בביצים ובפירורי הלחם.
3. מחממים את השמן לטיגון במחבת ומטגנים 3 דקות מכל צד.`);
  await page.getByLabel('קטגוריה').selectOption({ label: 'בשר ועוף' }).catch(() => {});
  if (!(await page.getByLabel(/זמן|דקות/).first().inputValue())) await page.getByLabel(/זמן|דקות/).first().fill('30');
  await page.getByRole('button', { name: 'לשמור', exact: true }).click();
  await expect(page).toHaveURL(/#\/own-/);
  await page.getByRole('button', { name: 'להתאים אלי' }).first().click();
  const sheet = page.locator('.fit-sheet');
  await sheet.getByRole('button', { name: /^טעם/ }).click();
  await expect(sheet.getByRole('button', { name: 'חריף יותר, הרבה', exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: /^תזונה/ }).click();
  await expect(sheet.getByRole('button', { name: 'פחות שומן, הרבה', exact: true })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^יותר ירקות/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});
