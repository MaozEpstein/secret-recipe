import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { Back } from '../components/icons';
import { pictureOf } from '../components/illustrations';
import { IngredientList } from '../components/IngredientList';
import { KeepFit, StepBody } from '../components/FitBar';
import { Notes } from '../components/Notes';
import { SetupNote } from '../components/RecipeParts';
import { RescueSheet } from '../components/RescueSheet';
import { Against } from '../components/Against';
import { SaveMix } from '../components/SaveMix';
import { openSubstitutes } from '../components/SubstituteSheet';
import { TimerButton } from '../components/TimerButton';
import { SmallX, useUnfitName } from '../components/Unfit';
import { usePress } from '../components/usePress';
import { Vessels, VesselDefs } from '../components/Vessel';
import { useLibrary } from '../data/library';
import { isolate, scaleIngredient } from '../domain/amounts';
import { fitOf, isFit, wantedText } from '../domain/adapt/adapt';
import { isMix } from '../domain/mix/mix';
import type { Recipe, Step } from '../domain/recipe';
import { servingsLabel, setupFor, timeFor } from '../domain/scaling';
import { referencedIds } from '../domain/stepText';
import { itemsOf } from '../domain/search';
import { BASICS, isMinor, stockItem } from '../domain/stock';
import { hasChosen, toggleStock, useStock } from '../kitchen/stock';
import { useAwake } from '../kitchen/awake';
import { returnTo } from '../kitchen/entered';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory } from './homeMemory';
import { useLayout } from './useLayout';
import { keptAt, placeKey, useRecipeState } from './useRecipeState';

const HOURS_12 = 43_200_000;
/** Where the cooking stopped, if it was today. Yesterday's cake starts from the beginning. */
function loadPlace(id: string, last: number): number {
  try {
    const saved = JSON.parse(keptAt(placeKey(id)) ?? 'null') as { page: number; at: number } | null;
    return saved && Number.isInteger(saved.page) && Date.now() - saved.at < HOURS_12 && saved.page > 0 && saved.page < last ? saved.page : 0;
  } catch { return 0; }
}

/**
 * One step on the whole screen, to be read from across the counter.
 * Page 0 gathers the ingredients, pages 1 to n are the steps, and the last one ends.
 */
export function CookScreen({ recipe }: { recipe: Recipe }) {
  const { canEdit } = useLibrary();
  const layout = useLayout();
  const { scale, ticked, toggle } = useRecipeState(recipe.id);
  const last = recipe.steps.length + 1;
  const [page, setPage] = useState(() => loadPlace(recipe.id, last));
  const [rescue, setRescue] = useState(false);
  const main = useRef<HTMLElement>(null), fit = fitOf(recipe);
  useAwake(true);

  useEffect(() => {
    try { if (page > 0 && page < last) localStorage.setItem(placeKey(recipe.id), JSON.stringify({ page, at: Date.now() })); else for (const k of [placeKey(recipe.id), placeKey(recipe.id).replace('--egg-egg', '')]) localStorage.removeItem(k); } catch { /* private mode */ }
    if (main.current) main.current.scrollTop = 0;
  }, [page, last, recipe.id]);

  const go = (by: number) => setPage(p => Math.min(last, Math.max(0, p + by)));
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
      // The book is read from right to left, so the next page is on the left.
      if (e.key === 'ArrowLeft' || e.key === 'PageDown') go(1);
      else if (e.key === 'ArrowRight' || e.key === 'PageUp') go(-1);
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });

  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (e: TouchEvent) => { touch.current = e.touches.length === 1 ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY } : null; },
    onTouchEnd: (e: TouchEvent) => {
      const from = touch.current;
      touch.current = null;
      if (!from || (e.target as HTMLElement).closest('textarea')) return;
      const dx = e.changedTouches[0]!.clientX - from.x, dy = e.changedTouches[0]!.clientY - from.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(dx > 0 ? 1 : -1);
    },
  };

  const step = recipe.steps[page - 1];
  const next = page === 0 ? 'מוכנים, מתחילים' : page === last - 1 ? 'סיימנו' : 'הבא';
  return (
    <div className={`cook cook-${layout}`} style={themeStyle(recipe.category)}>
      <VesselDefs />
      <header className="cook-top">
        <a href={`#/${recipe.id}`} onClick={e => { e.preventDefault(); returnTo(recipe.id); }}><Back /><span>{recipe.title}</span></a>
        <ol className="cook-dots" aria-hidden="true">{recipe.steps.map((s, k) => <li key={s.id} className={k + 1 < page ? 'past' : k + 1 === page ? 'now' : ''} />)}</ol>
      </header>
      <main ref={main} className="cook-main" {...swipe}>
        <div key={page} className="cook-page">
          {page === 0 && (
            <>
              <h1>לפני שמתחילים</h1>
              <p className="cook-servings">{servingsLabel(recipe, scale)}, {timeFor(recipe, scale)}. מוציאים את הכול ומסמנים.</p>
              {fit && <p className="fit-bar"><b>מותאם אליך:</b> {wantedText(fit.base, fit.wanted.picks)}</p>}
              <Against recipe={recipe} />
              <SetupNote recipe={recipe} scale={scale} />
              <Notes recipe={recipe} canEdit={false} />
              <IngredientList recipe={recipe} scale={scale} pulse={0} ticked={ticked} onToggle={toggle} size={layout === 'phone' || layout === 'compact' ? 'large' : 'large-wide'} />
            </>
          )}
          {step && <><StepPage recipe={recipe} step={step} number={page} scale={scale} /><button type="button" className="cook-rescue" onClick={() => setRescue(true)}>משהו השתבש?</button></>}
          {page === last && (
            <>
              <h1>בתיאבון!</h1>
              <p className="cook-text">{recipe.title} מוכן להגשה.</p>
              <img className="cook-art" src={pictureOf(recipe).url} alt="" />
              {fit && canEdit && <><p className="cook-servings">יצא טוב? אפשר לשמור את ההתאמה ליד המתכון המקורי.</p><KeepFit recipe={recipe} scale={scale} className="main-btn" /></>}
              {isMix(recipe.id) && !fit && canEdit && <><p className="cook-servings">יצא טוב? אפשר לשמור את האלתור, ולשנות אחר כך מה שרוצים.</p><SaveMix recipe={recipe} scale={scale} /></>}
              <UsedUp recipe={recipe} />
              {!recipe.isSample && !isMix(recipe.id) && !isFit(recipe.id) && canEdit && <><p className="cook-servings">איך יצא? אפשר לכתוב עכשיו מה לשנות.</p><Notes recipe={recipe} canEdit /></>}
              <p className="cook-end"><a href={`#/${recipe.id}`} onClick={e => { e.preventDefault(); returnTo(recipe.id); }}>חזרה למתכון</a><a href={homeMemory.hash}>לכל המתכונים</a></p>
            </>
          )}
        </div>
      </main>
      {rescue && <RescueSheet recipe={recipe} onClose={() => setRescue(false)} />}
      <nav className="cook-nav" aria-label="מעבר בין שלבים">
        <button type="button" className="main-btn main-btn-soft" disabled={page === 0} onClick={() => go(-1)}>הקודם</button>
        <span role="status">{step ? `שלב ${page} מתוך ${recipe.steps.length}` : ''}</span>
        {page < last && <button type="button" className="main-btn" onClick={() => go(1)}>{next}</button>}
      </nav>
    </div>
  );
}

