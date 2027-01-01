import { memo, useCallback, useMemo } from 'react';
import { ideaNote } from '../domain/ideas';
import { nearest, nearOffering, notThere, offering, tastesAsked, type NearOffers } from '../domain/instead';
import { understand, unknowable } from '../domain/ask';
import { isDairy, isMeat } from '../domain/diet';
import { mixId, timeText } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';
import { hasWord, refusedIn, type Filter } from '../domain/search';
import { MAX_SCALE, MIN_SCALE } from '../domain/scaling';
import { readList, stockItem } from '../domain/stock';
import { hasChosen, useStock } from '../kitchen/stock';
import { askFor, forGuests, useRefused, useWithout } from '../kitchen/tonight';
import { tasteName } from '../domain/taste';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { DishRow } from './Dishes';
import { Leaf } from './Unfit';
import { usePieces } from './usePieces';
import { isVegan } from '../domain/fit';

const quoted = (words: string[]) => words.map(w => `״${w}״`).join(', ');

/** What was asked for and is in the dish, although its title does not say so. */
const unsaid = (recipe: Recipe, uses: string[]) => { const names = uses.map(id => stockItem(id)!).filter(i => !(i.words ?? [i.name]).some(n => n.split(' ').some(w => hasWord(recipe.title, w)))).map(i => i.name); return names.length ? [`עם ${names.join(', ')}`] : []; };

export const PassoverNote = () => <p>האפליקציה לא יודעת מה כשר לפסח. ירד רק מה שנראה חמץ לפי השם. קטניות לפי המנהג שלכם, וכשרות לפי האריזה.</p>;

/** All that is refused, kinds of dishes and ways of cooking too. */
const refusals = (f: Filter) => { const { noDishes, noWays } = understand(f.text); return JSON.stringify([refusedIn(f), noDishes, noWays]); };

/** Dishes to improvise with what was asked for. Beside recipes that were found it is shorter. */
export const Offers = memo(function Offers({ filter: asking, title, none = false }: { filter: Filter; title: string; /** Whether to say that there is nothing. */ none?: boolean }) {
  const stock = useStock(), have = hasChosen(stock) ? stock : null, diets = useWithout(), foods = useRefused();
  const ready = usePieces(useCallback(function* (): Generator<void, NearOffers & { filter: Filter; diets: typeof diets; foods: typeof foods }> {
    const mixes = unknowable(asking.text) ? [] : yield* offering(asking, have, 3, diets, foods);
    return { ...(mixes.length || !none ? { mixes, strange: none ? notThere(asking.text) : [] } : yield* nearOffering(asking, have, 3, diets, foods)), filter: asking, diets, foods };
  }, [asking, have, diets, foods, none]));
  // What was found for the words before these may stay for a moment, unless something else is refused now.
  if (!ready || ready.diets !== diets || ready.foods !== foods || (ready.filter !== asking && refusals(ready.filter) !== refusals(asking))) return none ? <p className="instead-wait">מחפש מה אפשר לאלתר…</p> : null;
  const { mixes, strange, fastest, because, filter } = ready;
  if (!mixes.length) return none ? <p>{because ? `בכל מה שאפשר לאלתר לזה יש ${because}, אז אין לי מה להציע.` : 'לזה עוד אין לי תבנית לאלתור.'}</p> : null;
  const said = understand(filter.text);
  // Only what is in every one of them: otherwise the line would promise a dish that has it all.
  const tastes = tastesAsked(filter);
  const uses = (mixes[0]?.uses ?? []).filter(id => mixes.every(m => m.uses.includes(id))).map(id => stockItem(id)!.name);
  const asked = readList(said.text).map(id => stockItem(id)!.name), both = asked.some(isMeat) && asked.some(isDairy) && !said.kosher;
  // "מרק ל-16": the amounts of the dish are already for sixteen.
  // More than one pot takes is cooked in turns, each for a part of the guests.
  const turns = said.servings ? Math.ceil(said.servings / (Math.min(...mixes.map(m => m.recipe.servings.amount)) * MAX_SCALE) - 1e-9) : 1, each = said.servings ? Math.ceil(said.servings / turns) : 0;
  const scaleOf = (r: Recipe) => (said.servings ? each / r.servings.amount : null);
  return (
    <section aria-labelledby="mix-title">
      <h2 id="mix-title">{title}{said.servings && mixes.every(m => scaleOf(m.recipe)! >= MIN_SCALE && scaleOf(m.recipe)! <= MAX_SCALE) ? `, ל-${said.servings}` : ''}</h2>
      <p>{(uses.length > 0 || tastes.length > 0) && `${[...(uses.length ? [`עם ${uses.join(', ')}`] : []), ...(tastes.length ? [`בטעם ${tastes.map(tasteName).join(' ו')}`] : [])].join(', ')}. `}לפי תבנית ויחסים מקובלים. עוד לא נוסה.</p>
      {strange.length > 0 && <p>לא הכרתי {quoted(strange)}, אז אלה לפי שאר החיפוש.</p>}
      {fastest && <p>אלתור מהיר יותר אין לי. הכי מהר: {timeText(fastest)}.</p>}
      {turns > 1 && <p>יותר מדי לסיר אחד. מכינים {turns} פעמים, כל פעם ל-{each}.</p>}
      {said.diets.includes('chametz') && <PassoverNote />}
      {both && <p>בשר וחלב לא מתבשלים יחד, אז בכל הצעה יש רק אחד מהם.</p>}
      <ul className="mixes">
        {mixes.map(({ template, picks, recipe, missing, uses: used, by }) => (
          <li key={template.id} style={themeStyle(recipe.category)}>
            <a href={`#/improvise/${mixId(template, picks)}`} onClick={() => { forGuests(scaleOf(recipe), Boolean(said.servings)); askFor(used); }}><b>{recipe.title}{isVegan(recipe) && <Leaf />}</b><span>{[recipe.kosher, recipe.totalTime, ...unsaid(recipe, used), ...by].join(' · ')}</span>{have && <small className={missing.length ? '' : 'ready'}>{ideaNote(missing)}</small>}</a>
          </li>
        ))}
      </ul>
    </section>
  );
});

/** Nothing fits, so two other ways: what is nearly right, and what can be improvised. A way that leads nowhere is not shown. */
export const Instead = memo(function Instead({ recipes, filter }: { recipes: Recipe[]; filter: Filter }) {
  const near = useMemo(() => nearest(recipes, filter), [recipes, filter]);
  return (
    <div className="instead">
      {near.rows.length > 0 && (
        <section aria-labelledby="near-title">
          <h2 id="near-title">הכי קרוב מהמתכונים שלך</h2>
          {near.lost.length > 0 && <p>מתאימים לשאר החיפוש, אבל בלי {quoted(near.lost)}.</p>}
          <ul className="dishes dishes-row">{near.rows.map(({ recipe: r, differs }) => <DishRow key={r.id} recipe={r} ready={false} note={[CATEGORIES[r.category].name, ...(differs.length ? differs : [r.totalTime])].join(' · ')} />)}</ul>
        </section>
      )}
      <Offers filter={filter} title="לאלתר משהו חדש" none />
      <p className="instead-all"><a href="#/pantry/ideas">לכל מה שאפשר לאלתר</a></p>
    </div>
  );
});
