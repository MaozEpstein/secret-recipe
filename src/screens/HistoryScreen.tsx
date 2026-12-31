import { useEffect } from 'react';
import { DishRow } from '../components/Dishes';
import { Back, Cart } from '../components/icons';
import { opened, SHOWN, whenText } from '../data/history';
import { useLibrary } from '../data/library';
import { toFraction } from '../domain/amounts';
import { fitOf, wantedText } from '../domain/adapt/adapt';
import { findRecipe } from '../domain/adapt/find';
import { apart, isMix } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';
import { restore, usePastLists, useShopping } from '../kitchen/shopping';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory } from './homeMemory';

/** What was done here before, in two parts: the recipes that were opened, and the shopping lists that are over. */
export function HistoryScreen({ lists }: { lists: boolean }) {
  useEffect(() => { homeMemory.fromHistory = lists ? '#/history/shopping' : '#/history'; }, [lists]);
  return (
    <main className="settings history">
      <a className="settings-back" href={homeMemory.hash}><Back />חזרה למתכונים</a>
      <h1>היסטוריה</h1>
      <nav className="history-tabs" aria-label="חלקי ההיסטוריה">
        <a href="#/history" aria-current={lists ? undefined : 'page'}>תבשילים</a>
        <a href="#/history/shopping" aria-current={lists ? 'page' : undefined}>רשימת קניות</a>
      </nav>
      {lists ? <Lists /> : <Dishes />}
    </main>
  );
}

function Dishes() {
  const { recipes } = useLibrary(), now = Date.now();
  const rows = opened().flatMap(({ id, at }) => { const recipe = findRecipe(recipes, id); return recipe ? [{ recipe, at }] : []; })
    // An old address of an improvised dish may be the same dish as a new one.
    .filter((o, k, all) => all.findIndex(x => x.recipe.id === o.recipe.id) === k).slice(0, SHOWN);
  const beside = (r: Recipe) => { const fit = fitOf(r); if (fit) return `מותאם: ${wantedText(fit.base, fit.wanted.picks)}`; const same = rows.map(o => o.recipe).filter(x => x !== r && x.title === r.title); if (!same.length) return ''; const kosher = same.some(x => x.kosher !== r.kosher) ? r.kosher : ''; return [kosher, isMix(r.id) ? apart(r, same) : r.source.label].filter(Boolean).join(' · '); };
  if (!rows.length) return <p>עוד לא נפתח כאן מתכון. כל מתכון שייפתח יופיע במסך הזה, האחרון ראשון.</p>;
  return <><p>המתכונים האחרונים שנפתחו במכשיר הזה.</p><ul className="dishes dishes-row">{rows.map(({ recipe, at }) => <DishRow key={recipe.id} recipe={recipe} ready={false} note={[isMix(recipe.id) ? 'אלתור' : CATEGORIES[recipe.category].name, beside(recipe), whenText(at, now)].filter(Boolean).join(' · ')} />)}</ul></>;
}

function Lists() {
  const all = usePastLists(), current = useShopping(), now = Date.now();
  if (!all.length) return <p>עוד אין רשימות קודמות. כשמסיימים לקנות או מרוקנים את רשימת הקניות, היא נשמרת כאן ואפשר לשחזר אותה.</p>;
  const busy = current.buy.length + current.home.length + current.done.length > 0;
  return (
    <>
      <p>הרשימות האחרונות מהמכשיר הזה.{busy && ' רשימה שמשחזרים מתווספת למה שכבר ברשימה עכשיו.'}</p>
      <ul className="past-lists">
        {all.map(({ past, wants, rows }) => (
          <li key={past.at} className="past-list">
            <h2>{whenText(past.at, now)}</h2>
            {wants.length > 0 && (
              <ul className="shopping-recipes">
                {wants.map(({ recipe, scale }) => <li key={recipe.id} style={themeStyle(recipe.category)}><a href={`#/${recipe.id}`}>{recipe.title}{scale !== 1 && <small>פי <bdi dir="ltr">{toFraction(scale)}</bdi></small>}</a></li>)}
              </ul>
            )}
            {rows.length > 0 && (
              <details>
                <summary>{rows.length === 1 ? 'דבר אחד לקנות' : `${rows.length} דברים לקנות`}</summary>
                <ul>{rows.map(r => <li key={r.key}>{r.name}{r.amount && <span>{r.amount}</span>}</li>)}</ul>
              </details>
            )}
            <button type="button" className="main-btn" aria-label={`לשחזר את הרשימה: ${whenText(past.at, now)}`} onClick={() => { restore(past); location.hash = '#/shopping'; }}><Cart />לשחזר את הרשימה</button>
          </li>
        ))}
      </ul>
    </>
  );
}