/** What went into the pot may be gone from the shelves. Only for whoever keeps the shelves up to date. */
function UsedUp({ recipe }: { recipe: Recipe }) {
  const stock = useStock();
  // What was there when this page opened stays on it, so that a press can be taken back.
  const [items] = useState(() => (hasChosen(stock) ? [...itemsOf(recipe)] : []).filter(id => stock.has(id) && !BASICS.includes(id)).map(id => stockItem(id)!).filter(i => !isMinor(i.id)));
  if (!items.length) return null;
  return (
    <section className="cook-used" aria-label="מה נגמר">
      <h2>נגמר משהו?</h2>
      <p>מה שנלחץ יורד מ״מה יש בבית״.</p>
      <div className="tonight-chips">{items.map(i => <button key={i.id} type="button" aria-pressed={!stock.has(i.id)} onClick={() => toggleStock(i.id)}>{i.name}</button>)}</div>
    </section>
  );
}

function StepPage({ recipe, step, number, scale }: { recipe: Recipe; step: Step; number: number; scale: number }) {
  const press = usePress(), unfit = useUnfitName();
  const { note, time } = setupFor(recipe, scale);
  const items = useMemo(() => {
    const ids = [...new Set(referencedIds(step.short + (step.detailed ?? '')))];
    const all = recipe.parts.flatMap(p => p.ingredients);
    return ids.map(id => all.find(i => i.id === id)!);
  }, [recipe, step]);
  return (
    <>
      <h1><small>{number}</small>{step.verb}</h1>
      <p className="cook-text"><StepBody recipe={recipe} step={step.id} text={step.detailed ?? step.short} scale={scale} pulse={0} /></p>
      <TimerButton recipe={recipe} step={step} text={isolate((step.time ?? '').replace('{time}', time))} large />
      {step.showsScalingNote && note && <p className="setup setup-warn">{note}</p>}
      {items.length > 0 && (
        <ul className="cook-items" aria-label="המצרכים של השלב">
          {items.map(i => {
            const s = scaleIngredient(i, scale);
            return (
              <li key={i.id}>
                <button type="button" aria-label={`${s.amount} ${s.unit} ${s.name}${unfit(i.name) ? ', לא מתאים' : ''}: תחליפים`} {...press(() => {}, () => openSubstitutes({ recipe, ingredient: i, scale, cooking: true }))}>
                  <Vessels ingredient={i} scaled={s} empty={false} cup={38} room={120} />
                  <span><b><bdi dir="ltr">{s.amount}</bdi>{s.unit && ` ${s.unit}`}</b> {s.name} {unfit(i.name) && <SmallX />}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {step.doneWhen && <p className="cook-done"><b>מוכן כש:</b> {step.doneWhen}</p>}
    </>
  );
}
