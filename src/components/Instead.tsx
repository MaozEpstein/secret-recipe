import { useMemo } from 'react';
import { ideaNote } from '../domain/ideas';
import { nearest, offers, tastesAsked } from '../domain/instead';
import { mixId } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';
import { hasWord, type Filter } from '../domain/search';
import { stockItem } from '../domain/stock';
import { hasChosen, useStock } from '../kitchen/stock';
import { tasteName } from '../domain/taste';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { DishRow } from './Dishes';

const quoted = (words: string[]) => words.map(w => `״${w}״`).join(', ');

/** What was asked for and is in the dish, although its title does not say so. */
const unsaid = (recipe: Recipe, uses: string[]) => { const names = uses.map(id => stockItem(id)!).filter(i => !(i.words ?? [i.name]).some(n => n.split(' ').some(w => hasWord(recipe.title, w)))).map(i => i.name); return names.length ? [`עם ${names.join(', ')}`] : []; };

/** Nothing fits, so two other ways: what is nearly right, and what can be improvised. A way that leads nowhere is not shown. */
export function Instead({ recipes, filter }: { recipes: Recipe[]; filter: Filter }) {
  const stock = useStock(), have = hasChosen(stock) ? stock : null;
  const near = useMemo(() => nearest(recipes, filter), [recipes, filter]);
  const mixes = useMemo(() => offers(filter, have), [filter, have]);
  // Only what is in every one of them: otherwise the line would promise a dish that has it all.
  const tastes = tastesAsked(filter);
  const uses = (mixes[0]?.uses ?? []).filter(id => mixes.every(m => m.uses.includes(id))).map(id => stockItem(id)!.name);
  return (
    <div className="instead">
      {near.rows.length > 0 && (
        <section aria-labelledby="near-title">
          <h2 id="near-title">הכי קרוב מהמתכונים שלך</h2>
          {near.lost.length > 0 && <p>מתאימים לשאר החיפוש, אבל בלי {quoted(near.lost)}.</p>}
          <ul className="dishes dishes-row">{near.rows.map(({ recipe: r, differs }) => <DishRow key={r.id} recipe={r} ready={false} note={[CATEGORIES[r.category].name, ...(differs.length ? differs : [r.totalTime])].join(' · ')} />)}</ul>
        </section>
      )}
      {mixes.length > 0 && (
        <section aria-labelledby="mix-title">
          <h2 id="mix-title">לאלתר משהו חדש</h2>
          <p>{(uses.length > 0 || tastes.length > 0) && `${[...(uses.length ? [`עם ${uses.join(', ')}`] : []), ...(tastes.length ? [`בטעם ${tastes.map(tasteName).join(' ו')}`] : [])].join(', ')}. `}לפי תבנית ויחסים מקובלים. עוד לא נוסה.</p>
          <ul className="mixes">
            {mixes.map(({ template, picks, recipe, missing, uses: used, by }) => (
              <li key={template.id} style={themeStyle(recipe.category)}>
                <a href={`#/improvise/${mixId(template, picks)}`}><b>{recipe.title}</b><span>{[recipe.kosher, recipe.totalTime, ...unsaid(recipe, used), ...by].join(' · ')}</span>{have && <small className={missing.length ? '' : 'ready'}>{ideaNote(missing)}</small>}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!mixes.length && <p className="instead-all"><a href="#/pantry/ideas">לכל מה שאפשר לאלתר</a></p>}
    </div>
  );
}
