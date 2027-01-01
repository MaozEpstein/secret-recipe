import { expect, test, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

const phone = { width: 390, height: 844 };
const dock = (page: Page) => page.locator('.timers button');

test.describe('timers', () => {
  test('start from a step, change, pause, survive a reload, ring and stop', async ({ page }) => {
    const errors = watchErrors(page);
    await page.clock.install();
    await page.setViewportSize(phone);
    await page.goto('/#/lemon-cake');
    await page.locator('.timer-btn').last().click({ timeout: 15_000 });
    await expect(dock(page)).toHaveCount(1);
    await expect(page.locator('.step-open')).toHaveCount(0); // starting a timer does not open its step

    await dock(page).click();
    const left = page.locator('.timer-left');
    const seconds = async () => (await left.innerText()).split(':').reduce((sum, p) => sum * 60 + Number(p), 0);
    const first = await seconds();
    await page.getByRole('button', { name: 'עוד 5' }).click();
    await expect.poll(async () => Math.abs((await seconds()) - first - 300)).toBeLessThan(15); // the clock goes on meanwhile
    await page.getByRole('button', { name: 'להשהות' }).click();
    const paused = await left.innerText();
    await page.clock.runFor(120_000);
    await expect(left).toHaveText(paused);
    await page.getByRole('button', { name: 'להמשיך' }).click();
    await page.getByRole('button', { name: 'סגירה' }).click();

    await page.reload();
    await expect(dock(page)).toHaveCount(1);
    await page.goto('/#/'); // it stays in sight on every screen
    await expect(dock(page)).toBeVisible();
    await page.clock.fastForward((first + 360) * 1000);
    const sheet = page.locator('.timer-sheet-rings');
    await expect(sheet).toContainText('הזמן נגמר');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'עוד 5 דקות' }).click();
    await expect(sheet).toHaveCount(0);
    await page.clock.fastForward(5 * 60_000);
    await sheet.getByRole('button', { name: 'לעצור' }).click();
    await expect(dock(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('two at once', async ({ page }) => {
    await page.goto('/#/challah');
    const n = await page.locator('.timer-btn').count();
    expect(n).toBeGreaterThan(1);
    await page.locator('.timer-btn').nth(0).click({ timeout: 15_000 }); // the first one wakes the speaker
    await page.locator('.timer-btn').nth(1).click();
    await expect(dock(page)).toHaveCount(2);
    await dock(page).first().click();
    await page.getByRole('button', { name: 'לבטל את הטיימר' }).click();
    await expect(dock(page)).toHaveCount(1);
  });
});

test.describe('substitutes', () => {
  const open = async (page: Page) => { await page.goto('/#/lemon-cake'); await page.getByRole('button', { name: 'מצרכים', exact: true }).click(); };
  const eggs = (page: Page) => page.locator('.item', { hasText: 'ביצים' }).first();
  const sheet = (page: Page) => page.locator('.sub-sheet');

  test('double click and right click open them, and leave the tick as it was', async ({ page }) => {
    await open(page);
    await expect(page.locator('.items-hint')).toContainText('לחיצה כפולה');
    await eggs(page).dblclick();
    await expect(sheet(page)).toContainText('במקום');
    await expect(sheet(page).locator('li').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(eggs(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.items-hint')).toHaveCount(0);
    await eggs(page).click();
    await eggs(page).click({ button: 'right' });
    await expect(sheet(page)).toBeVisible();
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
  });

  test('amounts follow the chosen quantity', async ({ page }) => {
    await open(page);
    const read = async () => { await eggs(page).dblclick(); const t = await sheet(page).innerText(); await sheet(page).getByRole('button', { name: 'סגירה' }).click(); return t; };
    const one = await read();
    await page.getByRole('button', { name: 'פי 2', exact: true }).click();
    expect(await read()).not.toBe(one);
  });

  test('a long press opens them without ticking, a scroll does not', async ({ browser }) => {
    const context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await open(page);
    await expect(page.locator('.items-hint')).toContainText('לחיצה ארוכה');
    await eggs(page).scrollIntoViewIfNeeded();
    const box = (await eggs(page).boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y - 40 }] });
    await page.waitForTimeout(600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(sheet(page)).toHaveCount(0);

    await page.waitForTimeout(200);
    const now = (await eggs(page).boundingBox())!;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: now.x + now.width / 2, y: now.y + now.height / 2 }] });
    await expect(sheet(page)).toBeVisible();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
    await expect(sheet(page)).toBeVisible();
    await sheet(page).getByRole('button', { name: 'סגירה' }).tap();
    await expect(eggs(page)).toHaveAttribute('aria-pressed', 'false');
    await eggs(page).tap();
    await expect(eggs(page)).toHaveAttribute('aria-pressed', 'true');
    await context.close();
  });
});

