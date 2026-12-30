import { expect, test } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';
import { allowEditing, fakeGitHub } from './github';

for (const [width, height] of SIZES)
  test(`editing at ${width}×${height}`, async ({ page, context }) => {
    const errors = watchErrors(page);
    await fakeGitHub(context);
    await allowEditing(context);
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    const look = async (name: string) => {
      await settle(page);
      found.push(...(await problems(page)).map(p => `${name}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}x${height}.png` });
    };
    await page.goto('/#/settings');
    await look('settings');
    await page.goto('/#/');
    await look('home-owner');
    await page.goto('/#/edit/sweet-chicken-mom');
    await page.getByLabel('בקצר').nth(1).focus();
    await look('edit-step');
    await page.getByText('הכלי וזמן הבישול').click();
    await look('edit-tools');
    await page.goto('/#/new');
    await page.getByLabel('שם המתכון').fill('עוגת שוקולד עם קרם וניל');
    await page.getByRole('button', { name: 'לשמור', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await look('edit-errors');
    expect({ errors, found }).toEqual({ errors: [], found: [] });
  });
