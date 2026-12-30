/** In the order of the cards on the home screen. */
export const CATEGORY_IDS = [
  'meat', 'soups', 'salads', 'dairy', 'breads', 'cakes', 'sides', 'fish', 'spreads', 'drinks',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface Category {
  name: string;
  /** Background field at the top of the screen. */
  hero: string;
  /** Lighter fill on the hero: the jug's glass, notes, marked amounts. */
  heroSoft: string;
  /** Text and strokes on every light colour, and the active state. */
  deep: string;
  deep2: string;
  /** Secondary text on white. */
  line: string;
  /** The jug's liquid, and text on `deep`. */
  pop: string;
}

type Colours = Omit<Category, 'name'>;

const NAMES: Record<CategoryId, string> = {
  cakes: 'עוגות וקינוחים',
  meat: 'בשר ועוף',
  dairy: 'חלבי',
  soups: 'מרקים',
  salads: 'סלטים וירקות',
  breads: 'לחמים ומאפים',
  fish: 'דגים',
  sides: 'תוספות, אורז ופסטה',
  spreads: 'ממרחים, רטבים וחמוצים',
  drinks: 'משקאות',
};

/** The first palette, approved with the design. It is never changed: another look is another palette beside it. */
const STRONG: Record<CategoryId, Colours> = {
  cakes: { hero: '#FF9DB0', heroSoft: '#FFCBD6', deep: '#5A0F38', deep2: '#3F0727', line: '#8A3A63', pop: '#FFDD57' },
  meat: { hero: '#F4604F', heroSoft: '#FFB1A3', deep: '#46080F', deep2: '#2E0308', line: '#7E2E33', pop: '#FFD9A8' },
  dairy: { hero: '#6DB1FF', heroSoft: '#C3E0FF', deep: '#0D2A66', deep2: '#071A45', line: '#3A5796', pop: '#FFF3C4' },
  soups: { hero: '#FF9A3C', heroSoft: '#FFD0A0', deep: '#5B2207', deep2: '#3D1402', line: '#8E4B26', pop: '#FFE9B8' },
  salads: { hero: '#86CF62', heroSoft: '#CDEFB9', deep: '#123F2B', deep2: '#08291A', line: '#3C6B53', pop: '#FFF0A3' },
  breads: { hero: '#F6C445', heroSoft: '#FFE7A6', deep: '#4B2C0C', deep2: '#321B04', line: '#7C5930', pop: '#FFF1D6' },
  fish: { hero: '#3DBFC2', heroSoft: '#B4EAEA', deep: '#06363B', deep2: '#032328', line: '#2F6468', pop: '#FFE1C2' },
  sides: { hero: '#C3A6F5', heroSoft: '#E4D7FC', deep: '#33195E', deep2: '#210D42', line: '#634C8E', pop: '#FFE98A' },
  spreads: { hero: '#BDBE48', heroSoft: '#E6E7AE', deep: '#33350A', deep2: '#212304', line: '#60622A', pop: '#FFF4C9' },
  drinks: { hero: '#9FE8D2', heroSoft: '#D6F7EC', deep: '#0B3F4A', deep2: '#052A33', line: '#366872', pop: '#FFC9D4' },
};

/** The same ten colours, lighter and fresh: the blue is sky blue, the red is coral. Lighter, but not mixed with white, which made them pale. */
const SOFT: Record<CategoryId, Colours> = {
  cakes: { hero: '#FFAFC1', heroSoft: '#FEDCE3', deep: '#6A1D44', deep2: '#490E2E', line: '#8A3A63', pop: '#FFDD57' },
  meat: { hero: '#FF8579', heroSoft: '#FFCDC7', deep: '#571115', deep2: '#38080C', line: '#7E2E33', pop: '#FFD9A8' },
  dairy: { hero: '#7CCDFF', heroSoft: '#D2ECFE', deep: '#173875', deep2: '#0C224E', line: '#3A5796', pop: '#FFF3C4' },
  soups: { hero: '#FFB36E', heroSoft: '#FFDEC2', deep: '#6B2E0C', deep2: '#471B05', line: '#8E4B26', pop: '#FFE9B8' },
  salads: { hero: '#A3E179', heroSoft: '#DAF5C9', deep: '#1E4D30', deep2: '#0E311E', line: '#3C6B53', pop: '#FFF0A3' },
  breads: { hero: '#FDD55B', heroSoft: '#FFEEBC', deep: '#5C3B12', deep2: '#3C2307', line: '#7C5930', pop: '#FFF1D6' },
  fish: { hero: '#54DAD8', heroSoft: '#C4F5F3', deep: '#0C4448', deep2: '#062B30', line: '#2F6468', pop: '#FFE1C2' },
  sides: { hero: '#CEB5FD', heroSoft: '#EAE0FF', deep: '#41276D', deep2: '#29154B', line: '#634C8E', pop: '#FFE98A' },
  spreads: { hero: '#D2D756', heroSoft: '#F0F4BF', deep: '#414310', deep2: '#292B07', line: '#60622A', pop: '#FFF4C9' },
  drinks: { hero: '#A4F3D9', heroSoft: '#DEFBF1', deep: '#1A5058', deep2: '#0D343B', line: '#366872', pop: '#FFC9D4' },
};

export const PALETTES = { strong: STRONG, soft: SOFT };
export type PaletteId = keyof typeof PALETTES;

/** The categories in the colours that are in use now. src/theme/palette.ts changes them. */
export const CATEGORIES = Object.fromEntries(CATEGORY_IDS.map(id => [id, { name: NAMES[id], ...SOFT[id] }])) as Record<CategoryId, Category>;
