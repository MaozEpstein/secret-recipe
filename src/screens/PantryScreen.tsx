import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Divider } from '../components/Divider';
import { DishRow } from '../components/Dishes';
import { Back, Clear, Dice, Plus } from '../components/icons';
import { Pic } from '../components/Pic';
import { Tonight } from '../components/Tonight';
import { Leaf, SmallX } from '../components/Unfit';
import { VesselDefs } from '../components/Vessel';
import { useLibrary } from '../data/library';
import { isUnfit, isVegan } from '../domain/fit';
import { ideaNote, ideasFrom, lackOf, urgentNote } from '../domain/ideas';
import { couple, suggestions, surpriseEvening } from '../domain/mix/choose';
import { mixId, TEMPLATES, weight } from '../domain/mix/mix';
import { mentions } from '../domain/search';
import { ANYTHING, BASICS, goneIn, readList, SHELVES, unread, stockItem, type StockItem } from '../domain/stock';
import { addStock, clearStock, hasChosen, toggleStock, useStock } from '../kitchen/stock';
import { improvised, improvisedBefore, rememberImprovised } from '../kitchen/improvised';
import { useEvening } from '../kitchen/today';
import { forGuests, useStanding, useStandingFoods, useUsualScale, useWish } from '../kitchen/tonight';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory } from './homeMemory';
import { useLayout } from './useLayout';

/** Where each list was left, so that coming back lands on the same row. */
let shelfScroll = 0, ideaScroll = 0, showAll = false;

/** What is at home, on shelves; and what can be made of it. Side by side where there is room, and otherwise one after the other. */
export function PantryScreen({ ideas }: { ideas: boolean }) {
  const layout = useLayout();
  const wide = layout === 'wide' || layout === 'low';
  const have = useStock();
  const chosen = hasChosen(have);
  if (wide)
    return (
      <div className="pantry pantry-wide">
        <VesselDefs />
        <main className="pantry-side"><Shelves have={have} /></main>
        <Divider part="pantry" />
        <aside className="pantry-ideas" aria-label="מה אפשר להכין" ref={el => { if (el) el.scrollTop = ideaScroll; }} onScroll={e => { ideaScroll = e.currentTarget.scrollTop; }}>{chosen ? <Ideas have={have} /> : <Invite />}</aside>
      </div>
    );
  return (
    <div className="pantry">
      <VesselDefs />
      {ideas
        ? <main className="pantry-main" ref={el => { if (el) el.scrollTop = ideaScroll; }} onScroll={e => { ideaScroll = e.currentTarget.scrollTop; }}><a className="settings-back" href="#/pantry"><Back />מה יש בבית</a><Ideas have={have} /></main>
        : <><main className="pantry-main" ref={el => { if (el) el.scrollTop = shelfScroll; }} onScroll={e => { shelfScroll = e.currentTarget.scrollTop; }}><Shelves have={have} /></main><footer className="pantry-foot"><a className="main-btn" href="#/pantry/ideas" onClick={() => { ideaScroll = 0; }}>{chosen ? 'מה אפשר להכין?' : 'לרעיונות, גם בלי לסמן'}</a></footer></>}
    </div>
  );
}

const Invite = () => <div className="pantry-invite"><h2>מסמנים מה יש, ומקבלים רעיונות</h2><p>מהמתכונים שלך, וגם אלתורים לפי תבניות שעובדות.</p><IdeasToImprovise have={new Set(BASICS)} /></div>;

