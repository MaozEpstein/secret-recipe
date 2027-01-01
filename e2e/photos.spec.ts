import { expect, test, type Browser, type Page } from '@playwright/test';
import { problems, settle, SIZES, watchErrors } from './checks';
import { allowEditing, fakeGitHub, privateRepository, sharedStores } from './github';

const GOULASH = 'savta-beef-goulash', CAKE = 'savta-apple-cake';
type Home = ReturnType<typeof privateRepository>;
const frame = (page: Page) => page.locator('.hero .photo'), sheet = (page: Page) => page.locator('.photo-sheet'), status = (page: Page) => page.locator('.photo-said, .photo-problem');
const turn = (page: Page, to: 'hidden' | 'visible') => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, to);

/** A photo in four colours, so that it can be seen which way is up. */
async function picture(page: Page, w: number, h: number, type = 'image/jpeg'): Promise<Buffer> {
  return Buffer.from(await page.evaluate(async ([w, h, type]) => {
    const c = document.createElement('canvas'); c.width = w as number; c.height = h as number;
    const p = c.getContext('2d')!;
    for (const [k, colour] of ['#e00000', '#00c000', '#0000e0', '#e0c000'].entries()) { p.fillStyle = colour; p.fillRect((k % 2) * c.width / 2, Math.floor(k / 2) * c.height / 2, c.width / 2, c.height / 2); }
    const bytes = new Uint8Array(await (await new Promise<Blob>(done => c.toBlob(b => done(b!), type as string, 0.95))).arrayBuffer());
    let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s);
  }, [w, h, type] as const), 'base64');
}
/** What a phone writes into a photo that was taken standing: that it has to be turned, and where it was. */
function fromPhone(jpeg: Buffer): Buffer {
  const tiff = Buffer.alloc(26); tiff.write('MM'); tiff.writeUInt16BE(42, 2); tiff.writeUInt32BE(8, 4); tiff.writeUInt16BE(1, 8);
  tiff.writeUInt16BE(0x0112, 10); tiff.writeUInt16BE(3, 12); tiff.writeUInt32BE(1, 14); tiff.writeUInt16BE(6, 18);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff, Buffer.from('GPS-32.08-34.78')]), head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}
const add = (page: Page, ...files: Buffer[]) => page.locator('input[type=file]').first().setInputFiles(files.map((buffer, k) => ({ name: `IMG_${k}.jpg`, mimeType: 'image/jpeg', buffer })));
/** The shape of a picture, and the colour in its upper left corner. */
const looks = (page: Page, where: string) => page.locator(where).evaluate(async (img: HTMLImageElement) => {
  await img.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const p = c.getContext('2d')!;
  p.drawImage(img, 4, 4, 1, 1, 0, 0, 1, 1); const [r, g, b] = p.getImageData(0, 0, 1, 1).data;
  return { w: img.naturalWidth, h: img.naturalHeight, corner: r! > 150 && g! < 90 ? 'red' : g! > 150 && r! < 90 ? 'green' : b! > 150 ? 'blue' : 'yellow' };
});
async function device(browser: Browser, home: Home, viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport, locale: 'he-IL', serviceWorkers: 'block' }), gh = await fakeGitHub(context, { home });
  await allowEditing(context, { joins: true });
  const page = await context.newPage();
  await page.goto('/#/settings'); await expect(page.getByText('המכשיר הזה מסונכרן עם האחרים')).toBeVisible();
  return { page, gh, context };
}

for (const [width, height] of SIZES) test(`photos of every shape fit the screen: ${width}×${height}`, async ({ page }) => {
  const errors = watchErrors(page), found: string[] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width, height });
  const check = async (what: string) => { await settle(page); found.push(...(await problems(page)).map(p => `${what}: ${p}`)); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/photos-${what}-${width}x${height}.png` }); };
  await page.goto(`/#/${GOULASH}`);
  for (const [what, w, h] of [['lying', 1600, 1200], ['standing', 1200, 1600], ['tall', 400, 1700], ['wide', 2400, 600], ['tiny', 120, 90]] as const) {
    await add(page, await picture(page, w, h)); await expect(status(page)).toHaveText('התמונה נוספה');
    await page.locator('.page').evaluateAll(all => all.forEach(e => { e.scrollTop = 0; }));
    await expect(frame(page)).toBeVisible();
    if (what === 'lying' || what === 'tiny') await check(`page-${what}`);
    await frame(page).click(); await expect(sheet(page).locator('[aria-busy=false] img')).toBeVisible(); await check(`large-${what}`);
    // The whole picture is seen without scrolling, in its own proportions, and the way out as well.
    const box = (await sheet(page).locator('img').boundingBox())!, close = (await sheet(page).getByRole('button', { name: 'סגירה' }).boundingBox())!;
    if (box.x < 0 || box.y < 0 || box.x + box.width > width + 1 || box.y + box.height > height + 1) found.push(`${what}: the picture is cut ${JSON.stringify(box)}`);
    if (close.y + close.height > height + 1) found.push(`${what}: the way out is below the screen`);
    if (Math.abs(box.width / box.height / (w / h) - 1) > 0.03) found.push(`${what}: out of shape ${JSON.stringify(box)}`);
    if (w >= 1200 && Math.max(box.width / width, box.height / height) < 0.45) found.push(`${what}: too small ${JSON.stringify(box)}`);
    await sheet(page).getByRole('button', { name: 'סגירה' }).click();
  }
  // Where there is the least room for it: the longest name, and a cake.
  for (const id of ['savta-jerusalem-kugel', CAKE]) { await page.goto(`/#/${id}`); await add(page, await picture(page, 900, 1200)); await expect(frame(page)).toBeVisible(); await check(id); }
  expect(found).toEqual([]); expect(errors).toEqual([]);
});

