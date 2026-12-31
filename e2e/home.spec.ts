import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const field = (page: Page) => page.getByRole('textbox', { name: 'חיפוש מתכון' });
const card = (page: Page, name: RegExp) => page.locator('.card-tab', { hasText: name });
const chip = (page: Page, name: string) => page.locator('.chips').getByRole('button', { name, exact: true });
const value = (page: Page) => page.locator('.step-value bdi');

/** How many soups the app is built with. */
const SOUPS = ['src/data/recipes', 'src/test/recipes'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(`${d}/${f}`, 'utf8')))).filter(r => r.category === 'soups').length;

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a card opens in place, another replaces it, and it closes', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.card')).toHaveCount(10);
    await expect(page.locator('.dish')).toHaveCount(0);
    await card(page, /מרקים/).click();
    await expect(card(page, /מרקים/)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.dish')).toHaveCount(SOUPS);
    await card(page, /בשר ועוף/).click();
    await expect(page.locator('.card-open')).toHaveCount(1);
    await expect(page.locator('.topic')).toHaveText('חזה עוף');
    await card(page, /בשר ועוף/).click();
    await expect(page.locator('.dish')).toHaveCount(0);
  });

  test('an opened card is brought to the top', async ({ page }) => {
    await page.goto('/');
    await card(page, /חלבי/).click();
    await expect.poll(() => page.locator('.card-open').evaluate(e => Math.round(e.getBoundingClientRect().top))).toBeLessThan(100);
    await expect(page.locator('.dish').first()).toBeInViewport();
  });

  test('the phone\'s back button closes a card and returns from a recipe to the same place', async ({ page }) => {
    // Without the slide, so that the place is final as soon as the card is open.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await card(page, /ממרחים/).click();
    const scroller = page.locator('.home-stack');
    const before = await scroller.evaluate(e => e.scrollTop);
    expect(before).toBeGreaterThan(100);
    await page.getByRole('link', { name: /טחינה ירוקה/ }).click();
    await expect(page.locator('.title h1')).toContainText('טחינה');
    await page.goBack();
    await expect(card(page, /ממרחים/)).toHaveAttribute('aria-expanded', 'true');
    expect(Math.abs((await scroller.evaluate(e => e.scrollTop)) - before)).toBeLessThan(3);
    await page.getByRole('link', { name: /טחינה ירוקה/ }).click();
    await page.locator('.topbar a').click();
    await expect(card(page, /ממרחים/)).toHaveAttribute('aria-expanded', 'true');
    expect(Math.abs((await scroller.evaluate(e => e.scrollTop)) - before)).toBeLessThan(3);
  });

  test('search says why, survives a visit to a recipe, and clears', async ({ page }) => {
    await page.goto('/');
    await field(page).fill('עגבניה');
    const salad = page.locator('.dish', { hasText: 'סלט קצוץ' });
    await expect(salad).toContainText('יש בו 4 עגבניות');
    await expect(salad.locator('mark')).toHaveText('עגבניות');
    await salad.getByRole('link').first().click();
    await expect(page.locator('.title h1')).toContainText('סלט');
    await page.goBack();
    await expect(field(page)).toHaveValue('עגבניה');
    await expect(salad).toBeVisible();
    await page.getByRole('button', { name: 'לנקות את החיפוש' }).click();
    await expect(page.locator('.card')).toHaveCount(10);
    await expect(field(page)).toBeFocused();
  });

  test('nothing found leads back to the book', async ({ page }) => {
    await page.goto('/');
    await field(page).fill('סושי');
    await expect(page.locator('.results-none')).toContainText('סושי');
    await page.getByRole('button', { name: /לחזור לכל המתכונים/ }).click();
    await expect(field(page)).toHaveValue('');
    await expect(page.locator('.card')).toHaveCount(10);
  });

  test('quick filters combine and turn off', async ({ page }) => {
    await page.goto('/');
    await chip(page, 'עד חצי שעה').click();
    const quick = await page.locator('.dish').count();
    expect(quick).toBeGreaterThan(3);
    await chip(page, 'בשרי').click();
    await expect(page.locator('.dish')).toHaveCount(2);
    // Mom's version takes 50 minutes, so only the other two remain.
    await expect(page.locator('.dish', { hasText: 'חזה עוף מתוק' }).locator('.dish-versions a')).toHaveText(['אינסטגרם', 'AI']);
    await chip(page, 'בשרי').click();
    await expect(page.locator('.dish')).toHaveCount(quick);
    await chip(page, 'עד חצי שעה').click();
    await expect(page.locator('.card')).toHaveCount(10);
  });

  test('versions: one tap from the book, and the amount goes along between them', async ({ page }) => {
    await page.goto('/#/category/meat');
    const dish = page.locator('.dish', { hasText: 'חזה עוף מתוק' });
    await expect(dish.locator('.dish-versions a')).toHaveText(['אמא', 'אינסטגרם', 'AI'], { useInnerText: true });
    await dish.getByRole('link', { name: /גרסת אמא/ }).click();
    await expect(page.locator('.title h1')).toContainText('בתנור');
    await page.getByRole('button', { name: 'פי 2', exact: true }).click();
    await page.locator('.versions').getByRole('link', { name: 'AI' }).click();
    await expect(page.locator('.title h1')).toContainText('בתפוז');
    await expect(value(page)).toHaveText('2');
    await expect(page.locator('.versions a[aria-current]')).toHaveText('AI');
    // Back goes to the book, not through the versions; the dish now opens the last version.
    await page.goBack();
    await expect(page.locator('.card-open')).toHaveCount(1);
    await dish.getByRole('link').first().click();
    await expect(page.locator('.title h1')).toContainText('בתפוז');
  });

  test('a recipe with one version has no version switch', async ({ page }) => {
    await page.goto('/#/meatballs');
    await expect(page.locator('.title h1')).toBeVisible();
    await expect(page.locator('.versions')).toHaveCount(0);
  });

  test('the search button of a recipe opens the search', async ({ page }) => {
    await page.goto('/#/challah');
    await page.getByRole('button', { name: 'חיפוש מתכון אחר' }).click();
    await expect(field(page)).toBeFocused();
  });

  test('a recipe that is gone says so, and an unknown category opens the book', async ({ page }) => {
    await page.goto('/#/no-such-recipe');
    await page.getByRole('link', { name: 'חזרה למתכונים' }).click();
    await expect(page.locator('.card')).toHaveCount(10);
    await page.goto('/#/category/nothing');
    await expect(page.locator('.card')).toHaveCount(10);
  });
});

test.describe('computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a category is open from the start, and the last one is remembered', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.home-title')).toBeVisible();
    await card(page, /דגים/).click();
    await expect(page.locator('.home-title')).toHaveText('דגים');
    await page.goto('/');
    await page.reload();
    await expect(page.locator('.home-title')).toHaveText('דגים');
  });

  test('keyboard alone finds and opens a recipe', async ({ page }) => {
    await page.goto('/');
    await field(page).focus();
    await page.keyboard.type('קציצות');
    await expect(page.locator('.dish')).toHaveCount(1);
    const link = page.locator('.dish-main').first();
    for (let i = 0; i < 40 && !(await link.evaluate(e => e === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    expect(await link.evaluate(e => getComputedStyle(e).outlineStyle)).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(page.locator('.title h1')).toContainText('קציצות');
  });

  test('choosing a card while searching leaves the search', async ({ page }) => {
    await page.goto('/');
    await field(page).fill('שמן');
    await card(page, /חלבי/).click();
    await expect(page.locator('.home-title')).toHaveText('חלבי');
    await expect(field(page)).toHaveValue('');
  });
});
