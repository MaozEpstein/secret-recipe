import { useState, type CSSProperties } from 'react';
import type { Recipe } from '../domain/recipe';
import { servingsLabel, setupFor } from '../domain/scaling';
import { VIEWS, type View } from '../screens/useRecipeState';
import { homeMemory } from '../screens/homeMemory';
import { Back, Magnifier } from './icons';
import { illustrationUrl } from './illustrations';
import { Flash } from './Live';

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

export function TopBar({ isSample }: { isSample?: boolean }) {
  return (
    <div className="topbar">
      <a href={homeMemory.hash} aria-label="המתכון הסודי, חזרה לספר"><Back /><span>המתכון הסודי</span></a>
      {isSample && <span className="sample">מתכון לדוגמה</span>}
      <button type="button" aria-label="חיפוש בספר" onClick={() => { homeMemory.focusSearch = true; homeMemory.scroll = 0; location.hash = homeMemory.hash; }}><Magnifier /></button>
    </div>
  );
}

export function Title({ recipe, scale, pulse }: { recipe: Recipe; scale: number; pulse: number }) {
  const lines = titleLines(recipe.title);
  return (
    // The longest line sets the type size, so that every title fits beside the jug.
    <div className="title" style={{ '--chars': Math.max(5, ...lines.map(l => l.length)) } as CSSProperties}>
      <h1>{lines.map((l, i) => <span key={l}>{i > 0 && ' '}{l}</span>)}</h1>
      <p className="facts">
        <span>{recipe.kosher}</span><span><Flash pulse={pulse}>{servingsLabel(recipe, scale)}</Flash></span><span>{recipe.totalTime} סך הכול</span>
      </p>
    </div>
  );
}

export const Illustration = ({ recipe }: { recipe: Recipe }) => <img className="art" src={illustrationUrl(recipe.illustration.id)} alt={recipe.illustration.alt} />;

/** What it is cooked in at this scale, and what to watch for. */
export function SetupNote({ recipe, scale }: { recipe: Recipe; scale: number }) {
  const { setup, note } = setupFor(recipe, scale);
  return <div role="status" className={`setup ${note ? 'setup-warn' : ''}`}><p>{setup}</p>{note && <p>{note}</p>}</div>;
}

export function ViewSwitch({ view, onView }: { view: View; onView: (v: View) => void }) {
  return (
    <nav className="views" aria-label="תצוגת המתכון">
      {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => onView(v.id)}>{v.label}</button>)}
    </nav>
  );
}

/** Where the recipe came from; kept in the background on purpose. */
export function Footer({ recipe, canReset, onReset }: { recipe: Recipe; canReset: boolean; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <footer className="foot">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}>מקור המתכון</button>
      {canReset && <button type="button" onClick={onReset}>להתחיל מחדש</button>}
      {open && <p><b>{recipe.source.label}.</b> {recipe.source.story}</p>}
    </footer>
  );
}
