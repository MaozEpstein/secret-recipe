import { expect, test, type Browser, type Page } from '@playwright/test';
import { problems, settle, SIZES } from './checks';
import { allowEditing, fakeGitHub, privateRepository, sharedStores } from './github';

const GOULASH = 'savta-beef-goulash';
type Home = ReturnType<typeof privateRepository>;
const heart = (page: Page) => page.locator('.topbar-heart');
const press = (page: Page) => page.getByRole('button', { name: 'לסנכרן את המכשיר הזה' }).click();
const isJoined = (page: Page) => expect(page.getByText('המכשיר הזה מסונכרן עם האחרים')).toBeVisible();
/** The app is put away, or taken out again. */
const turn = (page: Page, to: 'hidden' | 'visible') => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, to);
/** A device that has a key, and by default takes part already. With `joined: false` it was asked to stay out. */
async function device(browser: Browser, home: Home, { joined = true, viewport = { width: 390, height: 844 } } = {}) {
  const context = await browser.newContext({ viewport, locale: 'he-IL', serviceWorkers: 'block' });
  const gh = await fakeGitHub(context, { home });
  await allowEditing(context, { joins: joined });
  const page = await context.newPage();
  await page.goto('/#/settings');
  if (joined) await isJoined(page);
  return { page, gh, context };
}
const write = async (page: Page, text: string) => { await page.goto('/#/shopping'); await page.getByRole('textbox').fill(text); await page.getByRole('textbox').press('Enter'); await expect(page.getByText(text, { exact: true })).toBeVisible(); };

test('what stands in the way of the first time is explained', async ({ browser }) => {
  const home = { ...privateRepository(), is: 'missing' as Home['is'] }, { page, gh, context } = await device(browser, home, { joined: false });
  const alert = page.getByRole('alert');
  const link = page.getByRole('link', { name: 'פותחים מאגר פרטי בגיטהאב' });
  expect(await link.getAttribute('href')).toContain('visibility=private');
  await press(page); await expect(alert).toContainText('לא מצאתי את המאגר הפרטי');
  home.is = 'public'; await press(page); await expect(alert).toContainText('פתוח לכולם');
  home.is = 'private'; gh.state.mode = 'readonly'; await press(page); await expect(alert).toContainText('Read and write');
  gh.state.mode = 'offline'; await press(page); await expect(alert).toContainText('אין חיבור');
  gh.state.mode = 'expired'; await press(page); await expect(alert).toContainText('המפתח לא תקף');
  expect(home.text).toBeNull();
  gh.state.mode = 'ok'; await press(page); await isJoined(page);
  await expect(page.getByText('עודכן עכשיו')).toBeVisible();
  await context.close();
});

test('a heart and a shopping list go from one device to the other, and off again', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home), computer = await device(browser, home, { viewport: { width: 1440, height: 900 } });
  await phone.page.goto(`/#/${GOULASH}`); await heart(phone.page).click();
  await expect.poll(() => sharedStores(home).loved).toEqual([GOULASH]);
  await computer.page.goto(`/#/${GOULASH}`);
  await expect(heart(computer.page)).toHaveAttribute('aria-pressed', 'false');
  await turn(computer.page, 'visible');
  await expect(heart(computer.page)).toHaveAttribute('aria-pressed', 'true');

  // Two people write on the same list at the same time, to the millisecond.
  for (const { page } of [phone, computer]) await page.evaluate(() => { const real = Date.now, now = 1_800_000_000_000; Date.now = () => now; Object.assign(window, { realTime: () => { Date.now = real; } }); });
  await Promise.all([write(phone.page, 'נרות'), write(computer.page, 'מפיות')]);
  for (const { page } of [phone, computer]) await page.evaluate(() => (window as unknown as { realTime(): void }).realTime());
  await expect.poll(() => sharedStores(home).shopping?.own.length).toBe(2);
  for (const { page } of [phone, computer]) { await turn(page, 'visible'); for (const text of ['נרות', 'מפיות']) await expect(page.getByText(text, { exact: true })).toBeVisible(); }

  // Taken off on the computer, it leaves the phone as well and does not come back.
  await computer.page.goto(`/#/${GOULASH}`); await heart(computer.page).click();
  await expect.poll(() => sharedStores(home).loved).toEqual([]);
  await phone.page.goto(`/#/${GOULASH}`); await turn(phone.page, 'visible');
  await expect(heart(phone.page)).toHaveAttribute('aria-pressed', 'false');
  await phone.page.reload(); await expect(heart(phone.page)).toHaveAttribute('aria-pressed', 'false');
  await phone.context.close(); await computer.context.close();
});