function Shelves({ have }: { have: ReadonlySet<string> }) {
  const diets = useStanding(), foods = useStandingFoods();
  const [text, setText] = useState('');
  const [added, setAdded] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const typed = text.trim();
  // While a list is being written, everything it names is shown first, ready to be added at once.
  const read = useMemo(() => readList(typed), [typed]);
  /** "נגמר החלב" takes it off. */
  const gone = useMemo(() => goneIn(typed).filter(id => have.has(id) && !read.includes(id)), [typed, have, read]);
  const near = useMemo(() => (typed && !read.length && !goneIn(typed).length ? SHELVES.flatMap(s => s.items).filter(i => (i.words ?? [i.name]).some(w => w.split(' ').some(x => x.startsWith(typed)) || mentions(w, typed))) : []), [typed, read]);
  const found = [...read.map(id => stockItem(id)!), ...near];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const items = read.length ? read.map(id => stockItem(id)!) : near.slice(0, 1);
    if (!items.length && !gone.length) return;
    if (items.length) addStock(items.map(i => i.id));
    gone.forEach(toggleStock);
    const lost = read.length ? unread(typed) : [];
    setAdded([items.length && `נוספו: ${items.map(i => i.name).join(', ')}`, gone.length && `הורדו: ${gone.map(id => stockItem(id)!.name).join(', ')}`, lost.length && `לא הכרתי: ${lost.join(', ')}`].filter(Boolean).join('. '));
    setText('');
  };
  const count = [...have].filter(id => !BASICS.includes(id)).length;
  const item = (i: StockItem) => (
    <li key={i.id}>
      <button type="button" className="jar" aria-pressed={have.has(i.id)} onClick={() => { toggleStock(i.id); setAdded(''); }}>
        <span className="jar-pic"><Pic item={i} size={48} />{isUnfit(i.name, diets, foods) && <SmallX />}</span><span className="jar-name">{i.name}</span>
      </button>
    </li>
  );
  return (
    <>
      <a className="settings-back" href={homeMemory.hash}><Back />המתכון הסודי</a>
      <div className="pantry-title"><h1>מה יש בבית?</h1>{count > 0 && <button type="button" onClick={() => { if (confirm('לרוקן את המדפים ולסמן מחדש?')) clearStock(); }}>לרוקן</button>}</div>
      <form className="search-field pantry-add" onSubmit={submit}>
        <input ref={input} type="text" enterKeyHint="done" autoComplete="off" aria-label="להוסיף מצרכים" placeholder="עוף, גזר, שתי עגבניות" value={text} onChange={e => { setText(e.target.value); setAdded(''); }} />
        {typed && <button type="button" aria-label="לנקות" onClick={() => { setText(''); input.current?.focus(); }}><Clear /></button>}
        <button type="submit" className="pantry-plus" aria-label="להוסיף למדפים" disabled={!found.length && !gone.length}><Plus /></button>
      </form>
      <p className="pantry-said" role="status">{added || (gone.length ? `יורד מהמדפים: ${gone.map(id => stockItem(id)!.name).join(', ')}` : typed && !found.length ? (goneIn(typed).length ? 'זה כבר לא מסומן בבית.' : 'אין מדף לזה. אפשר לכתוב שם כללי יותר.') : '')}</p>
      {found.length > 0 && <section className="shelf"><h2>הבנתי</h2><ul>{found.map(item)}</ul></section>}
      {!found.length && SHELVES.map(s => <section key={s.id} className="shelf"><h2>{s.name}</h2><ul>{s.items.map(item)}</ul></section>)}
    </>
  );
}

/** The first time takes long on an old phone, so the screen comes first and the ideas after it. Later they are there at once, and the place on the screen is kept. */
let worked = false;
function Ideas({ have }: { have: ReadonlySet<string> }) {
  const ready = useDeferredValue(true, worked);
  useEffect(() => { if (ready) worked = true; }, [ready]);
  return <><h1>מה אפשר להכין</h1><Tonight />{ready ? <IdeaLists have={have} /> : <p role="status">רגע, בודקים מה יוצא ממה שיש…</p>}</>;
}

