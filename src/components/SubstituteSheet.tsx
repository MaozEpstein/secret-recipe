import { useEffect, useRef, useSyncExternalStore } from 'react';
import { inStep, isolate, scaleIngredient } from '../domain/amounts';
import type { Ingredient, Recipe } from '../domain/recipe';
import { substitutesFor } from '../domain/substitutes';
import { themeStyle } from '../theme/themeStyle';
import { Vessels } from './Vessel';

interface Asked { recipe: Recipe; ingredient: Ingredient; scale: number }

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

export function SubstituteSheet() {
  const { asked } = useAsked();
  return asked && <Sheet key={asked.ingredient.id} {...asked} />;
}

function Sheet({ recipe, ingredient, scale }: Asked) {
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
  const found = substitutesFor(ingredient, recipe, scale);
  return (
    <dialog ref={dialog} className="sheet sub-sheet" style={themeStyle(recipe.category)} aria-labelledby="sub-title" onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === dialog.current) close(); }}>
      <div>
        <h2 id="sub-title">במקום {isolate(inStep(ingredient, scale).full)}</h2>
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
                <p className="sub-note">{s.makesDairy && <b>הופך את המתכון לחלבי. </b>}{s.note}</p>
              </li>
            ))}
          </ul>
        ) : <p className="sub-none">אין לי תחליף טוב ל{ingredient.short ?? ingredient.name}. עדיף להשיג אותו, או לוותר עליו אם הוא רק לטעם.</p>}
        {found.length > 0 && !ingredient.substitutes?.length && <p className="sub-small">יחסים מקובלים במטבח. הם לא נוסו במתכון הזה.</p>}
        <button type="button" className="sheet-close" onClick={close}>סגירה</button>
      </div>
    </dialog>
  );
}