test('a key from before there was anything to share is enough: what is written on the phone is on the computer', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home), computer = await device(browser, home, { viewport: { width: 1440, height: 900 } });
  await computer.page.goto('/#/shopping');
  await write(phone.page, 'בננה');
  await expect.poll(() => sharedStores(home).shopping?.own.length).toBe(1);
  await computer.page.reload(); await expect(computer.page.getByText('בננה', { exact: true })).toBeVisible();
  await phone.context.close(); await computer.context.close();
});

test('a key that may not see the private repository: the list says that it is only here', async ({ browser }) => {
  const home = { ...privateRepository(), is: 'missing' as Home['is'] }, context = await browser.newContext({ viewport: { width: 320, height: 568 }, locale: 'he-IL', serviceWorkers: 'block' }), page = await context.newPage();
  await fakeGitHub(context, { home }); await allowEditing(context, { joins: true });
  await write(page, 'בננה');
  await expect(page.getByText('הרשימה הזו רק במכשיר הזה.')).toBeVisible();
  expect(await problems(page)).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/shopping-alone.png` });
  await page.getByRole('link', { name: 'למה?' }).click();
  await expect(page.getByRole('alert')).toContainText('לא מצאתי את המאגר הפרטי');
  // It was allowed in the meantime, and the app is opened again.
  home.is = 'private'; await page.reload(); await isJoined(page);
  await expect.poll(() => sharedStores(home).shopping?.own.length).toBe(1);
  await page.goto('/#/shopping'); await expect(page.getByText('הרשימה הזו רק במכשיר הזה.')).toHaveCount(0);
  await context.close();
});

test('what was marked before joining is kept, and allergies reach every device', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home, { joined: false }), computer = await device(browser, home, { joined: false });
  await phone.page.getByRole('button', { name: 'בלי אגוזים' }).click(); await computer.page.getByRole('button', { name: 'בלי ביצים' }).click();
  await press(phone.page); await isJoined(phone.page); await press(computer.page); await isJoined(computer.page);
  await turn(phone.page, 'visible');
  for (const { page } of [phone, computer]) for (const name of ['בלי אגוזים', 'בלי ביצים']) await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await expect(phone.page.getByText('הבחירה נשמרת בכל המכשירים שלך')).toBeVisible();
  await phone.context.close(); await computer.context.close();
});

test('without a connection everything works, and it is joined later', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home), computer = await device(browser, home);
  phone.gh.state.mode = 'offline';
  await write(phone.page, 'נרות'); await write(computer.page, 'מפיות');
  await expect.poll(() => sharedStores(home).shopping?.own.length).toBe(1);
  await phone.page.goto('/#/settings'); await phone.page.getByRole('button', { name: 'לסנכרן עכשיו' }).click();
  await expect(phone.page.getByText('אין חיבור. מה שמסמנים כאן יישלח כשהוא יחזור.')).toBeVisible();
  // The app was closed in the meantime.
  await phone.page.goto('/#/shopping'); await phone.page.reload();
  phone.gh.state.mode = 'ok'; await phone.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(phone.page.getByText('מפיות', { exact: true })).toBeVisible();
  await expect.poll(() => sharedStores(home).shopping.own.map((o: { text: string }) => o.text).sort()).toEqual(['מפיות', 'נרות'].sort());
  await phone.context.close(); await computer.context.close();
});

test('a mark goes out also when the app is put away at once, and when the answer is lost', async ({ browser }) => {
  const home = privateRepository(), { page, gh, context } = await device(browser, home);
  await page.goto(`/#/${GOULASH}`); await heart(page).click(); await turn(page, 'hidden');
  await expect.poll(() => sharedStores(home).loved, { timeout: 1500 }).toEqual([GOULASH]);
  await turn(page, 'visible');
  gh.state.mode = 'lost-answer'; await heart(page).click();
  await expect.poll(() => sharedStores(home).loved).toEqual([]);
  await heart(page).click(); await turn(page, 'visible');
  await expect.poll(() => sharedStores(home).loved).toEqual([GOULASH]);
  await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await context.close();
});

