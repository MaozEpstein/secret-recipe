import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Back, Dice, Minus, Plus } from '../components/icons';
import { Pic } from '../components/Pic';
import { Without } from '../components/Tonight';
import { whoSaid } from '../components/Against';
import { Vessels, VesselDefs } from '../components/Vessel';
import { scaleIngredient } from '../domain/amounts';
import { isVegan } from '../domain/fit';
import { Leaf } from '../components/Unfit';
import { containsOf, DIETS, type DietId } from '../domain/diet';
import { isFood } from '../domain/ask';
import { ideaNote, lackOf } from '../domain/ideas';
import { allowed, breaks, foodsIn, hints, isLimited, mended, surprise as another, surpriseEvening, unusual, urgentIn } from '../domain/mix/choose';
import { HEAT } from '../domain/mix/kit';
import { changeText, isHome, mixId, mixRecipe, needsOf, pushedOut, readMix, swapIn, toggle, type Option, type Picks, type Slot } from '../domain/mix/mix';
import { MAX_SCALE, MIN_SCALE, nudge, servingsLabel, timeFor } from '../domain/scaling';
import { tasteName, tastesOf } from '../domain/taste';
import { ANYTHING, stockItem } from '../domain/stock';
import { improvised, rememberImprovised } from '../kitchen/improvised';
import { hasChosen, useStock } from '../kitchen/stock';
import { askedFor, mixScale, rememberSaid, setMixScale, useSaid, useSaidFoods, useStanding, useStandingFoods, useWish } from '../kitchen/tonight';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { useHead } from './useHead';
import { carryScale } from './useRecipeState';

