import { useMemo, useState } from 'react';
import { Back, Dice } from '../components/icons';
import { Pic } from '../components/Pic';
import { Vessels, VesselDefs } from '../components/Vessel';
import { scaleIngredient } from '../domain/amounts';
import { ideaNote } from '../domain/ideas';
import { HEAT } from '../domain/mix/kit';
import { choose, clash, isHome, lacking, mixId, mixRecipe, needsOf, readMix, toggle, type Picks } from '../domain/mix/mix';
import { servingsLabel } from '../domain/scaling';
import { tasteName, tastesOf } from '../domain/taste';
import { STOCK, stockItem } from '../domain/stock';
import { hasChosen, useStock } from '../kitchen/stock';
import { themeStyle } from '../theme/themeStyle';

const ALL = new Set(STOCK.map(i => i.id));
const PLAIN = /^(oil|salt|water|saucesalt|grainwater)$/;

/** Choosing what goes into an improvised dish. Every press gives a whole new recipe, with its amounts. */
export function MixScreen({ id }: { id: string }) {
  const start = readMix(id)!;
  const t = start.template;
  const [picks, setPicksState] = useState<Picks>(start.picks);
  /** The group where the last press could not take anything off. */
  const [atLeast, setAtLeast] = useState('');
  const have = useStock();
  const known = hasChosen(have);
  const recipe = mixRecipe(t, picks);
  const missing = useMemo(() => lacking(recipe, have), [recipe, have]);
  // The address follows, so that coming back from the recipe finds the same choice.
  const setPicks = (p: Picks) => { setPicksState(p); history.replaceState(history.state, '', `#/improvise/${mixId(t, p)}`); };
  const surprise = () => {
    const now = mixId(t, picks);
    for (let k = 0; k < 12; k++) { const p = { ...choose(t, known ? have : ALL, Math.random), ...(picks.hot?.length && { hot: picks.hot }) }; if (mixId(t, p) !== now) { setPicks(p); return; } }
  };
  const shown = recipe.parts.flatMap(p => p.ingredients).filter(i => !PLAIN.test(i.id) && i.name !== 'פלפל שחור');
  return (
    <div className="mix" style={themeStyle(recipe.category)}>
      <VesselDefs />
      <main className="mix-main">
        <header className="mix-hero">
          <a href="#/pantry/ideas"><Back /><span>כל הרעיונות</span></a>
          <h1 aria-live="polite">{recipe.title}</h1>
          <p>{[recipe.kosher, servingsLabel(recipe, 1), recipe.totalTime, ...[...tastesOf(recipe)].map(tasteName)].join(' · ')}</p>
          <div className="mix-table" aria-hidden="true">{shown.map(i => <Vessels key={i.id} ingredient={i} scaled={scaleIngredient(i, 1)} empty={false} cup={30} room={70} />)}</div>
        </header>
        <div className="mix-body">
          {known && <p className={`mix-missing ${missing.length ? '' : 'ready'}`} role="status">{ideaNote(missing)}</p>}
          {t.slots.map(slot => {
            const reasons = [...new Set(slot.options.map(o => clash(t, picks, slot.id, o)).filter(Boolean))];
            return (
              <section key={slot.id} aria-label={slot.title}>
                <h2>{slot.title}{slot.max > 1 && <small>{slot.min > 1 ? `${slot.min} עד ${slot.max}` : `עד ${slot.max}`}</small>}</h2>
                <div className="mix-options">
                  {slot.options.map(o => {
                    const on = picks[slot.id]!.includes(o.id), item = stockItem(needsOf(o)[0] ?? ''), home = isHome(o, have);
                    const small = [slot !== HEAT && o.tastes?.map(tasteName).join(' ו'), known && !home && 'אין בבית'].filter(Boolean).join(' · ');
                    return (
                      <button key={o.id} type="button" className={known && !home ? 'mix-away' : ''} aria-pressed={on} disabled={Boolean(clash(t, picks, slot.id, o))} onClick={() => { const next = toggle(t, picks, slot.id, o.id); setAtLeast(next === picks && slot.max > 1 ? slot.id : ''); setPicks(next); }}>
                        {item && <Pic item={item} size={32} />}
                        <span>{o.name}{small && <small>{small}</small>}</span>
                      </button>
                    );
                  })}
                </div>
                {atLeast === slot.id && <p className="mix-why" role="status">כאן צריך לפחות {slot.min > 1 ? slot.min : 'אחד'}. קודם מוסיפים אחר, ואז מסירים.</p>}
                {reasons.length > 0 && <p className="mix-why">{slot.options.some(o => o.kosher) && reasons.some(r => /^(בשרי|חלבי)/.test(r!)) ? 'בשר וחלב לא נבחרים יחד.' : reasons[0]}</p>}
              </section>
            );
          })}
          <p className="mix-honest">הכמויות לפי יחסים מקובלים במטבח. השילוב הזה לא נוסה, אז כדאי לטעום בדרך.</p>
        </div>
      </main>
      <footer className="mix-foot">
        <button type="button" className="main-btn main-btn-soft" onClick={surprise}><Dice />הפתעה</button>
        <a className="main-btn" href={`#/${recipe.id}`}>למתכון</a>
      </footer>
    </div>
  );
}