test('a new device joins when it gets its key', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home);
  await phone.page.goto(`/#/${GOULASH}`); await heart(phone.page).click(); await expect.poll(() => sharedStores(home).loved).toEqual([GOULASH]);
  const context = await browser.newContext({ locale: 'he-IL', serviceWorkers: 'block' }), page = await context.newPage();
  await fakeGitHub(context, { home });
  await page.goto('/#/settings');
  await expect(page.getByText('מחברים קודם מפתח')).toBeVisible();
  await page.getByLabel('המפתח האישי').fill('good-key'); await page.getByRole('button', { name: 'לחבר' }).click();
  await isJoined(page);
  await page.goto(`/#/${GOULASH}`); await expect(heart(page)).toHaveAttribute('aria-pressed', 'true');
  await context.close(); await phone.context.close();
});

test('a key that is over is said on the home screen, and a new one goes on from there', async ({ browser }) => {
  const home = privateRepository(), { page, gh, context } = await device(browser, home);
  gh.state.mode = 'expired'; await write(page, 'נרות');
  await page.goto('/#/');
  await page.getByRole('link', { name: 'הרשימות לא מגיעות לשאר המכשירים' }).click();
  await expect(page.getByRole('alert')).toContainText('המפתח לא תקף');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sync-expired.png`, fullPage: true });
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: 'לנתק את המכשיר הזה' }).click();
  gh.state.mode = 'ok';
  await page.getByLabel('המפתח האישי').fill('good-key'); await page.getByRole('button', { name: 'לחבר', exact: true }).click();
  await expect.poll(() => sharedStores(home).shopping?.own.length).toBe(1);
  await isJoined(page);
  // Stopping leaves everything where it is, and sends nothing more.
  await page.getByRole('button', { name: 'להפסיק לסנכרן את המכשיר הזה' }).click();
  await expect(page.getByRole('button', { name: 'לסנכרן את המכשיר הזה' })).toBeVisible();
  const { writes } = home;
  await write(page, 'מפיות'); await expect(page.getByText('נרות', { exact: true })).toBeVisible();
  await page.waitForTimeout(3000); expect(home.writes).toBe(writes);
  await context.close();
});

for (const [width, height] of SIZES) test(`the settings of the devices fit ${width}×${height}`, async ({ browser }) => {
  const home = { ...privateRepository(), is: 'missing' as Home['is'] }, { page, gh, context } = await device(browser, home, { joined: false, viewport: { width, height } }), found: string[] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async (what: string) => {
    await page.locator('.settings section').last().scrollIntoViewIfNeeded(); await settle(page);
    found.push(...(await problems(page)).map(p => `${what}: ${p}`));
    if (process.env.SHOTS) await page.locator('.settings section').last().screenshot({ path: `${process.env.SHOTS}/sync-${what}-${width}x${height}.png` });
  };
  await press(page); await expect(page.getByRole('alert')).toBeVisible(); await check('missing');
  home.is = 'private'; await press(page); await isJoined(page); await check('joined');
  gh.state.mode = 'expired'; await page.getByRole('button', { name: 'לסנכרן עכשיו' }).click(); await expect(page.getByRole('alert')).toBeVisible(); await check('expired');
  await context.close();
  expect(found).toEqual([]);
});
