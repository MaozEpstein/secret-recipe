import { useDeferredValue, useState, type MouseEvent } from 'react';
import type { Dish, TopicGroup } from '../domain/book';
import type { Recipe } from '../domain/recipe';
import { understand } from '../domain/ask';
import { doubts, isFiltering, markMatches, refusedIn, summary, type Filter, type Hit } from '../domain/search';
import { homeMemory, lastVersion } from '../screens/homeMemory';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { Clear } from './icons';
import { sayWithout, useSaidFoods, useWithout } from '../kitchen/tonight';
import { MAX_SCALE, MIN_SCALE } from '../domain/scaling';
import { carryScale } from '../screens/useRecipeState';
import { inside } from './Against';
import { Instead, Offers, PassoverNote } from './Instead';
import { pictureOf } from './illustrations';

/** The version that the dish's name opens: the last one opened here, or else the first. */
const preferred = (dish: Dish): Recipe => dish.versions.find(v => v.id === lastVersion(dish.name)) ?? dish.versions[0]!;

function Marked({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return text;
  return markMatches(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text));
}

function Versions({ dish, servings }: { dish: Dish; servings: number | undefined }) {
  if (dish.versions.length < 2) return null;
  return (
    <span className="dish-versions">
      {dish.versions.map(v => <a key={v.id} href={`#/${v.id}`} onClick={() => { const n = scaleTo(v, servings); if (n) carryScale(v.id, n); }} aria-label={`${dish.name}, גרסת ${v.source.label}`}>{v.source.label}</a>)}
    </span>
  );
}

interface Props { dish: Dish; look: 'row' | 'tile'; query?: string; note?: string; /** "עוף ל-16": it opens for sixteen. */ servings?: number }

/** For how many times the recipe that is; null when it does not count in portions, or it is too far from what was written. */
const scaleTo = (r: Recipe, servings: number | undefined) => { const n = servings && r.servings.many === 'מנות' ? servings / r.servings.amount : 0; return n >= MIN_SCALE && n <= MAX_SCALE ? n : null; };

/** One dish. Its name opens a version, and each version also has its own button. */
export function DishCard({ dish, look, query = '', note, servings }: Props) {
  const main = preferred(dish);
  const picture = pictureOf(main);
  const several = dish.versions.length > 1;
  const scale = scaleTo(main, servings);
  const facts = [[...new Set(dish.versions.map(v => v.kosher))].join(' / '), several ? `${dish.versions.length} גרסאות` : main.totalTime].join(' · ');
  return (
    <li className={`dish dish-${look}`} style={themeStyle(dish.category)}>
      <a className="dish-main" href={`#/${main.id}`} onClick={() => { if (scale) carryScale(main.id, scale); }}>
        <span className={`dish-pic ${picture.whole ? 'dish-pic-whole' : ''}`}><img src={picture.url} alt="" /></span>
        <span className="dish-text">
          <b><Marked text={several ? dish.name : main.title} query={query} /></b>
          <small>{note === undefined ? facts : <Marked text={note || facts} query={query} />}</small>
        </span>
      </a>
      <Versions dish={dish} servings={servings} />
    </li>
  );
}

/** One recipe with a line of its own: whether there is everything for it. */
export function DishRow({ recipe, note, ready }: { recipe: Recipe; note: string; ready: boolean }) {
  const picture = pictureOf(recipe);
  return (
    <li className="dish dish-row" style={themeStyle(recipe.category)}>
      <a className="dish-main" href={`#/${recipe.id}`}>
        <span className={`dish-pic ${picture.whole ? 'dish-pic-whole' : ''}`}><img src={picture.url} alt="" /></span>
        <span className="dish-text"><b>{recipe.title}</b><small className={ready ? 'ready' : ''}>{note}</small></span>
      </a>
    </li>
  );
}

export function DishGroups({ groups, look }: { groups: TopicGroup[]; look: 'row' | 'tile' }) {
  // Dishes that stand alone share one list, so that tiles fill the row; a topic starts its own.
  const runs: TopicGroup[] = [];
  for (const g of groups) {
    const last = runs.at(-1);
    if (!g.name && last && !last.name) last.dishes = [...last.dishes, ...g.dishes];
    else runs.push({ ...g });
  }
  return runs.map((g, i) => (
    <section key={g.name ?? `run-${i}`} className="dish-group">
      {g.name && <h3 className="topic">{g.name}</h3>}
      <ul className={`dishes dishes-${look}`}>{g.dishes.map(d => <DishCard key={d.name} dish={d} look={look} />)}</ul>
    </section>
  ));
}

