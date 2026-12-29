import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

for (const [width, height] of SIZES)
  test(`home ${width}×${height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    const check = async (state: string) => {
      await settle(page);
      found.push(...(await problems(page)).map(p => `${state}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/home-${width}x${height}-${state}.png` });
    };
    const field = page.getByRole('textbox', { name: 'חיפוש מתכון' });
    await page.goto('/');
    await check('closed');
    await page.getByRole('button', { name: /^בשר ועוף/ }).click();
    await expect(page.locator('.dish').first()).toBeVisible();
    await check('open');
    await page.goto('/#/category/spreads');
    await check('spreads');
    await field.fill('עגבניה');
    await expect(page.locator('.results .dish').first()).toBeVisible();
    await check('search');
    await field.fill('סושי');
    await expect(page.locator('.results-none')).toBeVisible();
    await check('none');
    expect({ errors, found }).toEqual({ errors: [], found: [] });
  });
