import { useState } from 'react';
import { addNote, removeNote } from '../data/library';
import type { Recipe } from '../domain/recipe';
import { AutoTextarea } from './AutoTextarea';
import { Clear, Plus } from './icons';

const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });

/** "Less sugar next time": seen before the cooking starts, written without opening the recipe for editing. */
export function Notes({ recipe, canEdit }: { recipe: Recipe; canEdit: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const notes = recipe.notes ?? [];
  if (!notes.length && !canEdit) return null;
  const save = () => {
    if (!text?.trim()) { setText(null); return; }
    if (addNote(recipe, text)) { setText(null); setFailed(false); } else setFailed(true);
  };
  return (
    <section className="notes" aria-label="הערות שלי">
      {notes.length > 0 && <h2>לפעם הבאה</h2>}
      {notes.map(n => (
        <p key={n.id}>
          <span>{n.text}<small>{day(n.date)}</small></span>
          {canEdit && <button type="button" aria-label={`למחוק את ההערה: ${n.text}`} onClick={() => { if (confirm(`למחוק את ההערה?\n\n${n.text}`)) removeNote(recipe, n.id); }}><Clear /></button>}
        </p>
      ))}
      {canEdit && (text === null
        ? <button type="button" className="notes-add" onClick={() => setText('')}><Plus />הערה לפעם הבאה</button>
        : (
          <div className="notes-form">
            <AutoTextarea autoFocus aria-label="הערה לפעם הבאה" placeholder="למשל: פחות סוכר, 5 דקות פחות בתנור" value={text} onChange={e => setText(e.target.value)} />
            {failed && <p role="alert">אין מקום במכשיר לשמור את ההערה.</p>}
            <div><button type="button" className="main-btn" onClick={save}>לשמור</button><button type="button" onClick={() => setText(null)}>ביטול</button></div>
          </div>
        ))}
    </section>
  );
}
