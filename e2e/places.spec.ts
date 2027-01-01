import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './checks';
import { allowEditing } from './github';

/* Where the keyboard is after something closed, and what was being written when the app was closed. */

test('a window that closes gives the place back', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/savta-challah');
  for (const name of ['ייצוא', 'להתאים אלי']) {
    const button = page.getByRole('button', { name }).first();
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
  }
  const amount = page.locator('.step-value').first();
  await amount.click(); await page.keyboard.type('2'); await page.keyboard.press('Enter');
  await expect(amount).toBeFocused();
  await expect(amount).toContainText('2');
  expect(errors).toEqual([]);
});

test('ticking and deleting by the keyboard goes on to the next line', async ({ page }) => {
  await page.goto('/#/shopping');
  await page.getByRole('textbox', { name: 'להוסיף לרשימה' }).fill('נייר, סבון, נרות');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'למחוק: נייר' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'למחוק: סבון' })).toBeFocused();
  await page.locator('.aisle-row').filter({ hasText: 'סבון' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.aisle-row').filter({ hasText: 'נרות' })).toBeFocused();
});

test('while cooking one press on an ingredient opens what can replace it, and a double press too', async ({ page }) => {
  await page.goto('/#/cook/savta-challah');
  await expect(page.locator('.cook')).toBeVisible();
  for (let k = 0; k < 6 && !(await page.locator('.cook-items button').count()); k++) await page.keyboard.press('ArrowLeft');
  const item = page.locator('.cook-items button').first();
  await item.click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  await item.dblclick();
  await page.waitForTimeout(500);
  await expect(page.locator('dialog')).toBeVisible();
});

test('a note that was being written under "I made it" is there after the app was closed', async ({ page }) => {
  await page.goto('/#/savta-challah');
  await page.getByRole('button', { name: 'הכנתי את זה' }).click();
  await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
  await page.getByRole('textbox', { name: 'הערה לפעם הבאה' }).fill('פחות סוכר');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'הערה לפעם הבאה' })).toHaveValue('פחות סוכר');
  await page.getByRole('button', { name: 'לשמור', exact: true }).click();
  await expect(page.getByText('פחות סוכר')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'הערה לפעם הבאה' })).toHaveCount(0);
});

const note = (page: Page) => page.getByRole('textbox', { name: 'הערה לפעם הבאה' });
const kept = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('secret-recipe:own-notes') ?? '[]') as Array<{ text: string }>).map(n => n.text));

test('a note that is left without saving is kept once, and the cooking opens at its beginning', async ({ page }) => {
  await page.goto('/#/savta-challah');
  await page.getByRole('button', { name: 'הכנתי את זה' }).click();
  await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
  await note(page).fill('פחות סוכר');
  await page.evaluate(() => { location.hash = '#/cook/savta-challah'; });
  await expect(page.getByText('לפני שמתחילים')).toBeVisible();
  await expect.poll(() => kept(page)).toEqual(['פחות סוכר']);
  // At the end of the cooking, and back to the recipe.
  for (let k = 0; k < 30 && !(await page.getByText('איך יצא?').count()); k++) await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
  await note(page).fill('עוד מלח');
  await page.evaluate(() => { location.hash = '#/savta-challah'; });
  await expect.poll(() => kept(page)).toEqual(['פחות סוכר', 'עוד מלח']);
  await expect(note(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('עוד מלח')).toHaveCount(1);
  await expect(note(page)).toHaveCount(0);
});

test('a draft at the top and a draft below are two', async ({ page, context }) => {
  await allowEditing(context);
  await page.goto('/#/savta-challah');
  await page.getByRole('button', { name: 'הערה לפעם הבאה' }).first().click();
  await note(page).fill('למעלה');
  await page.getByRole('button', { name: 'הכנתי את זה' }).click();
  await page.getByRole('button', { name: 'הערה לפעם הבאה' }).click();
  await note(page).last().fill('למטה');
  await page.reload();
  await expect(note(page)).toHaveCount(2);
  await page.evaluate(() => { location.hash = '#/'; });
  await page.evaluate(() => { location.hash = '#/savta-challah'; });
  await expect(page.locator('.notes').getByText('למעלה')).toHaveCount(1);
  await expect(page.locator('.notes').getByText('למטה')).toHaveCount(1);
  await expect(note(page)).toHaveCount(0);
});
