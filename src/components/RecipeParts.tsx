import { enterFrom } from '../kitchen/entered';
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Recipe } from '../domain/recipe';
import { servingsLabel, setupFor } from '../domain/scaling';
import { VIEWS, type View } from '../screens/useRecipeState';
import { homeMemory } from '../screens/homeMemory';
import { toggleLoved, useLoved } from '../kitchen/loved';
import { MadeIt } from './HowWasIt';
import { Back, Heart, Magnifier, Share } from './icons';
import { pictureOf } from './illustrations';
import { Flash } from './Live';
import { Leaf } from './Unfit';
import { isVegan } from '../domain/fit';

/** Splits a long title into two lines of similar length. */
export function titleLines(title: string): string[] {
  const words = title.split(' ');
  if (title.length <= 9 || words.length === 1) return [title];
  let best = [title];
  for (let k = 1; k < words.length; k++) {
    const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    if (Math.max(...lines.map(l => l.length)) < Math.max(...best.map(l => l.length))) best = lines;
  }
  return best;
}

export function TopBar({ id, label, back, onExport }: { id: string; label?: string; back?: { href: string; name: string }; onExport: () => void }) {
  const isLoved = useLoved().has(id);
  return (
    <div className="topbar">
      {!back && homeMemory.fromHistory ? <a href={homeMemory.fromHistory} aria-label="חזרה להיסטוריה"><Back /><span>היסטוריה</span></a> : back ? <a href={back.href}><Back /><span>{back.name}</span></a> : <a href={homeMemory.hash} aria-label="המתכון הסודי, חזרה לכל המתכונים"><Back /><span>המתכון הסודי</span></a>}
      {label && <span className="sample">{label}</span>}
      <button type="button" className="topbar-heart" aria-label="במועדפים" aria-pressed={isLoved} onClick={() => toggleLoved(id)}><Heart on={isLoved} /></button>
      <button type="button" className="topbar-export" aria-haspopup="dialog" aria-label="ייצוא" onClick={onExport}><Share /><span>ייצוא</span></button>
      <button type="button" aria-label="חיפוש מתכון אחר" onClick={() => { homeMemory.focusSearch = true; homeMemory.scroll = 0; location.hash = homeMemory.hash; }}><Magnifier /></button>
    </div>
  );
}

export function Title({ recipe, scale, pulse }: { recipe: Recipe; scale: number; pulse: number }) {
  const lines = titleLines(recipe.title);
  return (
    // The longest line sets the type size, so that every title fits beside the jug.
    <div className={`title ${Math.max(...lines.map(l => l.length)) > 15 ? 'title-long' : ''}`} style={{ '--chars': Math.max(5, ...lines.map(l => l.length)), '--all': recipe.title.length } as CSSProperties}>
      <h1>{lines.map((l, i) => <span key={l}>{i > 0 && ' '}{l}</span>)}</h1>
      <p className="facts">
        <span>{recipe.kosher}{isVegan(recipe) && <Leaf />}</span><span><Flash pulse={pulse}>{servingsLabel(recipe, scale)}</Flash></span><span>{recipe.totalTime}{scale > 1.5 && recipe.totalTime.length <= 10 ? ' לכמות הרגילה' : recipe.totalTime.includes(' ו-') ? '' : ' סך הכול'}</span>
      </p>
    </div>
  );
}

export function Illustration({ recipe }: { recipe: Recipe }) {
  const { url, alt } = pictureOf(recipe);
  return <img className="art" src={url} alt={alt} />;
}

/** What it is cooked in at this scale, and what to watch for. */
export function SetupNote({ recipe, scale, children }: { recipe: Recipe; scale: number; /** Something small at the end of the row. */ children?: ReactNode }) {
  const { setup, note } = setupFor(recipe, scale);
  return <div className={`setup ${note ? 'setup-warn' : ''} ${children ? 'setup-row' : ''}`}><div role="status"><p>{setup}</p>{note && <p>{note}</p>}</div>{children}</div>;
}

export function ViewSwitch({ view, onView }: { view: View; onView: (v: View) => void }) {
  return (
    <nav className="views" aria-label="תצוגת המתכון">
      {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => onView(v.id)}>{v.label}</button>)}
    </nav>
  );
}

/** Where the recipe came from; kept in the background on purpose. */
export function Footer({ recipe, canEdit, canReset, onReset }: { recipe: Recipe; canEdit: boolean; canReset: boolean; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <footer className="foot">
      {canEdit && <a href={`#/edit/${recipe.id}`} onClick={() => enterFrom(recipe.id)}>{recipe.isSample ? 'לערוך ולשמור כמתכון שלי' : 'עריכת המתכון'}</a>}
      <MadeIt recipe={recipe} />
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}>מקור המתכון</button>
      {canReset && <button type="button" onClick={onReset}>להתחיל מחדש</button>}
      {open && <p><b>{recipe.source.label}.</b> {recipe.source.story}{recipe.source.url && <a href={recipe.source.url} target="_blank" rel="noreferrer">למתכון המקורי</a>}</p>}
    </footer>
  );
}
