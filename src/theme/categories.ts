export const CATEGORY_IDS = [
  'cakes', 'meat', 'dairy', 'soups', 'salads', 'breads', 'fish', 'sides', 'spreads', 'drinks',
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

export const CATEGORIES: Record<CategoryId, Category> = {
  cakes: { name: 'עוגות וקינוחים', hero: '#FF9DB0', heroSoft: '#FFCBD6', deep: '#5A0F38', deep2: '#3F0727', line: '#8A3A63', pop: '#FFDD57' },
  meat: { name: 'בשר ועוף', hero: '#F4604F', heroSoft: '#FFB1A3', deep: '#46080F', deep2: '#2E0308', line: '#7E2E33', pop: '#FFD9A8' },
  dairy: { name: 'חלבי', hero: '#6DB1FF', heroSoft: '#C3E0FF', deep: '#0D2A66', deep2: '#071A45', line: '#3A5796', pop: '#FFF3C4' },
  soups: { name: 'מרקים', hero: '#FF9A3C', heroSoft: '#FFD0A0', deep: '#5B2207', deep2: '#3D1402', line: '#8E4B26', pop: '#FFE9B8' },
  salads: { name: 'סלטים וירקות', hero: '#86CF62', heroSoft: '#CDEFB9', deep: '#123F2B', deep2: '#08291A', line: '#3C6B53', pop: '#FFF0A3' },
  breads: { name: 'לחמים ומאפים', hero: '#F6C445', heroSoft: '#FFE7A6', deep: '#4B2C0C', deep2: '#321B04', line: '#7C5930', pop: '#FFF1D6' },
  // Proposed in planning, not yet seen by the owner.
  fish: { name: 'דגים', hero: '#3DBFC2', heroSoft: '#B4EAEA', deep: '#06363B', deep2: '#032328', line: '#2F6468', pop: '#FFE1C2' },
  sides: { name: 'תוספות, אורז ופסטה', hero: '#C3A6F5', heroSoft: '#E4D7FC', deep: '#33195E', deep2: '#210D42', line: '#634C8E', pop: '#FFE98A' },
  spreads: { name: 'ממרחים, רטבים וחמוצים', hero: '#BDBE48', heroSoft: '#E6E7AE', deep: '#33350A', deep2: '#212304', line: '#60622A', pop: '#FFF4C9' },
  drinks: { name: 'משקאות', hero: '#9FE8D2', heroSoft: '#D6F7EC', deep: '#0B3F4A', deep2: '#052A33', line: '#366872', pop: '#FFC9D4' },
};