function IdeaLists({ have }: { have: ReadonlySet<string> }) {
  const { recipes } = useLibrary();
  const stock = useDeferredValue(have), layout = useLayout();
  const [all, setAll] = useState(showAll);
  const { limits, first } = useDeferredValue(useWish());
  const ideas = useMemo(() => ideasFrom(recipes, stock, { first, limits }), [recipes, stock, first, limits]);
  const near = ideas.filter(i => i.missing.length <= 3);
  const list = near.length ? near : ideas.slice(0, 3);
  const ready = near.filter(i => !i.missing.length).length;
  // On a phone what can be improvised should not be two screens down, unless there is really something to choose from.
  const few = (layout === 'phone' || layout === 'compact') && ready < 3 ? 2 : 4;
  return (
    <>
      <section className="ideas-own">
        <h2>מהמתכונים שלך</h2>
        <p role="status">{!hasChosen(stock) ? 'עוד לא סימנת מה יש בבית.' : ready ? (ready === 1 ? 'מתכון אחד מוכן להכנה עכשיו.' : `${ready} מתכונים מוכנים להכנה עכשיו.`) : near.length ? 'אין מתכון עם הכול, אבל אלה קרובים.' : list.length ? 'אין מתכון קרוב. אלה דורשים קנייה, ואפשר גם לאלתר.' : 'שום מתכון לא מתאים. אפשר לאלתר.'}</p>
        <ul className="dishes dishes-row">{(all ? list : list.slice(0, few)).map(i => <DishRow key={i.recipe.id} recipe={i.recipe} note={[ideaNote(i.missing, i.swaps), urgentNote(i.urgent)].filter(Boolean).join('. ')} ready={!i.missing.length} />)}</ul>
        {!all && list.length > few && <button type="button" className="more" onClick={e => { const rows = e.currentTarget.previousElementSibling; showAll = true; flushSync(() => setAll(true)); rows?.children[few]?.querySelector('a')?.focus({ preventScroll: true }); }}>עוד {list.length - few}</button>}
      </section>
      <section>
        <h2>לאלתר</h2>
        <IdeasToImprovise have={stock} />
      </section>
    </>
  );
}

const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ו${names.at(-1)}`);

function IdeasToImprovise({ have }: { have: ReadonlySet<string> }) {
  const usual = useUsualScale(), chosen = hasChosen(have), now = useWish(), { wish, first } = useDeferredValue(now);
  const [none, setNone] = useState(false);
  // Turned over every evening, and still while one is looking.
  const evening = useEvening();
  const { list, second, left } = useMemo(() => {
    const when = { evening, past: improvisedBefore(Date.now()) };
    const all = suggestions(chosen ? have : ANYTHING, when, wish);
    return couple(chosen ? all : TEMPLATES.flatMap(t => all.find(s => s.template === t) ?? []), have, when, wish);
  }, [have, chosen, wish, evening]);
  const surprise = () => {
    const s = surpriseEvening(chosen ? have : ANYTHING, improvised(), now.wish);
    if (!s) return setNone(true);
    rememberImprovised(s.recipe.id);
    forGuests(null);
    location.hash = `#/improvise/${s.recipe.id}`;
  };
  const out = TEMPLATES.filter(t => !list.some(s => s.template === t)).map(t => t.name), names = (ids: string[]) => and(ids.map(id => stockItem(id)!.name));
  return (
    <>
      {list.length > 0 && <button type="button" className="main-btn main-btn-soft pantry-surprise" onClick={surprise}><Dice />תפתיעו אותי</button>}
      {(none || !list.length) && <p role="status">שום תבנית לא מתאימה לכל מה שסומן ב״מה חשוב היום״. אפשר להוריד משהו אחד ולנסות שוב.</p>}
      {second && <p>אין מנה אחת לכל מה שצריך לגמור, אז שתי הראשונות משלימות זו את זו.</p>}
      {chosen && first.length > 0 && left.length > 0 && list.length > 0 && <p>לא מצאתי מה לאלתר עם {names(left)}.</p>}
      <ul className="mixes">
        {list.map(({ template, picks, recipe, missing, urgent }) => (
          <li key={recipe.id} style={themeStyle(recipe.category)}>
            <a href={`#/improvise/${mixId(template, picks)}`} onClick={() => forGuests(null)}>
              <b>{chosen && weight(missing) <= 3 ? <>{recipe.title}{isVegan(recipe) && <Leaf />}</> : template.name}</b>
              <span>{chosen && weight(missing) <= 3 ? `${recipe.kosher} · ${recipe.totalTime}` : template.blurb}</span>
              {chosen && <small className={missing.length ? '' : 'ready'}>{ideaNote(missing, lackOf(recipe, have).swaps)}</small>}
              {urgent.length > 0 && <small>{urgentNote(urgent, usual)}</small>}
            </a>
          </li>
        ))}
      </ul>
      {list.length > 0 && out.length > 0 && <p>לא מתאים להיום: {out.join(', ')}.</p>}
    </>
  );
}
