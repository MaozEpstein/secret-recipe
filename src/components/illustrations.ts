const files = import.meta.glob<string>('../assets/dishes/*.svg', { eager: true, query: '?url', import: 'default' });

export function illustrationUrl(id: string): string {
  const url = files[`../assets/dishes/${id}.svg`];
  if (!url) throw new Error(`No illustration "${id}" in src/assets/dishes`);
  return url;
}
