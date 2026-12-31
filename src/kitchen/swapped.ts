/* A dish that was changed for another one in the middle: the phone's back button should not bring the old one back. */

const now = new Map<string, string>();
export const rememberSwap = (from: string, to: string) => { now.delete(to); now.set(from, to); };

const idOf = (url: string) => decodeURIComponent(url.split('#/')[1] ?? '').replace(/^(cook|improvise)\//, '');
/** Straight from the new dish to the old one is only possible by going back. The address that should open in its place; null when it is as it should be. */
export function afterSwap(oldURL: string, newURL: string): string | null {
  try {
    const from = idOf(oldURL), to = idOf(newURL), kept = now.get(to);
    return kept && kept === from ? newURL.split('#')[1]!.replace(to, kept) : null;
  } catch { return null; }
}
