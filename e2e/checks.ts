import type { Page } from '@playwright/test';

// SIZES=320x568,1920x1080 checks other sizes instead.
export const SIZES = process.env.SIZES?.split(',').map(s => s.split('x').map(Number) as [number, number])
  ?? [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [844, 390], [820, 1180], [1024, 690], [1180, 820], [1270, 627], [1440, 760], [1440, 900]] as const;

/** Everything wrong with the current screen, as readable sentences. */
export const problems = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  const name = (e: Element) => `${e.className || e.tagName} "${(e.textContent ?? '').trim().slice(0, 30)}"`;
  const visible = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  for (const e of [document.documentElement, ...document.querySelectorAll('.page, .desk-body, .col-items, .col-steps, .home, .home-side, .home-main, .box, .versions, .edit, .settings, .cook, .cook-main, .sheet, .pantry-main, .pantry-side, .pantry-ideas, .mix-main, .export-sheet')])
    if (e.scrollWidth > e.clientWidth + 1 && !/hidden|clip/.test(getComputedStyle(e).overflowX)) found.push(`scrolls sideways: ${name(e)}`);

  for (const e of document.querySelectorAll('button, a, summary')) {
    const r = e.getBoundingClientRect();
    if (visible(e) && (r.height < 43.5 || r.width < 43.5)) found.push(`small target ${Math.round(r.width)}×${Math.round(r.height)}: ${name(e)}`);
  }

  // Text drawn wider than its own box, or outside the window.
  const walker = document.createTreeWalker(document.getElementById('root')!, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent?.trim() || node.parentElement!.closest('.chips, .edit-labels, .timers')) continue; // the chips scroll sideways on purpose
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
  const obstacles = [...document.querySelectorAll('.jug-ball, .jug-marks, .bar, .art, .topbar button')].map(e => [e, e.getBoundingClientRect()] as const);
  for (const [t, a] of hero) for (const [o, b] of obstacles) if (overlap(a, b)) found.push(`hero text ${name(t)} is over ${o.className}`);
  for (const [i, [t, a]] of hero.entries()) for (const [u, b] of hero.slice(i + 1)) if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 12 && overlap(a, b)) found.push(`hero texts collide: ${name(t)} / ${name(u)}`);

  const appName = document.querySelector('.home h1 > span'), tools = document.querySelector('.home-tools');
  if (appName && tools && overlap(letters(appName), tools.getBoundingClientRect())) found.push('the buttons lie over the name of the app');
  // On the shopping list the name, the amount and what stands beside them keep apart.
  for (const row of document.querySelectorAll('.aisle li')) {
    const parts = [...row.querySelectorAll('.aisle-name, .aisle-amount, .aisle-pic svg, .aisle-pic img, .aisle-drop, .aisle-need, .tick')].map(e => [e, e.matches('.aisle-name, .aisle-amount') ? letters(e) : e.getBoundingClientRect()] as const);
    for (const [i, [e, a]] of parts.entries()) for (const [f, b] of parts.slice(i + 1)) if (overlap(a, b)) found.push(`shopping row collides: ${name(e)} / ${name(f)}`);
  }

  for (const tab of document.querySelectorAll('.card-tab')) {
    const art = tab.querySelector('img')!.getBoundingClientRect(), box = tab.getBoundingClientRect();
    for (const t of tab.querySelectorAll('.card-name, .card-count')) {
      const r = letters(t);
      if (overlap(r, art)) found.push(`card text over its drawing: ${name(t)}`);
      if (r.top < box.top || r.bottom > box.bottom + 1) found.push(`card text cut: ${name(t)}`);
    }
  }
  for (const e of document.querySelectorAll('.versions a, .dish-versions a, .chips button, .views button, .cook-nav button, .timer-steps button, .timer-actions button, .jar-name, .mix-options button, .mix-foot > *, .filter-foot button, .sounds-list button, .sounds-volume button, .export-views button, .export-way, .topbar-export, .import-go button, .shop-btn, .shop-state a, .shopping-recipes a, .aisle-need, .shopping-title h1, .history-tabs a, .past-list .main-btn'))
    if (e.scrollWidth > e.clientWidth + 1) found.push(`label cut: ${name(e)}`);

  for (const item of document.querySelectorAll('.item')) {
    const parts = [...item.querySelectorAll('.item-amount, .item-name, .item-metric, .vessels')].map(e => [e, e.classList.contains('vessels') ? e.getBoundingClientRect() : letters(e)] as const);
    for (const [i, [e, a]] of parts.entries()) for (const [f, b] of parts.slice(i + 1)) if (overlap(a, b)) found.push(`ingredient texts collide: ${name(e)} / ${name(f)}`);
  }
  // A timer's button must not lie over the words of its step.
  for (const b of document.querySelectorAll('.steps .timer-btn')) {
    const r = letters(b);
    for (const t of b.closest('.step')!.querySelectorAll('.step-verb, h3, .step-text')) if (overlap(r, letters(t))) found.push(`timer over the text: ${name(t)}`);
  }
  return [...new Set(found)];
});

/** Lets fonts and drawings finish, so that what is measured is what is seen. */
export const settle = (page: Page) => page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));

/** Collects script errors and failed downloads. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
