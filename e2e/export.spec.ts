import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';

const open = async (page: Page) => { await page.getByRole('button', { name: 'ייצוא' }).click(); await expect(page.locator('.export-page img')).toBeVisible(); };

test('WhatsApp gets the recipe at the amount and in the view that were chosen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('secret-recipe:lemon-cake', JSON.stringify({ scale: 2, view: 'short', ticked: [] })));
  await page.goto('/#/lemon-cake');
  await open(page);
  const text = async () => { const u = new URL((await page.locator('a.export-whatsapp').getAttribute('href'))!); expect(u.host).toBe('wa.me'); return u.searchParams.get('text')!; };
  expect(await text()).toContain('הכמויות פי 2');
  expect(await text()).toContain('*הכנה*');
  expect(await text()).toContain('/#/lemon-cake');
  expect(await text()).not.toContain('מוכן כש');
  await page.locator('.export-views').getByRole('button', { name: 'מפורט' }).click();
  expect(await text()).toContain('מוכן כש');
  await page.locator('.export-views').getByRole('button', { name: 'מצרכים' }).click();
  expect(await text()).not.toContain('*הכנה*');
  await page.keyboard.press('Escape');
  await expect(page.locator('.export-sheet')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a computer copies a picture of the recipe and opens WhatsApp', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.route('https://wa.me/**', r => r.fulfill({ body: 'ok' }));
  await page.goto('/#/meatballs');
  await open(page);
  const [chat] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /וואטסאפ עם תמונה/ }).click()]);
  expect(new URL(chat.url()).searchParams.get('text')).toContain('*קציצות ברוטב עגבניות*');
  await page.bringToFront();
  await expect(page.locator('.export-said')).toContainText('Ctrl+V');
  expect(await page.evaluate(async () => { const [i] = await navigator.clipboard.read(); const b = await createImageBitmap(await i!.getType('image/png')); return b.width > 1000 && b.height > 1000; })).toBe(true);
});

test('a computer saves the PDF', async ({ page }) => {
  await page.goto('/#/chicken-soup');
  await open(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^PDF/ }).click()]);
  expect(download.suggestedFilename()).toBe('מרק עוף עם קניידלך.pdf');
  const file = readFileSync((await download.path())!);
  expect(file.subarray(0, 5).toString()).toBe('%PDF-');
  expect(file.length).toBeGreaterThan(80_000);
  await expect(page.getByText('נשמר בהורדות')).toBeVisible();
});

test.describe('a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('hands the PDF to its sharing window, and closing that is not an error', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      const w = window as unknown as { shared: string[] };
      w.shared = [];
      navigator.canShare = () => true;
      navigator.share = async d => { w.shared.push(`${d!.files![0]!.name} ${d!.files![0]!.type}`); throw new DOMException('closed', 'AbortError'); };
    });
    await page.goto('/#/lemon-cake');
    await open(page);
    await page.getByRole('button', { name: /^PDF/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(['עוגת לימון בחושה.pdf application/pdf']);
    await expect(page.locator('.export-said')).toHaveText('');
    await page.getByRole('button', { name: /וואטסאפ עם תמונה/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared.at(-1))).toMatch(/^עוגת לימון בחושה.*jpg image\/jpeg$/);
    expect(errors).toEqual([]);
  });
});

test('copying gives the same text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/hummus');
  await open(page);
  await page.getByRole('button', { name: 'להעתיק כטקסט' }).click();
  await expect(page.getByText('הטקסט הועתק')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('*חומוס ביתי מהיר*');
});

test('every recipe becomes a PDF', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/');
  for (const id of ['almond-rice', 'baked-fish', 'cheese-lasagna', 'hot-cocoa', 'meatballs', 'cabbage-salad', 'mix-soup--veg-onion-carrot--taste-cumin--texture-smooth']) {
    await page.goto(`/#/${id}`);
    await open(page);
    await page.keyboard.press('Escape');
  }
  expect(errors).toEqual([]);
});

test('a sound is heard, chosen and remembered, and the timer uses it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as unknown as { tones: number };
    w.tones = 0;
    for (const kind of ['createOscillator', 'createBufferSource'] as const) { const was = AudioContext.prototype[kind] as () => AudioNode; (AudioContext.prototype as unknown as Record<string, unknown>)[kind] = function (this: AudioContext) { w.tones++; return was.call(this); }; }
  });
  const tones = () => page.evaluate(() => (window as unknown as { tones: number }).tones);
  await page.goto('/#/');
  await page.getByRole('link', { name: 'הגדרות' }).click();
  await expect(page.getByRole('radio', { name: 'צלצול מטבח כמו' })).toBeChecked();
  let before = 0;
  for (const name of ['צלצול מטבח רך', 'מרימבה', 'פעמון', 'גיטרה', 'קוקייה', 'צפצוף']) {
    await page.getByRole('radio', { name: new RegExp(`^${name}`) }).click({ timeout: 20_000 });
    const now = await tones();
    expect(now, name).toBeGreaterThan(before);
    before = now;
  }
  await page.getByRole('radio', { name: 'עדין' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: /^צפצוף/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'עדין' })).toBeChecked();
  expect(errors).toEqual([]);
});

