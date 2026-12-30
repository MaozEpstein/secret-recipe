import type { Recipe } from '../domain/recipe';
import { CATEGORIES, type CategoryId } from '../theme/categories';

const files = import.meta.glob<string>(['../assets/dishes/*.svg', '../assets/categories/*.svg'], { eager: true, query: '?url', import: 'default' });

function urlOf(path: string): string {
  const url = files[`../assets/${path}.svg`];
  if (!url) throw new Error(`No drawing "${path}" in src/assets`);
  return url;
}

export const categoryArtUrl = (id: CategoryId) => urlOf(`categories/${id}`);

/** The dish's own drawing, or its category's when it has none. */
export function pictureOf({ illustration, category }: Recipe) {
  // A recipe may arrive before the version of the app that has its drawing.
  const own = illustration && files[`../assets/dishes/${illustration.id}.svg`];
  if (own) return { url: own, alt: illustration.alt, whole: Boolean(illustration.whole) };
  return { url: categoryArtUrl(category), alt: CATEGORIES[category].name, whole: false };
}
