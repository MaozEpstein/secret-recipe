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

/** The same ten colours, lighter: the blue is sky blue, the red is coral. */
const SOFT: Record<CategoryId, Colours> = {
  cakes: { hero: '#FFC2CF', heroSoft: '#FFE2E8', deep: '#6F2148', deep2: '#4E1332', line: '#8A3A63', pop: '#FFE681' },
  meat: { hero: '#FBA093', heroSoft: '#FDD1CB', deep: '#5D1317', deep2: '#3E0A0E', line: '#7E2E33', pop: '#FFE2BE' },
  dairy: { hero: '#A9D8F8', heroSoft: '#D6ECFC', deep: '#193C7A', deep2: '#0F2654', line: '#3A5796', pop: '#FFF6D3' },
  soups: { hero: '#FFC089', heroSoft: '#FFE1C6', deep: '#70320E', deep2: '#4D1F07', line: '#8E4B26', pop: '#FFEECA' },
  salads: { hero: '#B4E09C', heroSoft: '#DBF0CF', deep: '#215232', deep2: '#123620', line: '#3C6B53', pop: '#FFF4BA' },
  breads: { hero: '#FADB88', heroSoft: '#FDEEC6', deep: '#614013', deep2: '#422909', line: '#7C5930', pop: '#FFF4E0' },
  fish: { hero: '#8FD9D9', heroSoft: '#C9EDED', deep: '#0D484D', deep2: '#082F34', line: '#2F6468', pop: '#FFE8D1' },
  sides: { hero: '#D8C8F8', heroSoft: '#ECE5FC', deep: '#462B72', deep2: '#2E1950', line: '#634C8E', pop: '#FFEEA7' },
  spreads: { hero: '#D8D98C', heroSoft: '#ECEDC8', deep: '#454712', deep2: '#2D2F09', line: '#60622A', pop: '#FFF7D6' },
  drinks: { hero: '#C4F0E3', heroSoft: '#E3F8F2', deep: '#1E555C', deep2: '#113940', line: '#366872', pop: '#FFD6DF' },
};

export const PALETTES = { strong: STRONG, soft: SOFT };
export type PaletteId = keyof typeof PALETTES;

/** The categories in the colours that are in use now. src/theme/palette.ts changes them. */
export const CATEGORIES = Object.fromEntries(CATEGORY_IDS.map(id => [id, { name: NAMES[id], ...STRONG[id] }])) as Record<CategoryId, Category>;