test('a photo from a phone stands upright, is made smaller, and does not tell where it was taken', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home), computer = await device(browser, home, { width: 1440, height: 900 });
  await phone.page.goto(`/#/${GOULASH}`);
  const taken = fromPhone(await picture(phone.page, 4000, 3000)); expect(taken.includes('GPS')).toBe(true);
  await add(phone.page, taken);
  await expect(frame(phone.page)).toBeVisible();
  // Turned a quarter to the right, blue is the upper left corner.
  expect(await looks(phone.page, '.hero .photo img')).toEqual({ w: 600, h: 800, corner: 'blue' });
  await expect.poll(() => sharedStores(home).photos?.length).toBe(1);
  expect(home.photos.size).toBe(2);
  for (const bytes of home.photos.values()) { expect(bytes.length).toBeLessThan(700_000); expect(bytes.includes('GPS') || bytes.includes('Exif')).toBe(false); }

  await computer.page.goto(`/#/${GOULASH}`); await turn(computer.page, 'visible');
  await expect(frame(computer.page)).toBeVisible();
  await frame(computer.page).click();
  await expect.poll(() => looks(computer.page, '.photo-sheet img')).toEqual({ w: 1200, h: 1600, corner: 'blue' });
  await expect(sheet(computer.page)).toContainText('בכל המכשירים שלך');
  // What was seen once is there without a connection as well.
  computer.gh.state.mode = 'offline'; await computer.page.reload();
  await expect(frame(computer.page)).toBeVisible(); await frame(computer.page).click();
  await expect.poll(() => looks(computer.page, '.photo-sheet img')).toMatchObject({ h: 1600 });
  // The home screen keeps its drawings.
  await computer.page.goto('/'); await expect(computer.page.locator('.photo')).toHaveCount(0);
  await phone.context.close(); await computer.context.close();
});

test('without a connection it waits, and goes out by itself', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home);
  await phone.page.goto(`/#/${GOULASH}`); phone.gh.state.mode = 'offline';
  await add(phone.page, await picture(phone.page, 1200, 900), await picture(phone.page, 900, 1200));
  await expect(status(phone.page)).toHaveText('2 תמונות נוספו');
  await frame(phone.page).click(); await expect(sheet(phone.page)).toContainText('עוד לא נשלחה. תישלח כשיהיה חיבור'); await expect(sheet(phone.page)).toContainText('1 מתוך 2');
  await phone.page.reload(); await expect(frame(phone.page)).toContainText('2');
  expect(home.photos.size).toBe(0);
  // The first answer is lost on the way, and nothing is doubled.
  phone.gh.state.mode = 'ok'; await phone.page.evaluate(() => dispatchEvent(new Event('online')));
  await expect.poll(() => sharedStores(home).photos?.length).toBe(2);
  expect(home.photos.size).toBe(4);
  await phone.context.close();
});

test('an answer that was lost does not send it twice', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home);
  await phone.page.goto(`/#/${GOULASH}`); await expect(phone.page.locator('.hero .art')).toBeVisible();
  // Only the answer about the photo itself is lost. It did arrive.
  const sent: string[] = [];
  await phone.context.route(/private\/contents\/photos\//, async route => { if (route.request().method() === 'PUT') { if (!sent.length) phone.gh.state.mode = 'lost-answer'; sent.push(route.request().url()); } await route.fallback(); });
  await add(phone.page, await picture(phone.page, 800, 600));
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  await phone.page.evaluate(() => dispatchEvent(new Event('online'))); await turn(phone.page, 'visible');
  await expect.poll(() => sharedStores(home).photos?.length, { timeout: 20_000 }).toBe(1);
  // The large one was offered twice and the small one once, and each is there once.
  expect(sent).toHaveLength(3); expect(new Set(sent).size).toBe(2); expect(home.photos.size).toBe(2);
  await phone.context.close();
});

