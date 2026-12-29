import { expect, test, type Page } from '@playwright/test';

const stepValue = (page: Page) => page.locator('.step-value');

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('jug, buttons and typing all change the same amount', async ({ page }) => {
    await page.goto('/#/lemon-cake');
    await expect(stepValue(page)).toContainText('1');
    await page.getByRole('button', { name: 'פי 2', exact: true }).click();
    await expect(stepValue(page)).toContainText('2');
    await page.getByRole('button', { name: /^יותר/ }).click();
    await expect(stepValue(page)).toContainText('2¼');
    await page.getByRole('button', { name: /^פחות/ }).click();
    await expect(stepValue(page)).toContainText('2');
    for (const [typed, shown] of [['1,25', '1¼'], ['1 1/2', '1½'], ['0.5', '½'], ['3', '3']] as const) {
      await stepValue(page).click();
      await page.locator('.step-input').fill(typed);
      await page.keyboard.press('Enter');
      await expect(stepValue(page).locator('bdi')).toHaveText(shown);
    }
    await stepValue(page).click();
    await page.locator('.step-input').fill('שלוש');
    await page.keyboard.press('Enter');
    await expect(stepValue(page).locator('bdi')).toHaveText('3');
    await stepValue(page).click();
    await page.locator('.step-input').fill('2');
    await page.keyboard.press('Escape');
    await expect(stepValue(page).locator('bdi')).toHaveText('3');
  });

  test('amounts follow in the list and in the steps', async ({ page }) => {
    await page.goto('/#/lemon-cake');
    const before = await page.locator('.steps').innerText();
    await page.getByRole('button', { name: 'פי 2', exact: true }).click();
    expect(await page.locator('.steps').innerText()).not.toBe(before);
    await page.getByRole('button', { name: 'מצרכים', exact: true }).click();
    const doubled = await page.locator('.item-amount').allInnerTexts();
    await page.getByRole('button', { name: 'פי 1', exact: true }).click();
    const single = await page.locator('.item-amount').allInnerTexts();
    expect(doubled.every((d, i) => d !== single[i])).toBe(true);
  });

  test('a step opens and closes, the ingredient line folds', async ({ page }) => {
    await page.goto('/#/meatballs');
    const first = page.locator('.steps-short .step').first();
    await first.click();
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toContainText('מוכן כש:');
    await first.click();
    await expect(first).not.toContainText('מוכן כש:');
    await expect(page.locator('.item')).toHaveCount(0);
    await page.locator('.fold').click();
    await expect(page.locator('.item').first()).toBeVisible();
  });

  test('refresh keeps everything, "start over" clears it', async ({ page }) => {
    await page.goto('/#/challah');
    await page.getByRole('button', { name: 'מצרכים', exact: true }).click();
    await page.getByRole('button', { name: 'פי 1½', exact: true }).click();
    await page.locator('.item').nth(1).click();
    await page.reload();
    await expect(page.locator('.item').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'מצרכים', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(stepValue(page).locator('bdi')).toHaveText('1½');
    await page.getByRole('button', { name: 'להתחיל מחדש' }).click();
    await expect(stepValue(page).locator('bdi')).toHaveText('1');
    await expect(page.locator('.item[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'להתחיל מחדש' })).toHaveCount(0);
  });

  test('damaged saved data does not break the screen', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('secret-recipe:challah', '{"scale":"x","view":7,"ticked":3}'));
    await page.goto('/#/challah');
    await expect(stepValue(page).locator('bdi')).toHaveText('1');
  });

  test('sample is marked, and cook mode and search are not offered yet', async ({ page }) => {
    await page.goto('/#/challah');
    await expect(page.locator('.sample')).toHaveText('מתכון לדוגמה');
    await expect(page.getByText('מתחילים לבשל')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /חיפוש/ })).toHaveCount(0);
  });
});

test('list leads to a recipe and back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /חלה/ }).click();
  await expect(page.locator('.title h1')).toContainText('חלה');
  await page.locator('.topbar a').click();
  await expect(page.locator('.book li')).toHaveCount(3);
});

test('short phone: the bar changes the amount', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/#/lemon-cake');
  await page.locator('.bar').getByRole('button', { name: 'פי 1¼', exact: true }).click();
  await expect(stepValue(page).locator('bdi')).toHaveText('1¼');
});

test('keyboard alone is enough', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto('/#/lemon-cake');
  await page.getByRole('button', { name: 'פי 2', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(stepValue(page).locator('bdi')).toHaveText('2');
  const step = page.locator('.steps-short .step').first();
  await step.focus();
  await page.keyboard.press('Space');
  await expect(step).toHaveAttribute('aria-expanded', 'true');
  expect(await step.evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
});

test('reduced motion turns movement off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/lemon-cake');
  expect(await page.locator('.jug-level').evaluate(e => getComputedStyle(e).transitionDuration)).toBe('0s');
});
