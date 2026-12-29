import { expect, test, type Page } from '@playwright/test';

// SIZES=320x568,1920x1080 checks other sizes instead.
const SIZES = process.env.SIZES?.split(',').map(s => s.split('x').map(Number) as [number, number])
  ?? [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [844, 390], [820, 1180], [1024, 690], [1180, 820], [1440, 760], [1440, 900]] as const;
const RECIPES = ['lemon-cake', 'meatballs', 'challah'];
const VIEWS = { items: 'מצרכים', short: 'קצר', detailed: 'מפורט' };
const SCALES = [1, 1.25, 3.75];

/** Everything wrong with the current screen, as readable sentences. */
const problems = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  const name = (e: Element) => `${e.className || e.tagName} "${(e.textContent ?? '').trim().slice(0, 30)}"`;
  const visible = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  for (const e of [document.documentElement, ...document.querySelectorAll('.page, .desk-body, .col-items, .col-steps')])
    if (e.scrollWidth > e.clientWidth + 1) found.push(`scrolls sideways: ${name(e)}`);

  for (const e of document.querySelectorAll('button, a')) {
    const r = e.getBoundingClientRect();
    if (visible(e) && (r.height < 43.5 || r.width < 43.5)) found.push(`small target ${Math.round(r.width)}×${Math.round(r.height)}: ${name(e)}`);
  }

  // Text drawn wider than its own box, or outside the window.
  const walker = document.createTreeWalker(document.getElementById('root')!, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    if (r.left < -1 || r.right > innerWidth + 1) found.push(`outside the window: "${node.textContent}"`);
    if (parseFloat(getComputedStyle(node.parentElement!).fontSize) < 14) found.push(`tiny text: "${node.textContent}"`);
  }

  const overlap = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  /** Where the letters are, rather than the box around them. */
  const letters = (e: Element) => {
    const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const rects: DOMRect[] = [];
    while (texts.nextNode()) { const r = document.createRange(); r.selectNodeContents(texts.currentNode); rects.push(...r.getClientRects()); }
    const left = Math.min(...rects.map(r => r.left)), top = Math.min(...rects.map(r => r.top));
    return new DOMRect(left, top, Math.max(...rects.map(r => r.right)) - left, Math.max(...rects.map(r => r.bottom)) - top);
  };
  const textRects = (sel: string) => [...document.querySelectorAll(sel)].map(e => [e, letters(e)] as const);
  const hero = textRects('.title h1, .facts > span, .topbar a span, .sample');
  const obstacles = [...document.querySelectorAll('.jug-ball, .jug-marks, .bar, .art')].map(e => [e, e.getBoundingClientRect()] as const);
  for (const [t, a] of hero) for (const [o, b] of obstacles) if (overlap(a, b)) found.push(`hero text ${name(t)} is over ${o.className}`);
  for (const [i, [t, a]] of hero.entries()) for (const [u, b] of hero.slice(i + 1)) if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 12 && overlap(a, b)) found.push(`hero texts collide: ${name(t)} / ${name(u)}`);

  for (const item of document.querySelectorAll('.item')) {
    const parts = [...item.querySelectorAll('.item-amount, .item-name, .item-metric, .vessels')].map(e => [e, e.classList.contains('vessels') ? e.getBoundingClientRect() : letters(e)] as const);
    for (const [i, [e, a]] of parts.entries()) for (const [f, b] of parts.slice(i + 1)) if (overlap(a, b)) found.push(`ingredient texts collide: ${name(e)} / ${name(f)}`);
  }
  return [...new Set(found)];
});

for (const [width, height] of SIZES)
  for (const id of RECIPES)
    test(`${width}×${height} ${id}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      const found: string[] = [];
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      for (const [view, label] of Object.entries(VIEWS))
        for (const scale of SCALES) {
          // Moving through the list screen re-reads the saved state without loading the page again.
          await page.evaluate(() => { location.hash = '#/'; });
          await expect(page.locator('.book')).toBeVisible();
          await page.evaluate(([recipe, value]) => { localStorage.setItem(`secret-recipe:${recipe}`, value!); location.hash = `#/${recipe}`; }, [id, JSON.stringify({ scale, view, ticked: [] })]);
          await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true');
          if (view === 'short') { const fold = page.locator('.fold'); if (await fold.count()) await fold.click(); }
          await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
          found.push(...(await problems(page)).map(p => `${view} ×${scale}: ${p}`));
          if (scale === 1.25 && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}-${width}x${height}-${view}.png` });
        }
      expect({ errors, found }).toEqual({ errors: [], found: [] });
    });
