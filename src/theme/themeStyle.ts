import type { CSSProperties } from 'react';
import { CATEGORIES, type CategoryId } from './categories';

/** The category's colours as CSS variables, set once on the screen's root. */
export function themeStyle(category: CategoryId): CSSProperties {
  const c = CATEGORIES[category];
  return {
    '--hero': c.hero, '--hero-soft': c.heroSoft, '--deep': c.deep, '--deep2': c.deep2, '--line': c.line, '--pop': c.pop,
  } as CSSProperties;
}
