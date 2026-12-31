/* A dish that was changed for another one in the middle: the phone's back button should not bring the old one back. */

const now = new Map<string, string>();
export const rememberSwap = (from: string, to: string) => {
  // Changed twice: going back from the third dish does not find the first one either.
  for (const [a, b] of now) if (b === from) now.set(a, to);
  now.delete(to); now.set(from, to);
};
/** Somebody goes to that very dish, as from its timer. */
export const forgetSwap = (id: string) => { now.delete(id); };

const idOf = (url: string) => decodeURIComponent(url.split('#/')[1] ?? '').replace(/^(cook|improvise|dish)\//, '');
/** Straight from the new dish to the old one is only possible by going back. The address that should open in its place; null when it is as it should be. */
export function afterSwap(oldURL: string, newURL: string): string | null {
  try {
    const from = idOf(oldURL), to = idOf(newURL), kept = now.get(to);
    return kept && kept === from ? newURL.split('#')[1]!.replace(to, kept) : null;
  } catch { return null; }
}