/** What was understood and chosen. What came from the text is only shown; the rest can be taken off. */
function Asked({ recipes, filter, onFilter }: { recipes: Recipe[]; filter: Filter; onFilter: (f: Filter) => void }) {
  const said = summary(filter, recipes), unsure = doubts(filter);
  if (!said.length && !unsure.length) return null;
  return (
    <>
    {unsure.length > 0 && (
      <p className="asked-doubt">חיפשתי עם {unsure.map(d => d.name).join(', ')}. התכוונת בלי?
        {unsure.map(d => <button key={d.name} type="button" onClick={() => onFilter(d.without)}>בלי {d.name}</button>)}
      </p>
    )}
    {said.length > 0 && <p className="asked">
      {said.map(({ label, without }) => (without
        ? <button key={label} type="button" onClick={() => onFilter(without)} aria-label={`להסיר: ${label}`}>{label}<Clear /></button>
        : <span key={label}>{label}</span>))}
    </p>}
    </>
  );
}

const NONE: Hit[] = [];
/** Ideas come only when the typing stops, and then stay while more is typed. */
function useOnceStill(wanted: boolean, still: boolean) {
  const [on, setOn] = useState(false), next = wanted && (on || still);
  if (next !== on) setOn(next);
  return next;
}
export function Results({ recipes, hits, filter, later, look, onFilter, onClear }: { recipes: Recipe[]; hits: Hit[]; filter: Filter; later: Filter; look: 'row' | 'tile'; onFilter: (f: Filter) => void; onClear: () => void }) {
  const said = understand(filter.text), query = [said.text, ...said.tasteWords].join(' '), asks = <Asked recipes={recipes} filter={filter} onFilter={onFilter} />;
  // Typing comes first, and the ideas follow it.
  const diets = useWithout(), foods = useSaidFoods();
  // The first letter finds nearly everything. What is on the screen comes first, and the next letter does not wait for the rest.
  const whole = useDeferredValue(hits, homeMemory.scroll ? hits : NONE), shown = whole === hits ? hits : hits.slice(0, 10);
  const count = hits.reduce((n, h) => n + h.versions.length, 0);
  const asked = query.trim(), still = later === filter && isFiltering(later), instead = useOnceStill(!count, still), also = useOnceStill(count > 0 && count <= 3 && Boolean(asked), still);
  // Ideas for the words before these may stay for a moment, unless something else is refused now.
  const sameNo = later === filter || JSON.stringify(refusedIn(later)) === JSON.stringify(refusedIn(filter));
  const against = (h: Hit) => { const all = h.versions.map(v => inside(v, diets, foods)); return all.every(Boolean) ? [`יש בו ${all[0]}`] : []; };
  // What was refused here is refused on the next screen as well.
  const carry = (e: MouseEvent) => { if ((e.target as Element).closest('a')) sayWithout(refusedIn(filter)); };
  if (!count)
    return (
      <section className="results results-none" onClickCapture={carry}>
        <p role="status">{asked ? <>לא מצאתי מתכון שמתאים ל<b>״{asked}״</b>.</> : 'אין מתכון שמתאים לסינון הזה.'}</p>
        {asks}
        {instead && sameNo && <Instead recipes={recipes} filter={later} />}
        <button type="button" className="results-clear" onClick={onClear}>לנקות ולחזור לכל המתכונים</button>
      </section>
    );
  return (
    <section className="results" onClickCapture={carry}>
      {asks}
      <p role="status">{recipeCount(count)}</p>
      {said.diets.includes('chametz') && <PassoverNote />}
      <ul className={`dishes dishes-${look}`}>
        {shown.map(h => <DishCard key={`${h.category}/${h.name}`} dish={h} look={look} query={query} servings={said.servings} note={[CATEGORIES[h.category].name, h.reason || (h.versions.length > 1 ? `${h.versions.length} גרסאות` : h.versions[0]!.totalTime), ...against(h)].join(' · ')} />)}
      </ul>
      {/* With only a few to choose from, there is also what can be improvised. */}
      {also && sameNo && <div className="instead"><Offers filter={later} title="אפשר גם לאלתר" /></div>}
    </section>
  );
}

export const recipeCount = (n: number) => (n === 0 ? 'עוד אין מתכונים' : n === 1 ? 'מתכון אחד' : `${n} מתכונים`);
