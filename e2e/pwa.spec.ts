import { expect, test } from '@playwright/test';
import { watchErrors } from './checks';

test.use({ serviceWorkers: 'allow' });

test('after one visit the app opens and works without a connection', async ({ page, context }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
  });
  await context.setOffline(true);
  await page.goto('/?offline#/category/meat');
  await expect(page.getByRole('heading', { name: 'חזה עוף', exact: true })).toBeVisible();
  // A recipe that was never opened while there was a connection, with its drawing.
  await page.goto('/#/couscous');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Improvising needs no connection either.
  await page.goto('/#/pantry');
  await page.getByLabel('להוסיף מצרכים').fill('עוף, גזר ואורז');
  await page.keyboard.press('Enter');
  await page.goto('/#/improvise/mix-stirfry--main-chickenbreast--veg-carrot--taste-soy--grain-rice');
  await page.getByRole('link', { name: 'למתכון' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('מוקפץ');
  const broken = await page.locator('img').evaluateAll(all => (all as HTMLImageElement[]).filter(i => !i.complete || !i.naturalWidth).map(i => i.src));
  expect(broken).toEqual([]);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('600 20px "Fredoka Variable"', 'קמח'))).toBe(true);
  expect(errors).toEqual([]);
});

test('the installation details are complete', async ({ page, request }) => {
  await page.goto('/');
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ short_name: 'המתכון הסודי', display: 'standalone', dir: 'rtl' });
  const icons = [...manifest.icons.map((i: { src: string }) => `/${i.src}`), await page.locator('link[rel=apple-touch-icon]').getAttribute('href')];
  for (const icon of icons) expect((await request.get(icon)).headers()['content-type'], icon).toBe('image/png');
});
