import { useEffect, useRef, useSyncExternalStore } from 'react';
import { inStep, isolate, scaleIngredient } from '../domain/amounts';
import { fitOf, fitted } from '../domain/adapt/adapt';
import type { Ingredient, Recipe } from '../domain/recipe';
import { swapsFor } from '../domain/mix/choose';
import { breaksDiet } from '../domain/diet';
import { isRefused } from '../domain/search';
import { stockIdOf, WATER } from '../domain/stock';
import { substitutesFor, type Substitute } from '../domain/substitutes';
import { renameRecipe } from '../kitchen/shopping';
import { hasChosen, useStock } from '../kitchen/stock';
import { renameTimers } from '../kitchen/timers';
import { rememberSwap } from '../kitchen/swapped';
import { useRefused, useWithout } from '../kitchen/tonight';
import { carryState } from '../screens/useRecipeState';
import { themeStyle } from '../theme/themeStyle';
import { Vessels } from './Vessel';

interface Asked { recipe: Recipe; ingredient: Ingredient; scale: number; /** In the middle of cooking: too late for another recipe, but not for another spice. */ cooking?: true }

const SEEN = 'secret-recipe:substitutes-seen';
const wasSeen = () => { try { return localStorage.getItem(SEEN) === 'yes'; } catch { return false; } };
let state = { asked: null as Asked | null, seen: wasSeen() };
const listeners = new Set<() => void>();
const useAsked = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state);
const set = (patch: Partial<typeof state>) => { state = { ...state, ...patch }; listeners.forEach(f => f()); };

export function openSubstitutes(asked: Asked) {
  try { localStorage.setItem(SEEN, 'yes'); } catch { /* the hint will simply stay */ }
  set({ asked, seen: true });
}

/** Says that substitutes exist, until they were opened once. */
export function SubstituteHint() {
  if (useAsked().seen) return null;
  const touch = matchMedia('(pointer: coarse)').matches;
  return <p className="items-hint">חסר מצרך? {touch ? 'לחיצה ארוכה' : 'לחיצה כפולה'} עליו מציגה תחליפים.</p>;
}

/** What an ingredient is, whatever its amount. The main thing of a dish keeps its id when it is changed for another. */
const named = (r: Recipe, id: string) => { const i = r.parts.flatMap(p => p.ingredients).find(x => x.id === id); return i && (stockIdOf(i.name) ?? i.name); };

export function SubstituteSheet() {
  const { asked } = useAsked();
  return asked && <Sheet key={asked.ingredient.id} {...asked} />;
}

function Sheet({ recipe, ingredient, scale, cooking }: Asked) {
  const stock = useStock(), known = hasChosen(stock), diets = useWithout(), foods = useRefused();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    // Leaving the recipe with the phone's back button closes the window as well.
    const close = () => set({ asked: null });
    window.addEventListener('hashchange', close);
    return () => { window.removeEventListener('hashchange', close); d.close(); };
  }, []);
  const close = () => set({ asked: null });
  /** Turkey breast and chicken breast are one shelf. That the one is there says nothing of the other. */
  const own = stockIdOf(ingredient.name);
  const atHome = (s: Substitute) => known && s.parts.every(p => { const id = stockIdOf(p.name); return id !== null && (id === WATER || (id !== own && stock.has(id))); });
  const all = substitutesFor(ingredient, recipe, scale).filter(s => !s.parts.some(p => breaksDiet(p.name, diets) || foods.some(w => isRefused(p.name, w)))), found = [...all.filter(atHome), ...all.filter(s => !atHome(s))];
  const fit = fitOf(recipe);
  const real = cooking ? [] : swapsFor(fit?.base.id ?? recipe.id, ingredient.name, known ? stock : null, diets, 4, foods);
  /** The finger that opened this window is still down, and lifting it is not a press on what is now under it. */
  const pressed = useRef(false);
  /** Another recipe in place of this one, at the same amount and with the same things already on the counter. */
  const swap = (other: Recipe) => {
    const to = fit ? fitted(other, fit.wanted) : other;
    carryState(recipe.id, to.id, scale, id => { const was = named(recipe, id); return Boolean(was) && was === named(to, id); });
    rememberSwap(recipe.id, to.id);
    renameRecipe(recipe.id, to.id);
    renameTimers(recipe.id, to.id, to.title);
    location.replace(`#/${location.hash.startsWith('#/cook/') ? 'cook/' : ''}${to.id}`);
  };
  return (
    <dialog ref={dialog} className="sheet sub-sheet" style={themeStyle(recipe.category)} aria-labelledby="sub-title" onPointerDownCapture={() => { pressed.current = true; }} onClickCapture={e => { if (!pressed.current && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); } }} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === dialog.current) close(); }}>
      <div>
        <h2 id="sub-title">במקום {isolate(inStep(ingredient, scale).full)}</h2>
        {real.length > 0 && (
          <section className="sub-real" aria-label="להחליף באלתור">
            <h3>להחליף באלתור</h3>
            <div className="tonight-chips">{real.map(s => <button key={s.recipe.id} type="button" onClick={() => swap(s.recipe)}>{s.name}{s.home && <small>יש בבית</small>}</button>)}</div>
            <p className="sub-small">הכמויות והשלבים יתעדכנו.</p>
          </section>
        )}
        {real.length > 0 && found.length > 0 && <h3>או להמשיך עם אותו מתכון</h3>}
        {found.length ? (
          <ul>
            {found.map((s, k) => (
              <li key={k}>
                {s.parts.map(p => {
                  const x = scaleIngredient(p, 1);
                  return (
                    <p key={p.id} className="sub-part">
                      <span><b><bdi dir="ltr">{x.amount}</bdi>{x.unit && ` ${x.unit}`}</b> {x.name}</span>
                      <Vessels ingredient={p} scaled={x} empty={false} cup={27} room={78} />
                    </p>
                  );
                })}
                <p className="sub-note">{atHome(s) && <b className="ready">יש בבית. </b>}{s.makesDairy && <b>הופך את המתכון לחלבי. </b>}{s.note}</p>
              </li>
            ))}
          </ul>
        ) : !real.length && <p className="sub-none">אין לי תחליף טוב ל{ingredient.short ?? ingredient.name}. עדיף להשיג אותו, או לוותר עליו אם הוא רק לטעם.</p>}
        {found.length > 0 && <p className="sub-small">{!ingredient.substitutes?.length && 'יחסים מקובלים במטבח. הם לא נוסו במתכון הזה. '}יש רק חלק? שמים את מה שיש, ומשלימים את החסר בתחליף לפי אותו יחס.</p>}
        <button type="button" className="sheet-close" onClick={close}>סגירה</button>
      </div>
    </dialog>
  );
}