test('another one can stand first, and what is deleted leaves every device and the repository', async ({ browser }) => {
  const home = privateRepository(), phone = await device(browser, home), ipad = await device(browser, home, { width: 820, height: 1180 });
  await phone.page.goto(`/#/${CAKE}`);
  await add(phone.page, await picture(phone.page, 1200, 900)); await expect(frame(phone.page)).toBeVisible();
  await add(phone.page, await picture(phone.page, 900, 1200)); await expect(frame(phone.page)).toContainText('2');
  await expect.poll(() => sharedStores(home).photos?.length).toBe(2);
  await ipad.page.goto(`/#/${CAKE}`); await turn(ipad.page, 'visible'); await expect(frame(ipad.page)).toContainText('2');
  expect(await looks(ipad.page, '.hero .photo img')).toMatchObject({ h: 800 });

  await frame(phone.page).click(); await sheet(phone.page).getByRole('button', { name: 'לתמונה הבאה' }).click();
  await sheet(phone.page).getByRole('button', { name: 'להציג ראשונה' }).click();
  await expect(sheet(phone.page)).toContainText('1 מתוך 2');
  await expect.poll(async () => (await looks(phone.page, '.hero .photo img')).w).toBe(800);
  await expect.poll(() => { const p = sharedStores(home).photos as Array<{ w: number; main: number }>; return p.reduce((a, b) => (b.main > a.main ? b : a)).w; }).toBe(1200);
  await turn(ipad.page, 'visible'); await expect.poll(async () => (await looks(ipad.page, '.hero .photo img')).w).toBe(800);

  phone.page.on('dialog', d => void d.accept());
  for (const left of [1, 0]) { await sheet(phone.page).getByRole('button', { name: 'מחיקה' }).click(); await expect.poll(() => home.photos.size).toBe(left * 2); }
  await expect(sheet(phone.page)).toHaveCount(0); await expect(frame(phone.page)).toHaveCount(0); await expect(phone.page.locator('.hero .art')).toBeVisible();
  expect(sharedStores(home).photos).toEqual([]);
  await turn(ipad.page, 'visible'); await expect(frame(ipad.page)).toHaveCount(0);
  await phone.context.close(); await ipad.context.close();
});

test('who has no key keeps photos on this device, and what is no photo is said', async ({ page }) => {
  await page.goto(`/#/cook/${GOULASH}`); await page.getByRole('button', { name: 'מוכנים, מתחילים' }).click();
  while (!(await page.getByText('להוסיף תמונה של מה שיצא').count())) await page.locator('.cook-nav .main-btn').last().click();
  await page.locator('input[type=file]').first().setInputFiles({ name: 'IMG_7.HEIC', mimeType: 'image/heic', buffer: Buffer.from('not a picture') });
  await expect(page.locator('.photo-problem')).toContainText('IMG_7.HEIC'); await expect(page.locator('.photo-problem')).toContainText('מהאייפון עצמו');
  await expect(page.locator('.cook-photo')).toHaveCount(0);
  await add(page, await picture(page, 600, 800, 'image/png')); await expect(page.locator('.cook-photo')).toBeVisible();
  await page.goto(`/#/${GOULASH}`); await page.reload(); await expect(frame(page)).toBeVisible();
  await frame(page).click(); await expect(sheet(page)).toContainText('רק במכשיר הזה'); await page.keyboard.press('Escape'); await expect(sheet(page)).toHaveCount(0);
});

test('an improvised dish takes its photos along when it is saved, and an adapted one has its own', async ({ page, context }) => {
  await fakeGitHub(context); await allowEditing(context);
  await page.goto('/#/mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soy--grain-rice'); await add(page, await picture(page, 1000, 750)); await expect(frame(page)).toBeVisible();
  await page.getByRole('button', { name: 'לשמור במתכונים שלי' }).click(); await expect(page).toHaveURL(/#\/own-/);
  await expect(frame(page)).toBeVisible(); await page.reload(); await expect(frame(page)).toBeVisible();
  await page.goto(`/#/${GOULASH}--fit-hot2`); await expect(page.locator('.hero .art')).toBeVisible(); await expect(frame(page)).toHaveCount(0);
  await add(page, await picture(page, 1000, 750)); await expect(frame(page)).toBeVisible();
  await page.goto(`/#/${GOULASH}`); await expect(page.locator('.hero .art')).toBeVisible(); await expect(frame(page)).toHaveCount(0);
});
