import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './checks';

const row = (page: Page, name: string) => page.locator('.aisle-row').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) });
const buying = (page: Page) => page.locator('.shopping-aisles');
const amountOf = async (page: Page, name: string) => Number((await row(page, name).locator('.aisle-amount').innerText()).replace(/[\u2066-\u2069]/g, ''));

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['wide', { width: 1440, height: 900 }]] as const)
  test.describe(name, () => {
    test.use({ viewport });

    test('from two recipes to the shop and back home', async ({ page, context }) => {
      const errors = watchErrors(page);
      // The first recipe, and then in another amount.
      await page.goto('/#/savta-challah');
      await page.locator('.shop-btn').first().click();
      const state = page.locator('.shop-state');
      await expect(state).toContainText('ברשימת הקניות');
      await page.getByRole('button', { name: 'יותר, רבע כמות' }).first().click();
      await state.getByRole('button', { name: /^לעדכן ל/ }).click();
      await expect(state.getByRole('link')).toContainText('פי');
      await expect(state.getByRole('button', { name: /^לעדכן/ })).toHaveCount(0);
      await page.getByRole('button', { name: 'פחות, רבע כמות' }).first().click();
      await state.getByRole('button', { name: 'לעדכן לכמות הרגילה' }).click();
      await page.goto('/#/shopping');
      const alone = await amountOf(page, 'ביצים');
      // The second one joins the same lines.
      await page.goto('/#/savta-orange-cake');
      await page.locator('.shop-btn').first().click();
      await state.getByRole('link').click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('רשימת קניות');
      expect(await amountOf(page, 'ביצים')).toBe(alone + 6);
      await expect(row(page, 'ביצים').locator('small')).toContainText('עוגת תפוזים בחושה');
      // Things of one's own, several at once.
      await page.getByRole('textbox', { name: 'להוסיף לרשימה' }).fill('נייר סופג, 2 בננות');
      await page.keyboard.press('Enter');
      await expect(buying(page).getByRole('button', { name: 'נייר סופג', exact: true })).toBeVisible();
      await expect(page.locator('.aisle').filter({ has: page.getByRole('heading', { name: 'ירקות ופירות' }) })).toContainText('2 בננות');
      await page.getByRole('button', { name: 'למחוק: 2 בננות' }).click();
      await expect(page.getByText('2 בננות')).toHaveCount(0);
      // What goes out by WhatsApp is the same list.
      const message = decodeURIComponent((await page.getByRole('link', { name: 'לשלוח בוואטסאפ' }).getAttribute('href'))!);
      expect(message).toContain('נייר סופג');
      expect(message.replace(/[\u2066-\u2069]/g, '')).toContain(`ביצים: ${alone + 6}`);
      // In the shop there may be no internet.
      await context.setOffline(true);
      await row(page, 'ביצים').click();
      await expect(page.locator('.aisle-done')).toContainText('ביצים');
      await expect(buying(page)).not.toContainText('ביצים\n');
      const left = await buying(page).locator('.aisle-row').count();
      await context.setOffline(false);
      await page.goto('/#/');
      await page.reload();
      await expect(page.getByRole('link', { name: `רשימת קניות, נשארו ${left}` })).toBeVisible();
      await page.getByRole('link', { name: /^רשימת קניות/ }).click();
      await expect(page.locator('.aisle-done')).toContainText('ביצים');
      // A tick by mistake.
      await row(page, 'ביצים').click();
      await expect(page.locator('.aisle-done')).toHaveCount(0);
      await row(page, 'ביצים').click();
      // The end: the eggs are at home, and the rest waits.
      await page.getByRole('button', { name: 'סיימתי לקנות' }).click();
      await page.getByRole('button', { name: 'להשאיר לפעם הבאה' }).click();
      await expect(page.locator('.sheet')).toHaveCount(0);
      await expect(page.locator('.aisle-row')).toHaveCount(left);
      await expect(page.locator('.shopping-recipes')).toHaveCount(0);
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('secret-recipe:stock')!))).toContain('eggs');
      await page.getByRole('button', { name: 'לרוקן את הרשימה' }).click();
      await page.keyboard.press('Escape');
      await expect(page.locator('.aisle-row')).toHaveCount(left);
      await page.getByRole('button', { name: 'לרוקן את הרשימה' }).click();
      await page.getByRole('button', { name: 'לרוקן הכול' }).click();
      await expect(page.locator('.shopping-empty')).toBeVisible();
      expect(errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
    });

    test('a list that is over can be brought back from the history', async ({ page }) => {
      const eggs = () => row(page, 'ביצים');
      await page.goto('/#/history/shopping');
      await expect(page.locator('.history')).toContainText('עוד אין רשימות קודמות');
      await page.goto('/#/savta-orange-cake');
      await page.locator('.shop-btn').first().click();
      await page.goto('/#/shopping');
      await page.getByRole('textbox', { name: 'להוסיף לרשימה' }).fill('נייר סופג');
      await page.keyboard.press('Enter');
      const before = await buying(page).locator('.aisle-name b').allInnerTexts();
      await eggs().click();
      await page.getByRole('button', { name: 'סיימתי לקנות' }).click();
      await page.getByRole('button', { name: 'להשאיר לפעם הבאה' }).click();
      // It is kept also after the app is closed, in its own part of the history.
      await page.goto('/#/history');
      await page.reload();
      await page.getByRole('link', { name: 'רשימת קניות' }).click();
      await expect(page.locator('.past-list')).toHaveCount(1);
      await expect(page.locator('.past-list')).toContainText('היום');
      await expect(page.locator('.past-list')).toContainText('עוגת תפוזים בחושה');
      // A recipe that is opened from here leads back here.
      await page.locator('.past-list .shopping-recipes a').click();
      await page.getByRole('link', { name: 'חזרה להיסטוריה' }).click();
      await page.getByRole('button', { name: /^לשחזר את הרשימה/ }).click();
      // Everything is to be bought again: also the eggs, which are at home by now, and nothing twice.
      await expect(eggs()).toBeVisible();
      expect(await buying(page).locator('.aisle-name b').allInnerTexts()).toEqual(before);
      await expect(page.locator('.aisle-done')).toHaveCount(0);
      await page.goto('/#/history');
      await expect(page.locator('.history .dish')).toHaveCount(1);
    });

    test('what is at home waits aside, and a recipe can be taken off', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('secret-recipe:stock', '["flour","oil"]'));
      await page.goto('/#/savta-orange-cake');
      await page.locator('.shop-btn').first().click();
      await page.goto('/#/shopping');
      const home = page.locator('.aisle-home');
      await expect(home).toContainText('קמח');
      await expect(buying(page)).not.toContainText('קמח');
      await page.getByRole('button', { name: 'חסר לי: קמח' }).click();
      await expect(home).not.toContainText('קמח');
      await expect(row(page, 'קמח')).toBeVisible();
      await page.getByRole('button', { name: 'להסיר מהרשימה: עוגת תפוזים בחושה' }).click();
      await expect(page.locator('.shopping-empty')).toBeVisible();
      await page.goto('/#/savta-orange-cake');
      await expect(page.locator('.shop-state')).toBeEmpty();
    });

    test('an improvised dish goes on the list too', async ({ page }) => {
      await page.goto('/#/improvise/mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soy--grain-rice');
      await page.locator('.mix-foot a').click();
      await page.locator('.shop-btn').first().click();
      await page.goto('/#/shopping');
      await expect(row(page, 'גמבות|גמבה')).toBeVisible();
      await expect(page.locator('.aisle-row').filter({ hasText: 'חזה עוף' })).toBeVisible();
    });
  });