test.describe('cooking', () => {
  test('from the first page to the last, by button, keyboard and after a reload', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(phone);
    await page.goto('/#/lemon-cake');
    const verbs = await page.locator('.step-verb').allInnerTexts();
    await page.getByRole('link', { name: 'מתחילים לבשל' }).click();
    await expect(page.locator('.cook h1')).toHaveText('לפני שמתחילים');
    await page.locator('.item').first().click();
    await page.getByRole('button', { name: 'מוכנים, מתחילים' }).click();
    for (const [k, verb] of verbs.entries()) {
      await expect(page.locator('.cook h1')).toHaveText(`${k + 1}${verb}`);
      if (k === 1) { await page.reload(); await expect(page.locator('.cook h1')).toHaveText(`2${verb}`); }
      if (k === 2) { await page.keyboard.press('ArrowRight'); await expect(page.locator('.cook h1')).toHaveText(`2${verbs[1]}`); await page.keyboard.press('ArrowLeft'); await expect(page.locator('.cook h1')).toHaveText(`3${verb}`); }
      await page.keyboard.press('ArrowLeft');
    }
    await expect(page.locator('.cook h1')).toHaveText('בתיאבון!');
    await page.getByRole('link', { name: 'חזרה למתכון' }).click();
    await expect(page.locator('.steps')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a swipe turns the page, a vertical one scrolls', async ({ browser }) => {
    const context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/#/cook/challah');
    const cdp = await context.newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      // All at once: a finger that waits for a slow computer between two moves is a long press.
      await Promise.all([
        cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 420 }] }),
        ...[1, 2, 3, 4].map(k => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195 + (dx * k) / 4, y: 420 + (dy * k) / 4 }] })),
        cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
      ]);
    };
    await swipe(20, -150);
    await expect(page.locator('.cook h1')).toHaveText('לפני שמתחילים');
    await swipe(130, 5);
    await expect(page.locator('.cook-nav span')).toContainText('שלב 1');
    await swipe(-130, 5);
    await expect(page.locator('.cook h1')).toHaveText('לפני שמתחילים');
    await context.close();
  });

  test('a swipe while the phone is busy is still a swipe, and a long press still opens the substitutes', async ({ browser }) => {
    const context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/#/cook/challah');
    await expect(page.locator('.cook h1')).toHaveText('לפני שמתחילים');
    const press = (away: number | null) => page.evaluate(async far => {
      const item = document.querySelector('.cook .item')!, { left, top } = item.getBoundingClientRect();
      const say = (type: string, x = 0) => item.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX: left + 20 + x, clientY: top + 20 }));
      // The finger has moved, and that is told only in the next frame: right after the moment of the long press.
      if (far !== null) setTimeout(() => requestAnimationFrame(() => say('pointermove', far)), 480);
      say('pointerdown');
      if (far === null) { await new Promise(done => setTimeout(done, 1000)); return; }
      await new Promise(done => setTimeout(done, 1000));
      say('pointerup', far);
    }, away);
    await press(80);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await press(null);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await context.close();
  });

  test('a recipe that does not exist', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/#/cook/nothing');
    await expect(page.locator('#root')).not.toBeEmpty();
    expect(errors).toEqual([]);
  });
});

test('on an iPhone the timer explains the clock, and the settings show how', async ({ browser }) => {
  const context = await browser.newContext({ viewport: phone, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  const page = await context.newPage();
  await page.goto('/#/lemon-cake');
  await page.locator('.timer-btn').last().click({ timeout: 15_000 });
  await dock(page).click();
  await page.getByRole('link', { name: 'לצלצול גם כשהטלפון נעול' }).click();
  await expect(page.getByText('טיימר מתכון', { exact: true })).toBeVisible();
  await settle(page);
  expect(await problems(page)).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/settings-iphone.png`, fullPage: true });
  await context.close();
});

for (const [width, height] of SIZES) {
  const start = async (page: Page) => {
    const errors = watchErrors(page), found: string[] = [];
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => { for (const r of ['lemon-cake', 'challah', 'sweet-chicken-mom']) localStorage.setItem(`secret-recipe:${r}`, JSON.stringify({ scale: 1.25, view: 'items', ticked: [] })); });
    const look = async (what: string) => {
      await settle(page);
      found.push(...(await problems(page)).map(p => `${what}: ${p}`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${what}-${width}x${height}.png` });
    };
    return { look, check: () => expect({ errors, found }).toEqual({ errors: [], found: [] }) };
  };

  for (const id of ['challah', 'sweet-chicken-mom'])
    test(`${width}×${height} cooking ${id}`, async ({ page }) => {
      const { look, check } = await start(page);
      await page.goto(`/#/cook/${id}`);
      await look(`cook-${id}-0`);
      const next = page.locator('.cook-nav .main-btn:not(.main-btn-soft)');
      for (let k = 1; await next.count(); k++) { await next.click(); await look(`cook-${id}-${k}`); }
      check();
    });

  test(`${width}×${height} windows`, async ({ page }) => {
    const { look, check } = await start(page);
    await page.goto('/#/lemon-cake');
    for (const [text, file] of [['ביצים', 'eggs'], ['קמח', 'flour']] as const) {
      await page.locator('.item', { hasText: text }).first().click({ button: 'right' });
      await look(`sub-${file}`);
      await page.locator('.sheet-close').click();
    }
    await page.getByRole('button', { name: 'קצר', exact: true }).click();
    await page.locator('.timer-btn').last().click({ timeout: 15_000 });
    await look('timer-running');
    await dock(page).click();
    await look('timer-sheet');
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('secret-recipe:timers')!); t[0].endsAt = Date.now() - 200_000; localStorage.setItem('secret-recipe:timers', JSON.stringify(t)); });
    await page.reload();
    await expect(page.locator('.timer-sheet-rings')).toBeVisible();
    await look('timer-rings');
    check();
  });
}
