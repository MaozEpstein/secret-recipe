import { useEffect, useRef, useState } from 'react';
import { addNote, removeNote } from '../data/library';
import { useSynced } from '../data/sync';
import type { Recipe } from '../domain/recipe';
import { addOwnNote, removeOwnNote, useOwnNotes } from '../kitchen/cooked';
import { AutoTextarea } from './AutoTextarea';
import { Clear, Plus } from './icons';

const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });

/** What is written after the cooking has a draft of its own, so that two forms on one page never hold the same words. */
type Place = 'top' | 'after';
const DRAFT = 'secret-recipe:note-draft:';
const keyOf = (id: string, place: Place) => `${DRAFT}${id}${place === 'after' ? ':after' : ''}`;
/** The drafts that are on the screen now. Each belongs to its form, which keeps the note when it leaves: the next screen is drawn before that. */
const onScreen = new Map<string, number>();
/** A draft that nobody holds: the app was closed while it was being written. */
export const draftOf = (id: string, place: Place) => { const key = keyOf(id, place); if (onScreen.get(key)) return null; try { return localStorage.getItem(key); } catch { return null; } };
const keepDraft = (key: string, text: string | null) => { try { if (text?.trim()) localStorage.setItem(key, text); else localStorage.removeItem(key); } catch { /* private mode: it lasts until the page is closed */ } };

interface Props {
  recipe: Recipe;
  /** A note goes into the recipe, and from there to every device. */
  canEdit: boolean;
  /** Without that, a note may be written that stays on this device. */
  own?: boolean;
  /** The notes are seen elsewhere on the same page. */
  onlyAdd?: boolean;
  /** It is written after the cooking. */
  after?: boolean;
  /** Somebody just said that there is something to change. */
  wanted?: boolean;
}

/** "Less sugar next time": seen before the cooking starts, written without opening the recipe for editing. */
export function Notes({ recipe, canEdit, own = false, onlyAdd = false, after = false, wanted = false }: Props) {
  const synced = useSynced(), place = after ? 'after' : 'top', key = keyOf(recipe.id, place);
  // Kept while it is being written: a phone may close the app in the middle of a word.
  const [text, setWords] = useState<string | null>(() => (canEdit || own ? draftOf(recipe.id, place) : null));
  const setText = (next: string | null | ((t: string | null) => string | null)) => setWords(t => { const now = typeof next === 'function' ? next(t) : next; keepDraft(key, now); return now; });
  const [failed, setFailed] = useState(false), [saved, setSaved] = useState(false), [byHand, setByHand] = useState(false);
  const notes = recipe.notes ?? [], mine = useOwnNotes(recipe.id), canAdd = canEdit || own;
  const keep = (words: string) => (canEdit ? addNote(recipe, words) : addOwnNote(recipe.id, words));
  // Whoever writes and goes on without pressing "לשמור" did not mean to throw it away.
  const leaving = useRef(() => {}), form = useRef<HTMLElement>(null), isOpen = text !== null;
  useEffect(() => {
    if (!isOpen) return;
    onScreen.set(key, (onScreen.get(key) ?? 0) + 1);
    return () => { onScreen.set(key, onScreen.get(key)! - 1); };
  }, [isOpen, key]);
  useEffect(() => { leaving.current = () => { if (text?.trim() && keep(text)) keepDraft(key, null); }; });
  // While developing, React leaves once for practice, and the form is still on the page.
  useEffect(() => { const here = form.current; return () => { if (!here?.isConnected) leaving.current(); }; }, []);
  // Only when it is said here and now: the same page opened again later does not ask again.
  const was = useRef(wanted);
  useEffect(() => { if (was.current === wanted) return; was.current = wanted; if (wanted) setText(t => t ?? ''); else setText(t => (t?.trim() ? t : null)); }, [wanted]);

  if (!notes.length && !mine.length && !canAdd) return null;
  const save = () => {
    if (!text?.trim()) { setText(null); return; }
    if (keep(text)) { setText(null); setFailed(false); setSaved(true); } else setFailed(true);
  };
  const row = (id: string, words: string, about: string, remove: (() => void) | null) => (
    <p key={id}>
      <span>{words}<small>{about}</small></span>
      {remove && <button type="button" aria-label={`למחוק את ההערה: ${words}`} onClick={() => { if (confirm(`למחוק את ההערה?\n\n${words}`)) remove(); }}><Clear /></button>}
    </p>
  );
  return (
    <section ref={form} className="notes" aria-label="הערות שלי">
      {!onlyAdd && <>
        {notes.length + mine.length > 0 && <h2>לפעם הבאה</h2>}
        {notes.map(n => row(n.id, n.text, day(n.date), canEdit ? () => removeNote(recipe, n.id) : null))}
        {mine.map(n => row(n.id, n.text, synced ? day(n.date) : `${day(n.date)}, במכשיר הזה`, () => removeOwnNote(n.id)))}
      </>}
      {onlyAdd && saved && text === null && <p className="notes-saved" role="status">ההערה נשמרה, ותופיע בראש המתכון.</p>}
      {canAdd && (text === null
        ? <button type="button" className="notes-add" onClick={() => { setByHand(true); setText(draftOf(recipe.id, place) ?? ''); }}><Plus />הערה לפעם הבאה</button>
        : (
          <div className="notes-form">
            <AutoTextarea autoFocus={byHand} aria-label="הערה לפעם הבאה" placeholder="למשל: פחות סוכר, 5 דקות פחות בתנור" value={text} onChange={e => setText(e.target.value)} />
            {failed && <p role="alert">אין מקום במכשיר לשמור את ההערה.</p>}
            <div><button type="button" className="main-btn" onClick={save}>לשמור</button><button type="button" onClick={() => setText(null)}>ביטול</button></div>
          </div>
        ))}
    </section>
  );
}
