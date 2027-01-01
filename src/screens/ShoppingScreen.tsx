import { useState, type FormEvent } from 'react';
import { Back, Bin, Cart, Clear, Copy, Plus, Tick, WhatsApp } from '../components/icons';
import { besides } from '../components/besides';
import { Pic } from '../components/Pic';
import { useSheet } from '../components/useSheet';
import { VesselDefs } from '../components/Vessel';
import { useSync, useSynced } from '../data/sync';
import { useLibrary } from '../data/library';
import { toFraction } from '../domain/amounts';
import { byDepartment, type DepartmentId, type Row } from '../domain/shopping';
import { stockItem } from '../domain/stock';
import { shoppingMessage, whatsAppLink } from '../export/content';
import { addOwn, dropOwn, dropLost, dropRecipe, finish, isMissing, tick, useLost, usePastLists, useShopping } from '../kitchen/shopping';
import type { CategoryId } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory } from './homeMemory';

/** Every department in the colour of the dishes that come out of it. */
const COLOUR: Record<DepartmentId, CategoryId> = { greens: 'salads', dairy: 'dairy', meat: 'meat', bread: 'breads', dry: 'soups', baking: 'cakes', sauces: 'spreads', drinks: 'drinks', other: 'sides' };

/** What to buy for the recipes that were chosen, each thing once, by the departments of the shop. */
export function ShoppingScreen() {
  const { wants, buy, home, done } = useShopping();
  const hasPast = usePastLists().length > 0, lost = useLost(), synced = useSynced(), sync = useSync(), { canEdit } = useLibrary();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const [ending, setEnding] = useState(false);
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) { addOwn(text); setText(''); } };
  const empty = !buy.length && !home.length && !done.length;
  const message = shoppingMessage(buy, home, wants.map(w => w.recipe.title));
  const copy = () => navigator.clipboard.writeText(message).then(() => setSaid('הרשימה הועתקה.'), () => setSaid('הדפדפן לא מאפשר להעתיק כאן.'));

  return (
    <div className="pantry shopping">
      <VesselDefs />
      <main className="pantry-main">
        <div className="shopping-in">
          <a className="settings-back" href={homeMemory.hash}><Back />המתכון הסודי</a>
          <div className="shopping-title">
            <h1>רשימת קניות</h1>
            {!empty && <><a className="shopping-send" href={whatsAppLink(message)} target="_blank" rel="noreferrer" aria-label="לשלוח בוואטסאפ"><WhatsApp /></a><button type="button" className="shopping-copy" aria-label="להעתיק את הרשימה" onClick={() => void copy()}><Copy /></button></>}
          </div>
          <p className="pantry-said" role="status">{said}</p>
          {canEdit && !sync.on && !sync.left && !sync.busy && sync.outside && <p className="shopping-alone">הרשימה הזו רק במכשיר הזה. <a href="#/settings">למה?</a></p>}
          {canEdit && sync.on && sync.problem && sync.problem !== 'server' && sync.problem !== 'changed' && <p className="shopping-alone">{sync.problem === 'offline' ? 'אין חיבור. הרשימה תגיע לשאר המכשירים כשהוא יחזור.' : <>הרשימה לא מגיעה לשאר המכשירים. <a href="#/settings">למה?</a></>}</p>}
          {lost.length > 0 && <div className="shopping-lost" role="status"><p>{synced ? (lost.length === 1 ? 'מתכון שברשימה לא נמצא כאן. אולי הוא נמחק, ואולי נוסף במכשיר אחר ויגיע בעוד כמה דקות.' : `${lost.length} מתכונים שברשימה לא נמצאים כאן. אולי הם נמחקו, ואולי נוספו במכשיר אחר ויגיעו בעוד כמה דקות.`) : lost.length === 1 ? 'מתכון שהיה ברשימה נמחק, והמצרכים שלו ירדו ממנה.' : `${lost.length} מתכונים שהיו ברשימה נמחקו, והמצרכים שלהם ירדו ממנה.`}</p><button type="button" onClick={() => dropLost(lost)}>{synced ? 'להוריד מהרשימה' : 'הבנתי'}</button></div>}
          {wants.length > 0 && (
            <section className="shopping-making">
              <h2>מה מכינים</h2>
              <ul className="shopping-recipes">
                {wants.map(({ recipe, scale }) => (
                  <li key={recipe.id} style={themeStyle(recipe.category)}>
                  <a href={`#/${recipe.id}`}>{recipe.title}{wants.some(w => w.recipe !== recipe && w.recipe.title === recipe.title) && <small>{besides(recipe, wants.map(w => w.recipe))}</small>}{scale !== 1 && <small>פי <bdi dir="ltr">{toFraction(scale)}</bdi></small>}</a>
                  <button type="button" aria-label={`להסיר מהרשימה: ${recipe.title}`} onClick={() => dropRecipe(recipe.id)}><Clear /></button>
                </li>
              ))}
              </ul>
            </section>
          )}
          <form className="search-field pantry-add" onSubmit={submit}>
            <input type="text" enterKeyHint="done" autoComplete="off" aria-label="להוסיף לרשימה" placeholder="נייר סופג, 2 בננות" value={text} onChange={e => setText(e.target.value)} />
            <button type="submit" className="pantry-plus" aria-label="להוסיף לרשימה" disabled={!text.trim()}><Plus /></button>
          </form>

          {empty && <div className="shopping-empty"><Cart /><p>הרשימה ריקה.</p><p>פותחים מתכון, בוחרים כמות ולוחצים על העגלה שליד המצרכים. מצרכים מכמה מתכונים מתחברים לבד.</p>{hasPast && <a href="#/history/shopping">לשחזר רשימה קודמת</a>}</div>}
          {!empty && !buy.length && <p className="shopping-all">{done.length ? 'הכול נקנה.' : 'אין מה לקנות. כדאי לבדוק שיש מספיק ממה שבבית.'}</p>}
          <div className="shopping-aisles">
            {byDepartment(buy).map(d => (
              <section key={d.id} className="aisle" style={themeStyle(COLOUR[d.id])}>
                <h2>{d.name}</h2>
                <ul>{d.rows.map(r => <Item key={r.key} row={r} on={false} />)}</ul>
              </section>
            ))}
          </div>
          {done.length > 0 && <section className="aisle aisle-done"><h2>כבר בעגלה</h2><ul>{done.map(r => <Item key={r.key} row={r} on />)}</ul></section>}
          {home.length > 0 && (
            <section className="aisle aisle-home">
              <h2>כנראה יש בבית</h2>
              <p>לפי ״מה יש בבית״. כדאי לבדוק שיש מספיק.</p>
              <ul>
                {home.map(r => (
                  <li key={r.key}><span className="aisle-row"><span className="aisle-name"><b>{r.name}</b></span><span className="aisle-amount">{r.amount}</span></span><button type="button" className="aisle-need" aria-label={`חסר לי: ${r.name}`} onClick={() => isMissing(r.key)}>חסר לי</button></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      {!empty && <footer className="pantry-foot"><button type="button" className={`main-btn ${done.length ? '' : 'main-btn-soft'}`} onClick={() => setEnding(true)}>{done.length ? 'סיימתי לקנות' : 'לרוקן את הרשימה'}</button></footer>}
      {ending && <Ending done={done} left={buy} onClose={() => setEnding(false)} />}
    </div>
  );
}

/** The line that was pressed leaves its place. Whoever moves by the keyboard goes on from the next one. */
function passOn(pressed: HTMLElement) {
  const li = pressed.closest('li'), next = li?.nextElementSibling ?? li?.previousElementSibling, kind = pressed.className;
  setTimeout(() => { if (document.activeElement === document.body) (next?.querySelector<HTMLElement>(`.${kind}`) ?? next?.querySelector('button'))?.focus({ preventScroll: true }); });
}

function Item({ row, on }: { row: Row; on: boolean }) {
  const own = row.key.startsWith('own:'), item = row.stock ? stockItem(row.stock) : undefined;
  // For one recipe its share is the whole amount, so only its name is told. An amount never moves to the next line without its recipe.
  const from = row.from.length > 1 ? row.from.map(f => `${f.title}\u00a0${f.amount.replace(/ /g, '\u00a0')}`).join('\u00a0· ') : row.from[0]?.title;
  return (
    <li>
      <button type="button" className="aisle-row" aria-pressed={on} onClick={e => { passOn(e.currentTarget); tick(row, !on); }}>
        <Tick on={on} />
        <span className="aisle-name"><b>{row.name}</b>{from && !on && <small>{from}</small>}</span>
        {row.amount && <span className="aisle-amount">{row.amount}</span>}
        <span className="aisle-pic" aria-hidden="true">{item && <Pic item={item} size={34} />}</span>
      </button>
      {own && <button type="button" className="aisle-drop" aria-label={`למחוק: ${row.name}`} onClick={e => { passOn(e.currentTarget); dropOwn(row.key); }}><Bin /></button>}
    </li>
  );
}

function Ending({ done, left, onClose }: { done: Row[]; left: Row[]; onClose: () => void }) {
  const end = (keep: boolean) => { finish(done, left, keep); onClose(); };
  const known = done.some(r => r.stock);
  return (
    <dialog className="sheet shopping-end" aria-labelledby="ending-title" {...useSheet(onClose)}>
      <div>
        <h2 id="ending-title">{done.length ? 'סיימנו לקנות' : 'לרוקן את הרשימה?'}</h2>
        <p>הרשימה תישמר בהיסטוריה, ואפשר יהיה לשחזר אותה.</p>
        {known && <p>מה שנקנה יסומן גם ב״מה יש בבית״.</p>}
        {left.length > 0 && <p>{left.length === 1 ? 'נשאר דבר אחד שלא סומן.' : `נשארו ${left.length} דברים שלא סומנו.`}</p>}
        {done.length > 0 && left.length > 0 && <button type="button" className="main-btn" onClick={() => end(true)}>להשאיר לפעם הבאה</button>}
        <button type="button" className={`main-btn ${done.length && left.length ? 'main-btn-soft' : ''}`} onClick={() => end(false)}>{done.length && !left.length ? 'לסיים' : 'לרוקן הכול'}</button>
        <button type="button" className="sheet-close" onClick={onClose}>חזרה לרשימה</button>
      </div>
    </dialog>
  );
}