const NO_FOODS: readonly string[] = [];
const PLAIN = /^(oil|salt|water|saucesalt|sauceoil|panoil|slurrywater|grainwater|grainsalt)$/;
const dietName = (id: DietId) => DIETS.find(d => d.id === id)!.name;
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ו${names.at(-1)}`);

/** Choosing what goes into an improvised dish. Every press gives a whole new recipe, with its amounts. */
export function MixScreen({ id }: { id: string }) {
  const start = readMix(id)!;
  const t = start.template;
  const [picks, show] = useState<Picks>(start.picks);
  const [scale, setScale] = useState(mixScale);
  /** The group where the last press could not take anything off. */
  const [atLeast, setAtLeast] = useState('');
  /** What the last press changed by itself. */
  const [said, setSaid] = useState<{ text: string; elsewhere?: true } | null>(null);
  /** The choices before this one, for going back after a surprise. */
  const [before, setBefore] = useState<Picks[]>([]);
  const [diet, setDiet] = useState(false);
  const stock = useStock(), known = hasChosen(stock), have = known ? stock : ANYTHING;
  const { limits, first } = useWish(), { diets, foods = NO_FOODS } = limits;
  const recipe = mixRecipe(t, picks);
  const { missing, swaps } = useMemo(() => lackOf(recipe, stock), [recipe, stock]);
  useHead(recipe.title, CATEGORIES[recipe.category].hero);

  // The address follows, so that coming back from the recipe finds the same choice. Safari refuses an address that changes too often.
  const address = `#/improvise/${mixId(t, picks)}`, waiting = useRef('');
  // Somebody who has just left for another screen is not brought back to this one.
  const settle = () => { if (!waiting.current) return; if (location.hash.startsWith('#/improvise/')) try { history.replaceState(history.state, '', waiting.current); } catch { /* the choice stays on the screen */ } waiting.current = ''; };
  const settled = useRef(settle);
  settled.current = settle;
  useEffect(() => {
    if (location.hash === address) { waiting.current = ''; return; }
    waiting.current = address;
    const wait = setTimeout(() => settled.current(), 250);
    return () => clearTimeout(wait);
  }, [address]);

  const go = (p: Picks, text = '', keep = Boolean(text) || before.length > 0) => {
    if (keep) setBefore(b => [...b, picks].slice(-50));
    setAtLeast('');
    setSaid(text ? { text } : null);
    show(p);
  };
  /** A hint may stand in for what was chosen, and then says so. */
  const take = (slot: Slot, o: Option) => { const next = toggle(t, picks, slot.id, o.id); if (slot.max === 1 && picks[slot.id]!.length && !pushedOut(t, picks, slot.id, o).length && next !== picks) go(next, changeText(t, picks, next)); else press(slot, o); };
  // What appears above a pressed button would move it from under the finger, and the second tap would choose something else.
  const main = useRef<HTMLElement>(null), held = useRef<{ button: Element; top: number } | null>(null), last = useRef({ at: 0, x: 0, y: 0, button: null as Element | null });
  useLayoutEffect(() => {
    const h = held.current;
    held.current = null;
    if (h?.button.isConnected && main.current) main.current.scrollTop += h.button.getBoundingClientRect().top - h.top;
  });
  const guard = (e: MouseEvent) => {
    const button = (e.target as Element).closest('button'), was = last.current;
    if (!button || !e.detail) return;
    if (button !== was.button && e.timeStamp - was.at < 400 && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 24) { e.preventDefault(); e.stopPropagation(); return; }
    last.current = { at: e.timeStamp, x: e.clientX, y: e.clientY, button };
    held.current = { button, top: button.getBoundingClientRect().top };
  };
  /** The button that was pressed goes away, so the next key press must not start from the top of the page. */
  const land = (id: string, act: () => void) => { flushSync(act); document.getElementById(id)?.focus({ preventScroll: true }); };
  const press = (slot: Slot, o: Option) => {
    const out = pushedOut(t, picks, slot.id, o);
    if (out.length) { const next = swapIn(t, picks, slot.id, o.id, have, allowed(limits)); return go(next, next === picks ? `אי אפשר להכניס כאן ${o.name}.` : changeText(t, picks, next), next !== picks); }
    const now = picks[slot.id]!, next = toggle(t, picks, slot.id, o.id);
    if (next === picks) { setSaid(null); return setAtLeast(slot.id); }
    // A full group lets go of what was chosen first, and says so.
    const full = slot.max > 1 && !now.includes(o.id) && now.length === slot.max ? slot.options.find(x => now.includes(x.id) && !next[slot.id]!.includes(x.id)) : undefined;
    go(next, full ? `אפשר עד ${slot.max}, אז ${full.name} יצא.` : '');
  };
  const surprise = () => {
    const past = [mixId(t, picks), ...improvised()], may = allowed(limits);
    // All that this dish can take, also what an earlier surprise left out.
    const must = [...new Set([...first, ...askedFor()])].filter(id => t.slots.some(s => s.options.some(o => needsOf(o).includes(id) && may(o))));
    const kept = must.length ? another(t, picks, have, past, { limits, first: must }) : null, p = kept ?? another(t, picks, have, past, { limits });
    if (!p) return setSaid({ text: isLimited(limits) ? 'אין כאן שילוב אחר שמתאים למה שנבחר היום.' : known ? 'לא נמצא כאן שילוב אחר ממה שיש בבית.' : 'לא נמצא כאן שילוב אחר.', elsewhere: true });
    rememberImprovised(mixId(t, p));
    const title = mixRecipe(t, p).title;
    const lost = must.filter(id => !urgentIn(mixRecipe(t, p), [id]).length).map(id => stockItem(id)!.name), but = lost.length ? ` הפעם בלי ${and(lost)}.` : '';
    // The title has only two of the vegetables, so the change may be elsewhere.
    go(p, title === recipe.title ? `${changeText(t, picks, p) || `נבחר: ${title}.`}${but}` : `נבחר: ${title}.${but}`);
  };
  const elsewhere = () => { const s = surpriseEvening(have, [mixId(t, picks), ...improvised()], { limits, first: [...new Set([...first, ...askedFor()])] }); if (s) { rememberImprovised(s.recipe.id); location.hash = `#/improvise/${s.recipe.id}`; } else setSaid({ text: 'אין מנה אחרת שמתאימה למה שנבחר היום.' }); };
  const back = () => { const last = before.at(-1); if (!last) return; setBefore(before.slice(0, -1)); setAtLeast(''); setSaid(null); show(last); };
  /** Somebody does not eat something: the dish gives it up at once, if it can. */
  const without = (now: readonly DietId[]) => {
    const p = mended(t, picks, have, now, foods);
    if (!p) setSaid({ text: 'המנה בנויה על מה שלא אוכלים. עדיף מנה אחרת.', elsewhere: true });
    else if (p !== picks) go(p, changeText(t, picks, p) || 'המנה הותאמה.');
  };
  const people = (by: 1 | -1) => { const next = nudge(scale, by); setScale(next); setMixScale(next); };

  const spoken = useSaid(), refused = useSaidFoods().filter(isFood), told = [...spoken.map(dietName), ...refused];
  const standing = useStanding(), standingFoods = useStandingFoods();
  const against = [...diets.filter(d => containsOf(recipe).has(d)).map(dietName), ...foodsIn(recipe, foods)];
  const more = hints(t, picks, known ? stock : null, { limits }), odd = unusual(t, picks);
  const shown = recipe.parts.flatMap(p => p.ingredients).filter(i => !PLAIN.test(i.id) && i.name !== 'פלפל שחור');
  return (
    <div className="mix" style={themeStyle(recipe.category)}>
      <VesselDefs />
      <main className="mix-main" ref={main} onClickCapture={guard}>
        <header className="mix-hero">
          <a href="#/pantry/ideas" onClick={settle}><Back /><span>כל הרעיונות</span></a>
          <h1 id="mix-name" tabIndex={-1} aria-live="polite">{recipe.title}</h1>
          <p>{[recipe.kosher, scale > 1.5 ? timeFor(recipe, scale) : recipe.totalTime, ...[...tastesOf(recipe)].map(tasteName)].join(' · ')}{isVegan(recipe) && <Leaf />}</p>
          <div className="mix-people" role="group" aria-label="לכמה אנשים">
            <button type="button" aria-label="פחות" disabled={scale <= MIN_SCALE} onClick={() => people(-1)}><Minus /></button>
            <b aria-live="polite">{servingsLabel(recipe, scale)}</b>
            <button type="button" aria-label="יותר" disabled={scale >= MAX_SCALE} onClick={() => people(1)}><Plus /></button>
          </div>
          <div className="mix-table" aria-hidden="true">{shown.map(i => <Vessels key={i.id} ingredient={i} scaled={scaleIngredient(i, scale)} empty={false} cup={30} room={70} />)}</div>
        </header>
        <div className="mix-body">
          {known && <p className={`mix-missing ${missing.length ? '' : 'ready'}`} role="status">{ideaNote(missing, swaps)}</p>}
          {told.length > 0 && <p className="mix-spoken">לפי החיפוש: {and(told.map(w => `בלי ${w}`))}.{' '}<button type="button" className="more" onClick={() => rememberSaid(spoken, refused)}>לזכור תמיד</button></p>}
          {against.length > 0 && <p className="mix-against" role="alert">יש כאן {and(against)}, {whoSaid(recipe, standing, standingFoods)}. {mended(t, picks, have, diets, foods) ? <button type="button" className="more" onClick={() => without(diets)}>להתאים את המנה</button> : <a href="#/pantry/ideas">לבחור מנה אחרת</a>}</p>}
          {more.length > 0 && (
            <section className="mix-hints" aria-label="רעיונות להוספה">
              {more.map(h => { const slot = t.slots.find(s => s.id === h.slot)!, o = slot.options.find(x => x.id === h.id)!; const was = slot.max === 1 ? slot.options.find(x => picks[slot.id]!.includes(x.id)) : undefined; return <button key={`${h.slot}.${h.id}`} type="button" onClick={() => land(`${slot.id}.${o.id}`, () => take(slot, o))}>{!was && <Plus />}<span><b>{h.name}</b><small>{was ? `במקום ${was.name}. ` : ''}{h.text}</small></span></button>; })}
            </section>
          )}
          {t.slots.map(slot => {
            const odd = slot.options.filter(o => !picks[slot.id]!.includes(o.id)).map(o => pushedOut(t, picks, slot.id, o));
            const milk = slot.options.some(o => o.kosher && pushedOut(t, picks, slot.id, o).length);
            return (
              <section key={slot.id} aria-label={slot.title}>
                <h2>{slot.title}{slot.max > 1 && <small>{slot.min > 1 ? `${slot.min} עד ${slot.max}` : `עד ${slot.max}`}</small>}</h2>
                <div className="mix-options">
                  {slot.options.filter(o => !o.left || isHome(o, stock) || picks[slot.id]!.includes(o.id) || start.picks[slot.id]?.includes(o.id)).map(o => {
                    const on = picks[slot.id]!.includes(o.id), item = stockItem(needsOf(o)[0] ?? ''), home = isHome(o, stock), needs = needsOf(o);
                    const bad = [...breaks(o, diets).map(dietName), ...foods.filter(w => !allowed({ foods: [w] })(o))], out = on ? [] : pushedOut(t, picks, slot.id, o), lacks = needs.filter(n => !stock.has(n)).map(n => stockItem(n)?.name ?? n);
                    const small = bad.length ? [`יש בו ${and(bad)}`] : out.length ? [`במקום ${and(out)}`, known && !home && 'אין בבית'] : [slot !== HEAT && o.tastes?.map(tasteName).filter(t => t !== o.name).join(' ו'), known && !home && (needs.length > 1 && lacks.length < needs.length ? `חסר ${and(lacks)}` : 'אין בבית')];
                    return (
                      <button key={o.id} id={`${slot.id}.${o.id}`} type="button" className={`${known && !home ? 'mix-away' : ''} ${out.length ? 'mix-other' : ''}`} aria-pressed={on} disabled={bad.length > 0 && !on} onClick={() => press(slot, o)}>
                        {item && <Pic item={item} size={32} />}
                        <span>{o.name}{small.some(Boolean) && <small>{small.filter(Boolean).join(' · ')}</small>}</span>
                      </button>
                    );
                  })}
                </div>
                {atLeast === slot.id && <p className="mix-why" role="status">{slot.max === 1 ? 'כאן חייבים לבחור אחד. לוחצים על אחר כדי להחליף.' : `כאן צריך לפחות ${slot.min > 1 ? slot.min : 'אחד'}. קודם מוסיפים אחר, ואז מסירים.`}</p>}
                {milk && odd.some(o => o.length) && <p className="mix-why">בשר וחלב לא נבחרים יחד.</p>}
              </section>
            );
          })}
          <details className="mix-diet" open={diet} onToggle={e => setDiet(e.currentTarget.open)}><summary>מישהו לא אוכל משהו?{diets.length > 0 && <small>בלי {and(diets.map(dietName))}</small>}</summary><Without onChange={without} /></details>
          {odd && <p className="mix-odd">{odd}</p>}
          <p className="mix-ahead"><b>להכין מראש?</b> {t.ahead}</p>
          <p className="mix-honest">הכמויות לפי יחסים מקובלים במטבח. השילוב הזה לא נוסה, אז כדאי לטעום בדרך.</p>
        </div>
      </main>
      <footer className="mix-foot">
        <p className="mix-said">
          <span role="status">{said?.text ?? ''}</span>
          {!said && <span className="mix-now" aria-hidden="true">{recipe.title}</span>}
          {said?.elsewhere && <button type="button" onClick={elsewhere}>להפתיע במנה אחרת</button>}
          {before.length > 0 && <button type="button" onClick={() => (before.length === 1 ? land('mix-name', back) : back())}>לחזור אחורה</button>}
        </p>
        <button type="button" className="main-btn main-btn-soft" onClick={surprise}><Dice />הפתעה</button>
        <a className="main-btn" href={`#/${recipe.id}`} onClick={() => { settle(); carryScale(recipe.id, scale); }}>למתכון</a>
      </footer>
    </div>
  );
}
