import { useMemo } from 'react';
import { DIETS, type DietId } from '../domain/diet';
import { EATING, eatingOf, type EatingId } from '../domain/fit';
import { NO_LIMITS, type Limits, type Wish } from '../domain/mix/choose';
import { clampScale } from '../domain/scaling';
import { stockItem } from '../domain/stock';
import { kept } from './kept';
import { toggleStock, useStock } from './stock';
import { useEvening } from './today';

/* What tonight asks for: who does not eat what, how much time there is, what has to be used up, and for how many. */

const strings = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);

/** What somebody at the table does not eat. It stays until it is changed: an allergy is not only for tonight. */
const without = kept<DietId[]>('secret-recipe:without', s => strings(s).filter((id): id is DietId => DIETS.some(d => d.id === id)));
/** What has no button: "עגבניות". */
const withoutFoods = kept<string[]>('secret-recipe:without-foods', s => strings(s).slice(0, 30));
/** "צמחוני" and "טבעוני" are kept by themselves, so that going back to eating everything does not forget an allergy. */
const eating = kept<EatingId>('secret-recipe:eating', s => EATING.find(e => e.id === s)?.id ?? 'all');
/** Whether what does not suit is left out of the lists, and not only crossed out. */
const onlyFit = kept<boolean>('secret-recipe:only-fit', s => s === true);
export const useOnlyFit = onlyFit.use, setOnlyFit = onlyFit.set;
export const useEating = eating.use, setEating = eating.set;
/** Only what was marked one by one. */
export const useMarked = without.use;
/** Everything that is refused for good, by the settings. */
export const useStandingFoods = withoutFoods.use;
export function useStanding(): DietId[] {
  const how = eating.use(), marked = without.use();
  return useMemo(() => (how === 'all' ? marked : [...new Set<DietId>([...eatingOf(how).without, ...marked])]), [how, marked]);
}
export const addRefused = (diets: readonly DietId[], foods: readonly string[]) => { without.set([...new Set([...without.get(), ...diets])]); withoutFoods.set([...new Set([...withoutFoods.get(), ...foods])].slice(-30)); };
export const dropFood = (food: string) => withoutFoods.set(withoutFoods.get().filter(w => w !== food));
const HOURS_12 = 12 * 3_600_000;
interface Said { diets: DietId[]; /** What has no button of its own: "אלרגי לעגבניות". */ foods: string[]; at: number }
const NOTHING: Said = { diets: [], foods: [], at: 0 };
const isFresh = (s: Said) => Date.now() - s.at < HOURS_12;
/**
 * What a search said: "קציצות, אלרגי לביצים". It goes on from there to the dish that was opened, or the next press would bring the
 * eggs back. A phone that closes the app in the middle does not forget it.
 */
const said = kept<Said>('secret-recipe:said-without', s => { const { diets, foods, at } = (s ?? {}) as Partial<Said>; return typeof at === 'number' ? { diets: strings(diets).filter((id): id is DietId => DIETS.some(d => d.id === id)), foods: strings(foods), at } : NOTHING; });
export const sayWithout = ({ diets, foods }: { diets: readonly DietId[]; foods: readonly string[] } = NOTHING) => {
  const was = said.get();
  if (diets.length || foods.length || was.diets.length || was.foods.length) said.set({ diets: [...diets], foods: [...foods], at: Date.now() });
};
/** An app that stays open until the next evening forgets as well. */
const useNow = () => { useEvening(); const s = said.use(); return isFresh(s) ? s : NOTHING; };
/** Only what was said and is not remembered for good. */
export const useSaid = () => { const always = useStanding(); return useNow().diets.filter(d => !always.includes(d)); };
export const rememberSaid = (diets: readonly DietId[], foods: readonly string[]) => { addRefused(diets, foods); sayWithout({ diets: said.get().diets.filter(d => !diets.includes(d)), foods: said.get().foods.filter(w => !foods.includes(w)) }); };
/** What a search refused and has no button, and is not in the settings. */
export const useSaidFoods = () => { const always = withoutFoods.use(); return useNow().foods.filter(w => !always.includes(w)); };
/** Everything without a button that nobody should get now. */
export function useRefused(): string[] {
  const always = withoutFoods.use(), now = useNow();
  return useMemo(() => (now.foods.some(w => !always.includes(w)) ? [...new Set([...always, ...now.foods])] : always), [always, now]);
}
/** Everything that nobody should get now. */
export function useWithout(): DietId[] {
  const always = useStanding(), now = useNow();
  return useMemo(() => (now.diets.some(d => !always.includes(d)) ? [...new Set([...always, ...now.diets])] : always), [always, now]);
}
export const toggleWithout = (id: DietId) => {
  const on = without.get().includes(id) || (isFresh(said.get()) && said.get().diets.includes(id));
  without.set(on ? without.get().filter(d => d !== id) : [...without.get(), id]);
  if (on) sayWithout({ diets: said.get().diets.filter(d => d !== id), foods: said.get().foods });
};

