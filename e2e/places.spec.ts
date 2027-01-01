import { expect, test } from '@playwright/test';
import { watchErrors } from './checks';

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
