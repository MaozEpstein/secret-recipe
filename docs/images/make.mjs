/*
 * Takes the pictures of the README again: npm run build && npx vite preview, and in another window: node docs/images/make.mjs
 * Two kinds: screens of the app, and those screens arranged on a coloured ground.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const APP = process.env.APP ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('.', import.meta.url));
const PHONE = { width: 390, height: 844 }, DESK = { width: 1280, height: 800 };
const AT_HOME = ['salt', 'blackpepper', 'oil', 'oliveoil', 'onion', 'garlic', 'carrot', 'tomato', 'chickenbreast', 'eggs', 'rice', 'lemon', 'pepper', 'soy', 'honey'];
const CAPTION = 'עוגיות טחינה של שבת 🍪\nמצרכים (ל-20 עוגיות):\n• כוס טחינה גולמית\n• 200 גרם חמאה רכה\n• 2 וחצי כוסות קמח\n• 1/2 כוס סוכר\n• מלח\nאופן ההכנה:\n1. מחממים תנור ל-170 מעלות.\n2. מערבבים את החמאה, הסוכר והטחינה 3 דקות.\n3. מוסיפים את הקמח והמלח.\n4. אופים 12-15 דקות עד שהשוליים מזהיבים.';

const browser = await chromium.launch({ channel: 'msedge' });
const shots = {};
/** One screen of the app, after what `act` does in it. */
async function shot(name, path, size, act, colours = 'soft') {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2, locale: 'he-IL', serviceWorkers: 'block' });
  // Nothing is sent anywhere: the key is not a real one, and GitHub is not reached.
  await context.route('https://api.github.com/**', route => route.abort());
  await context.addInitScript(([stock, look]) => { localStorage.setItem('secret-recipe:stock', JSON.stringify(stock)); localStorage.setItem('secret-recipe:look', look); if (location.hash.startsWith('#/import')) localStorage.setItem('secret-recipe:key', 'none'); }, [AT_HOME, colours]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  try {
    await page.goto(`${APP}/${path}`);
    await page.waitForTimeout(900);
    await act?.(page);
    await page.waitForTimeout(700);
    shots[name] = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
  } catch (e) { console.log(name, e.message.split('\n')[0]); }
  await context.close();
}

await Promise.all([
  shot('desk', '#/savta-orange-cake', DESK),
  shot('deskHome', '#/category/meat', DESK),
  shot('home', '#/', PHONE),
  shot('homeStrong', '#/', PHONE, undefined, 'strong'),
  shot('recipe', '#/moroccan-fish', PHONE),
  shot('recipeStrong', '#/moroccan-fish', PHONE, undefined, 'strong'),
]);
await Promise.all([
  shot('search', '#/', PHONE, async p => { await p.locator('.search-field input').fill('עוף בלי ביצים עד שעה'); }),
  shot('double', '#/savta-orange-cake', PHONE, async p => { for (let k = 0; k < 4; k++) await p.getByRole('button', { name: /להגדיל|יותר|להוסיף רבע/ }).first().click(); await p.locator('.fold, .items-toggle, button[aria-expanded]').filter({ hasText: 'מצרכים' }).first().click(); }),
  shot('cook', '#/cook/moroccan-fish', PHONE),
  shot('pantry', '#/pantry', PHONE),
  shot('ideas', '#/pantry/ideas', PHONE),
  shot('mix', '#/pantry/ideas', PHONE, async p => { await p.locator('.mixes a').first().click(); }),
  shot('import', '#/import', PHONE, async p => { await p.getByRole('textbox').fill('https://www.mako.co.il/מתכון-לשקשוקה'); }),
  shot('form', '#/import', PHONE, async p => { await p.getByRole('textbox').fill(CAPTION); await p.getByRole('button', { name: 'להמשיך' }).click(); }),
  shot('share', '#/savta-beef-goulash', PHONE, async p => { await p.locator('.topbar-export').click(); }),
]);
const toBuy = async p => { await p.evaluate(() => localStorage.setItem('secret-recipe:shopping', JSON.stringify({ recipes: [['savta-challah', 1], ['savta-orange-cake', 1], ['savta-vegetable-soup', 1]].map(([id, scale]) => ({ id, scale })), own: [{ id: 'a', text: 'נייר סופג' }], done: {}, need: [] }))); await p.evaluate(() => localStorage.setItem('secret-recipe:stock', '["oil","salt","flour","blackpepper"]')); await p.reload(); await p.waitForTimeout(700); };
await Promise.all([
  shot('toList', '#/savta-orange-cake', PHONE, async p => { await p.locator('.shop-btn').first().click(); }),
  shot('shopping', '#/shopping', PHONE, toBuy),
  shot('taken', '#/shopping', PHONE, async p => { await toBuy(p); for (let k = 0; k < 4; k++) await p.locator('.shopping-aisles .aisle-row').first().click(); await p.locator('.aisle-done').evaluate(e => e.scrollIntoView({ block: 'center' })); }),
]);

