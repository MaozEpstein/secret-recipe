import type { Recipe } from '../recipe';

type Source = Recipe['source'];

/** The address in what was pasted, when there is nothing else in it: a link, or a link with the few words that phones add. */
export function addressIn(text: string): string | null {
  const t = text.trim();
  const bare = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/\S*$/i.test(t) ? `https://${t}` : t;
  const found = /https?:\/\/[^\s<>"]+/i.exec(bare)?.[0];
  return found && URL.canParse(found) && bare.length - found.length < 160 && !/\n.*\n.*\n/.test(t) ? clean(found) : null;
}

/** Without what is added in order to follow people. */
function clean(address: string): string {
  const url = new URL(address);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|igsh|igshid|mc_|ref$|si$)/i.test(key)) url.searchParams.delete(key);
  return url.href;
}

/** A post on Instagram, and the address at which Instagram lets other apps show it. */
export function instagramPost(address: string): { url: string; embed: string } | null {
  const m = /^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i.exec(address);
  if (!m) return null;
  const url = `https://www.instagram.com/${/^reel/i.test(m[1]!) ? 'reel' : m[1]!.toLowerCase()}/${m[2]}/`;
  return { url, embed: `${url}embed/captioned/` };
}
export const isInstagram = (address: string) => /(^|\.)instagram\.com$/i.test(new URL(address).hostname);

const NAMES: Record<string, string> = { mako: 'mako', kikar: 'כיכר השבת', foody: 'פודי', bishulim: 'בישולים', krutit: 'קרוטית', ynet: 'ynet', walla: 'וואלה', '10dakot': '10 דקות', hashulchan: 'השולחן', nikib: 'ניקי ב', oogio: 'עוגיו.נט', tiktok: 'טיקטוק', facebook: 'פייסבוק' };

/** How a recipe from there is called beside the other versions of its dish. */
export function sourceOf(address: string | null): Source {
  if (!address) return { kind: 'own', label: 'שלי' };
  if (isInstagram(address)) return { kind: 'instagram', label: 'אינסטגרם', url: address };
  const parts = new URL(address).hostname.replace(/^(www|m)\./, '').split('.');
  while (parts.length > 1 && /^(com|co|net|org|il|uk|info|blog|tv|me|io|fr|it|de|es|au|ca|gov|ac|muni)$/i.test(parts.at(-1)!)) parts.pop();
  const site = parts.at(-1)!;
  return { kind: 'web', label: NAMES[site] ?? site.slice(0, 14), url: address };
}
