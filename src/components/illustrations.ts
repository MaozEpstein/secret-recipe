import type { CategoryId } from '../theme/categories';

const files = import.meta.glob<string>(['../assets/dishes/*.svg', '../assets/categories/*.svg'], { eager: true, query: '?url', import: 'default' });

function urlOf(path: string): string {
  const url = files[`../assets/${path}.svg`];
  if (!url) throw new Error(`No drawing "${path}" in src/assets`);
  return url;
}

export const illustrationUrl = (id: string) => urlOf(`dishes/${id}`);
export const categoryArtUrl = (id: CategoryId) => urlOf(`categories/${id}`);