/** "להתאים אלי" with two directions chosen in it. */
const choose = async p => {
  await p.getByRole('button', { name: 'להתאים אלי' }).click();
  const window = p.locator('.fit-sheet'), press = name => window.getByRole('button', { name }).click();
  await press(/^אופי/);
  await press('עם יותר רוטב, קצת');
  await press(/^טעם/);
  await press('חריף יותר, הרבה');
};
await Promise.all([
  shot('fitChoose', '#/savta-beef-goulash', PHONE, choose),
  shot('fitSee', '#/savta-beef-goulash', PHONE, async p => { await choose(p); await p.getByRole('button', { name: 'לראות מה ישתנה' }).click(); }),
  shot('fitDone', '#/savta-beef-goulash--fit-hot2-sauce1', PHONE),
]);

/* ---------- arranging ---------- */

const icon = `data:image/svg+xml;base64,${readFileSync(new URL('../../public/icon.svg', import.meta.url)).toString('base64')}`;
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.route(`${APP}/__picture`, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }));
async function arrange(name, width, height, ground, inside) {
  await page.setViewportSize({ width, height });
  await page.goto(`${APP}/__picture`);
  await page.setContent(`<html dir="rtl"><link rel="stylesheet" href="${APP}/node_modules/@fontsource-variable/fredoka/index.css"><link rel="stylesheet" href="${APP}/node_modules/@fontsource-variable/rubik/index.css"><style>
    * { box-sizing: border-box; margin: 0; } body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: ${ground}; color: #1c2450; font-family: 'Rubik Variable', Arial, sans-serif; }
    .phone { width: 300px; border: 9px solid #1c2450; border-radius: 44px; overflow: hidden; background: #fff; } .phone img { display: block; width: 100%; }
    .desk { border: 11px solid #1c2450; border-radius: 24px; overflow: hidden; background: #fff; } .desk img { display: block; width: 100%; }
    .row { display: flex; justify-content: center; gap: 62px; padding-top: 44px; } figure { width: 300px; } figcaption { margin-top: 20px; text-align: center; font: 600 29px 'Fredoka Variable', 'Rubik Variable', sans-serif; }
    h1 { font: 700 100px/0.98 'Fredoka Variable', 'Rubik Variable', sans-serif; } .at { position: absolute; }
  </style>${inside}</html>`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 88 });
}
const phone = s => `<div class="phone"><img src="${shots[s]}"></div>`;
const row = all => `<div class="row">${all.map(([s, text]) => `<figure>${phone(s)}<figcaption>${text}</figcaption></figure>`).join('')}</div>`;

await arrange('hero', 1600, 860, '#FFD94A', `
  <div class="at" style="right:90px;top:92px"><img src="${icon}" style="width:150px;display:block;border-radius:36px"><h1 style="margin-top:34px">המתכון<br>הסודי</h1><p style="margin-top:26px;font-size:33px;line-height:1.35;max-width:470px">מתכונים שמבשלים איתך: משנים כמויות, מציעים תחליפים ועוזרים לאלתר.</p></div>
  <div class="at desk" style="left:-70px;top:84px;width:930px"><img src="${shots.desk}"></div>
  <div class="at" style="left:720px;top:236px">${phone('home')}</div>`);
await arrange('cook', 1200, 800, '#54DAD8', row([['recipe', 'רואים'], ['double', 'משנים כמות'], ['cook', 'מבשלים']]));
await arrange('adapt', 1200, 800, '#FFD94A', row([['fitChoose', 'בוחרים כיוון'], ['fitSee', 'רואים מה ישתנה'], ['fitDone', 'מבשלים']]));
await arrange('improvise', 1200, 800, '#FFB36E', row([['pantry', 'מה יש בבית'], ['ideas', 'מה אפשר להכין'], ['mix', 'מאלתרים']]));
await arrange('shopping', 1200, 800, '#A3E57A', row([['toList', 'מוסיפים מתכון'], ['shopping', 'רואים מה לקנות'], ['taken', 'מסמנים בחנות']]));
await arrange('import', 1200, 800, '#CEB5FD', row([['import', 'קישור או טקסט'], ['form', 'הטופס מתמלא'], ['share', 'שולחים הלאה']]));
await arrange('search', 1600, 860, '#FFAFC1', `<div class="at desk" style="left:70px;top:70px;width:1060px"><img src="${shots.deskHome}"></div><div class="at" style="right:80px;top:110px">${phone('search')}</div>`);
await arrange('colours', 1600, 800, 'linear-gradient(90deg, #F4F6FC 50%, #FFD94A 50%)', row([['home', 'מעודנים'], ['recipe', 'מעודנים'], ['recipeStrong', 'חזקים'], ['homeStrong', 'חזקים']]));
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 2000))]);
process.exit(0);