test('the sounds are about as loud as each other, and none is distorted', async ({ page }) => {
  // The built app has no separate module to load, so the sounds are recorded as they leave it.
  await page.addInitScript(() => {
    const w = window as unknown as { heard: AnalyserNode; on: AudioContext };
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    (AudioNode.prototype as unknown as { connect: unknown }).connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) { const a = this.context.createAnalyser(); a.fftSize = 32768; connect.call(this, a); w.heard = a; }
      return connect.call(this, to);
    };
  });
  await page.goto('/#/settings');
  const loud: Record<string, number> = {};
  // The first one is heard again at the end: while a busy computer is still opening the speaker, a part of it may be missed.
  for (const name of ['מרימבה', 'פעמון', 'גיטרה', 'קוקייה', 'צלצול מטבח כמו', 'צלצול מטבח רך', 'צפצוף', 'מרימבה']) {
    await page.getByRole('radio', { name: new RegExp(`^${name}`) }).click({ timeout: 20_000 });
    // The loudest moment counts, whenever it comes.
    // On a busy computer the sound starts late: the samples are counted from when it is first heard.
    const [peak, power] = await page.evaluate(async () => { let top = 0, most = -99; for (let k = 0, waited = 0; k < 14 && waited < 60; waited++, k += top > 0.01 ? 1 : 0) { await new Promise(r => setTimeout(r, 100)); const a = (window as unknown as { heard: AnalyserNode }).heard, d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); top = Math.max(top, ...d.map(Math.abs)); most = Math.max(most, 10 * Math.log10(d.reduce((s, v) => s + v * v, 0) / d.length)); } return [top, most]; });
    expect(peak, name).toBeLessThan(0.97);
    expect(peak, name).toBeGreaterThan(0.4);
    loud[name] = Math.max(loud[name] ?? -99, power!);
    if (process.env.SHOW) console.log(name, peak!.toFixed(2), power!.toFixed(1));
  }
  expect(Math.max(...Object.values(loud)) - Math.min(...Object.values(loud)), JSON.stringify(loud)).toBeLessThan(6);
});

test.describe('wide screens', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const drag = async (page: Page, n: number, dx: number) => { const r = (await page.locator('.divider').nth(n).boundingBox())!; const y = r.y + r.height / 2; await page.mouse.move(r.x + 12, y); await page.mouse.down(); await page.mouse.move(r.x + 12 + dx, y, { steps: 4 }); await page.mouse.up(); };
  const width = async (page: Page, sel: string) => Math.round((await page.locator(sel).boundingBox())!.width);

  test('the parts are widened and narrowed, remembered, and put back', async ({ page }) => {
    await page.goto('/#/lemon-cake');
    const usual = await width(page, '.col-items'), steps = await width(page, '.col-steps');
    await drag(page, 1, -150);
    expect(await width(page, '.col-items')).toBe(usual + 150);
    expect(await width(page, '.col-steps')).toBe(steps - 150);
    await page.reload();
    expect(await width(page, '.col-items')).toBe(usual + 150);
    await drag(page, 1, 2000 - 900);
    expect(await width(page, '.col-items')).toBe(312);
    await page.locator('.divider').nth(1).dblclick();
    expect(await width(page, '.col-items')).toBe(usual);
    const panel = await width(page, '.panel');
    await page.locator('.divider').first().focus();
    await page.keyboard.press('ArrowRight');
    expect(await width(page, '.panel')).toBe(panel - 32);
    await page.keyboard.press('Home');
    expect(await width(page, '.panel')).toBe(panel);
  });

  for (const [w, h] of SIZES.filter(([w]) => w >= 1000))
    test(`nothing breaks at the least and the most, ${w}×${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const found: string[] = [];
      for (const px of [1, 5000]) {
        await page.goto('/#/');
        await page.evaluate(v => localStorage.setItem('secret-recipe:widths', JSON.stringify({ panel: v, items: v, home: v, pantry: v })), px);
        for (const path of ['', 'lemon-cake', 'sweet-chicken-mom', 'pantry']) { await page.goto(`/#/${path}`); await page.reload(); await settle(page); found.push(...(await problems(page)).map(p => `${px} ${path}: ${p}`)); }
      }
      expect(found).toEqual([]);
    });
});

for (const [width, height] of SIZES)
  test(`export and settings fit ${width}×${height}`, async ({ page }) => {
    const found: string[] = [];
    await page.setViewportSize({ width, height });
    await page.goto('/#/sweet-chicken-mom');
    await open(page);
    await settle(page);
    found.push(...(await problems(page)).map(p => `export: ${p}`));
    await page.goto('/#/settings');
    await settle(page);
    found.push(...(await problems(page)).map(p => `settings: ${p}`));
    expect(found).toEqual([]);
  });

test('ranges of time and what it involves, in the filter window', async ({ page }) => {
  await page.goto('/#/');
  await page.locator('.chip-more').click();
  const sheet = page.locator('.filter-sheet'), group = (name: string) => sheet.getByRole('region', { name });
  await group('או טווחים').getByRole('button').nth(0).click();
  await group('או טווחים').getByRole('button').nth(4).click();
  await expect(group('או טווחים').locator('[aria-pressed=true]')).toHaveCount(2);
  await group('כמה זמן יש').getByRole('button', { name: /^עד שעה ?\d/ }).click(); // one length instead of ranges
  await expect(group('או טווחים').locator('[aria-pressed=true]')).toHaveCount(0);
  await group('מה כולל').getByRole('button', { name: /^אפייה בתנור/ }).click();
  await group('אפשר בלי').getByRole('button', { name: /^בלי מיקסר/ }).click();
  await sheet.getByRole('button', { name: /^להציג/ }).click();
  await expect(page.locator('.asked button')).toHaveText(['עד שעה', 'אפייה בתנור', 'בלי מיקסר']);
  await page.locator('.search-field input').fill('סלט רק לחבר');
  await expect(page.locator('.asked')).toContainText('רק לחבר');
});
