import { toFraction } from '../domain/amounts';
import type { Recipe } from '../domain/recipe';
import { dropRecipe, putRecipe, useListed } from '../kitchen/shopping';
import { Cart } from './icons';

/** Puts the recipe on the shopping list, in the amount that is shown now. Beside another button it is only a picture. */
export function ShopButton({ recipe, scale, small = false }: { recipe: Recipe; scale: number; small?: boolean }) {
  const listed = useListed(recipe.id);
  if (listed !== null) return small ? <a className="shop-btn shop-btn-small shop-btn-on" href="#/shopping" aria-label="לפתוח את רשימת הקניות"><Cart /></a> : null;
  return (
    <button type="button" className={`shop-btn ${small ? 'shop-btn-small' : ''}`} aria-label={small ? 'להוסיף לרשימת הקניות' : undefined} onClick={() => putRecipe(recipe.id, scale)}>
      <Cart />{!small && 'לרשימת הקניות'}
    </button>
  );
}

const times = (scale: number) => (scale === 1 ? '' : ` פי \u2066${toFraction(scale)}\u2069`);

/** What the list has of this recipe, and what can be done about it. */
export function ShopState({ recipe, scale }: { recipe: Recipe; scale: number }) {
  const listed = useListed(recipe.id);
  return (
    <div role="status" className="shop-state">
      {listed !== null && (
        <p>
          <a href="#/shopping">ברשימת הקניות{times(listed)}</a>
          {listed !== scale && <button type="button" onClick={() => putRecipe(recipe.id, scale)}>{scale === 1 ? 'לעדכן לכמות הרגילה' : `לעדכן ל${times(scale).trim()}`}</button>}
          <button type="button" onClick={() => dropRecipe(recipe.id)}>להסיר</button>
        </p>
      )}
    </div>
  );
}
