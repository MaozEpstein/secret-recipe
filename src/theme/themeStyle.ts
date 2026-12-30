import type { CSSProperties } from 'react';
import { PALETTES, type CategoryId, type PaletteId } from './categories';
import { palette } from './palette';

/** Mixed with white: 0 is white, 1 is the colour itself. */
const tint = (hex: string, part: number) => `#${[1, 3, 5].map(i => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * part).toString(16).padStart(2, '0')).join('')}`;

/**
 * The ground behind names. This is what makes the gentle look gentle: its colours are not faded, they stand
 * in full around the drawings, and the ground of the words is light. In the strong look the whole ground is the colour.
 */
export const fieldOf = (category: CategoryId, look: PaletteId = palette()) =>
  (look === 'soft' ? tint(PALETTES.soft[category].heroSoft, 0.72) : PALETTES.strong[category].hero);

/** The category's colours as CSS variables, set once on the screen's root. */
export function themeStyle(category: CategoryId, look: PaletteId = palette()): CSSProperties {
  const c = PALETTES[look][category];
  return {
    '--field': fieldOf(category, look), '--edge': look === 'soft' ? c.hero : c.deep,
    '--hero': c.hero, '--hero-soft': c.heroSoft, '--deep': c.deep, '--deep2': c.deep2, '--line': c.line, '--pop': c.pop,
  } as CSSProperties;
}
