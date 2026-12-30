import { useDeferredValue, useMemo, useRef, useState, type FormEvent } from 'react';
import { Divider } from '../components/Divider';
import { DishRow } from '../components/Dishes';
import { Back, Clear, Plus } from '../components/icons';
import { Pic } from '../components/Pic';
import { VesselDefs } from '../components/Vessel';
import { useLibrary } from '../data/library';
import { ideaNote, ideasFrom } from '../domain/ideas';
import { mixId, suggestions } from '../domain/mix/mix';
import { mentions } from '../domain/search';
import { BASICS, readList, SHELVES, stockItem, type StockItem } from '../domain/stock';
import { addStock, clearStock, hasChosen, toggleStock, useStock } from '../kitchen/stock';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory } from './homeMemory';
import { useLayout } from './useLayout';

let shelfScroll = 0;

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
        <aside className="pantry-ideas" aria-label="מה אפשר להכין">{chosen ? <Ideas have={have} /> : <Invite />}</aside>
      </div>
    );
  return (
    <div className="pantry">
      <VesselDefs />
      {ideas
        ? <main className="pantry-main"><a className="settings-back" href="#/pantry"><Back />מה יש בבית</a><Ideas have={have} /></main>
        : <><main className="pantry-main" ref={el => { if (el) el.scrollTop = shelfScroll; }} onScroll={e => { shelfScroll = e.currentTarget.scrollTop; }}><Shelves have={have} /></main><footer className="pantry-foot"><a className="main-btn" href="#/pantry/ideas">{chosen ? 'מה אפשר להכין?' : 'לרעיונות, גם בלי לסמן'}</a></footer></>}
    </div>
  );
}

const Invite = () => <div className="pantry-invite"><h2>מסמנים מה יש, ומקבלים רעיונות</h2><p>מהמתכונים שלך, וגם אלתורים לפי תבניות שעובדות.</p><IdeasToImprovise have={new Set(BASICS)} /></div>;

function Shelves({ have }: { have: ReadonlySet<string> }) {
  const [text, setText] = useState('');
  const [added, setAdded] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const typed = text.trim();
  // While a list is being written, everything it names is shown first, ready to be added at once.
  const read = useMemo(() => readList(typed), [typed]);
  const near = useMemo(() => (typed && !read.length ? SHELVES.flatMap(s => s.items).filter(i => (i.words ?? [i.name]).some(w => w.split(' ').some(x => x.startsWith(typed)) || mentions(w, typed))) : []), [typed, read]);
  const found = [...read.map(id => stockItem(id)!), ...near];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const items = read.length ? read.map(id => stockItem(id)!) : near.slice(0, 1);
    if (!items.length) return;
    addStock(items.map(i => i.id));
    setAdded(`נוספו: ${items.map(i => i.name).join(', ')}`);
    setText('');
  };
  const count = [...have].filter(id => !BASICS.includes(id)).length;
  const item = (i: StockItem) => (
    <li key={i.id}>
      <button type="button" className="jar" aria-pressed={have.has(i.id)} onClick={() => { toggleStock(i.id); setAdded(''); }}>
        <span className="jar-pic"><Pic item={i} size={48} /></span><span className="jar-name">{i.name}</span>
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
        <button type="submit" className="pantry-plus" aria-label="להוסיף למדפים" disabled={!found.length}><Plus /></button>
      </form>
      <p className="pantry-said" role="status">{added || (typed && !found.length ? 'אין מדף לזה. אפשר לכתוב שם כללי יותר.' : '')}</p>
      {found.length > 0 && <section className="shelf"><h2>הבנתי</h2><ul>{found.map(item)}</ul></section>}
      {!found.length && SHELVES.map(s => <section key={s.id} className="shelf"><h2>{s.name}</h2><ul>{s.items.map(item)}</ul></section>)}
    </>
  );
}

const FEW = 4;

function Ideas({ have }: { have: ReadonlySet<string> }) {
  const { recipes } = useLibrary();
  const stock = useDeferredValue(have);
  const [all, setAll] = useState(false);
  const ideas = useMemo(() => ideasFrom(recipes, stock), [recipes, stock]);
  const near = ideas.filter(i => i.missing.length <= 3);
  const list = near.length ? near : ideas.slice(0, 3);
  const ready = near.filter(i => !i.missing.length).length;
  return (
    <>
      <h1>מה אפשר להכין</h1>
      <section className="ideas-own">
        <h2>מהמתכונים שלך</h2>
        <p role="status">{!hasChosen(stock) ? 'עוד לא סימנת מה יש בבית.' : ready ? (ready === 1 ? 'מתכון אחד מוכן להכנה עכשיו.' : `${ready} מתכונים מוכנים להכנה עכשיו.`) : list.length ? 'אין מתכון עם הכול, אבל אלה קרובים.' : 'שום מתכון לא קרוב. אפשר לאלתר.'}</p>
        <ul className="dishes dishes-row">{(all ? list : list.slice(0, FEW)).map(i => <DishRow key={i.recipe.id} recipe={i.recipe} note={ideaNote(i.missing, i.swaps)} ready={!i.missing.length} />)}</ul>
        {!all && list.length > FEW && <button type="button" className="more" onClick={() => setAll(true)}>עוד {list.length - FEW}</button>}
      </section>
      <section>
        <h2>לאלתר</h2>
        <IdeasToImprovise have={stock} />
      </section>
    </>
  );
}

function IdeasToImprovise({ have }: { have: ReadonlySet<string> }) {
  const list = useMemo(() => suggestions(have), [have]);
  const chosen = hasChosen(have);
  return (
    <ul className="mixes">
      {list.map(({ template, picks, recipe, missing }) => (
        <li key={template.id} style={themeStyle(recipe.category)}>
          <a href={`#/improvise/${mixId(template, picks)}`}>
            <b>{template.name}</b>
            <span>{chosen && missing.length <= 3 ? recipe.title : template.blurb}</span>
            {chosen && <small className={missing.length ? '' : 'ready'}>{ideaNote(missing)}</small>}
          </a>
        </li>
      ))}
    </ul>
  );
}

