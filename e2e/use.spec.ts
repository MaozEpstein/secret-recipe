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
    await first.locator('.step-toggle').click();
    await expect(first.locator('.step-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toContainText('מוכן כש:');
    await first.locator('.step-toggle').click();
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

  test('sample is marked, and cook mode is offered', async ({ page }) => {
    await page.goto('/#/challah');
    await expect(page.locator('.sample')).toHaveText('מתכון לדוגמה');
    await expect(page.getByRole('link', { name: 'מתחילים לבשל' })).toBeVisible();
  });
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
  const step = page.locator('.step-toggle').first();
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

test('another palette is one press away, and so is the way back', async ({ page }) => {
  const hero = () => page.evaluate(() => { const e = document.querySelector('.hero, .page, .app'); return e && getComputedStyle(e).getPropertyValue('--hero').trim(); });
  await page.goto('/#/meatballs');
  await expect(page.locator('.title h1')).toBeVisible();
  const before = await hero();
  await page.goto('/#/settings');
  const pick = (name: string) => page.getByRole('radiogroup', { name: 'צבעים' }).getByRole('radio', { name: new RegExp(`^${name}`) });
  await expect(pick('מעודנים')).toHaveAttribute('aria-checked', 'true');
  // The two looks have to be told apart at a glance: one is light behind the words, the other is colour all over.
  const ground = (look: string) => page.locator(`.look-${look} i`).first().evaluate(e => getComputedStyle(e).backgroundColor);
  expect(await ground('soft')).not.toBe(await ground('strong'));
  await pick('חזקים').click();
  await page.goto('/#/meatballs');
  await expect.poll(hero).not.toBe(before);
  const strong = await hero();
  await page.reload();
  await expect.poll(hero).toBe(strong);
  await page.goto('/#/settings');
  await pick('מעודנים').click();
  await page.goto('/#/meatballs');
  await expect.poll(hero).toBe(before);
});

test('every device starts from the gentle look, whatever was chosen before it was made again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('secret-recipe:colours', 'strong'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-colours', 'soft');
});

test('the history has the last recipes that were opened, the newest first', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('link', { name: 'היסטוריה' }), gear = page.getByRole('link', { name: 'הגדרות' });
  const [a, b] = [await button.boundingBox(), await gear.boundingBox()];
  expect([a!.width, a!.height, a!.y]).toEqual([b!.width, b!.height, b!.y]);
  await button.click();
  await expect(page.locator('.history')).toContainText('עוד לא נפתח');

  // The title itself is waited for: the one of the recipe before may still be there.
  const open = async (id: string, title: string) => { await page.goto(`/#/${id}`); await expect(page.locator('.title h1')).toHaveText(title); };
  for (const [id, title] of [['lemon-cake', 'עוגת לימון בחושה'], ['meatballs', 'קציצות ברוטב עגבניות'], ['challah', 'חלה'], ['lemon-cake', 'עוגת לימון בחושה']] as const) await open(id, title);
  await page.goto('/#/history');
  const ids = () => page.locator('.history .dish-main').evaluateAll(all => all.map(e => e.getAttribute('href')));
  await expect.poll(ids).toEqual(['#/lemon-cake', '#/challah', '#/meatballs']);
  await expect(page.locator('.history .dish').first()).toContainText('היום');

  // It leads back here, with that recipe at the top, and it is remembered after closing.
  await page.locator('.history .dish-main').nth(2).click();
  await page.getByRole('link', { name: 'חזרה להיסטוריה' }).click();
  await expect.poll(ids).toEqual(['#/meatballs', '#/lemon-cake', '#/challah']);
  await page.reload();
  await expect.poll(ids).toEqual(['#/meatballs', '#/lemon-cake', '#/challah']);
  await page.getByRole('link', { name: 'חזרה למתכונים' }).click();
  await page.locator('.card').first().waitFor();
  await open('challah', 'חלה');
  await expect(page.getByRole('link', { name: 'חזרה להיסטוריה' })).toHaveCount(0);
});