type Tonight = Omit<Limits, 'diets'>;
/** Only until the app is closed: tomorrow there may be more time. */
const limits = kept<Tonight>(null, () => ({}));
export const useLimits = limits.use;
export const setLimits = (l: Tonight) => limits.set(l);

export const MOST_FIRST = 3;
const DAYS_3 = 3 * 86_400_000;
interface First { ids: string[]; at: number }
const isNow = (f: First) => Date.now() - f.at < DAYS_3;
/** What must be used up, in the order it was pressed. After three days it was used, or it was thrown away, and this is asked. */
const first = kept<First>('secret-recipe:use-first', s => {
  const { ids, at } = (s ?? {}) as Partial<First>;
  return typeof at === 'number' ? { ids: strings(ids).filter(id => stockItem(id)).slice(0, MOST_FIRST), at } : { ids: [], at: 0 };
});
/** Returns false when there are already as many as one evening can take. */
export function toggleFirst(id: string, have: ReadonlySet<string>): boolean {
  const ids = isNow(first.get()) ? first.get().ids.filter(x => have.has(x)) : [];
  if (!ids.includes(id) && ids.length >= MOST_FIRST) return false;
  first.set({ ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id], at: Date.now() });
  return true;
}
/** Only what is still on the shelves. */
export const useFirst = () => { const have = useStock(), f = first.use(); useEvening(); return isNow(f) ? f.ids.filter(id => have.has(id)) : []; };
/** What was to be used up days ago and is still on the shelves, for asking whether it is. */
export const useForgotten = () => { const have = useStock(), f = first.use(); useEvening(); return isNow(f) ? [] : f.ids.filter(id => have.has(id)); };
export function answerForgotten(ids: string[], isLeft: boolean) {
  first.set({ ids: [], at: 0 });
  if (!isLeft) for (const id of ids) toggleStock(id);
}

/** What is about tonight only: an allergy that was marked stays. */
export const forgetTonight = () => { limits.set({}); sayWithout(); first.set({ ids: [], at: 0 }); };

/** All of it together, for the chooser. */
export function useWish(): { wish: Wish; limits: Limits; first: string[] } {
  const diets = useWithout(), now = useLimits(), foods = useRefused(), must = useFirst();
  const ids = must.join();
  return useMemo(() => {
    const all: Limits = diets.length || foods.length || Object.keys(now).length ? { ...now, diets, foods } : NO_LIMITS, list = ids ? ids.split(',') : [];
    return { wish: { limits: all, first: list }, limits: all, first: list };
  }, [diets, foods, now, ids]);
}

/* ---------- for how many ---------- */

const usual = kept<number>('secret-recipe:mix-scale', s => (typeof s === 'number' && s > 0 ? clampScale(s) : 1));
/** "מרק ל-16" is for this dish only, and does not change for how many this home cooks. */
let guests: number | null = null, asked = false, wanted: readonly string[] = [];
/** What was asked for by name, "חזה עוף ל-6": a surprise keeps it. Another beginning forgets it. */
export const askFor = (ids: readonly string[]) => { wanted = ids; };
export const askedFor = () => wanted;
/** For how many this home cooks, whatever the last dish was. */
export const useUsualScale = usual.use;
export const mixScale = () => guests ?? usual.get();
/** `said`: the number was in the request. Changing it then is still about tonight. */
export const forGuests = (scale: number | null, said = asked) => { guests = scale === null ? null : clampScale(scale); asked = scale !== null && said; if (scale === null) wanted = []; };
export const setMixScale = (scale: number) => { if (asked) guests = clampScale(scale); else { guests = null; usual.set(clampScale(scale)); } };
