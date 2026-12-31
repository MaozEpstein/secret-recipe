import { Fragment, useRef, useState } from 'react';
import { fitOf, sameUnit, wantedText } from '../domain/adapt/adapt';
import { isolate, scaleIngredient } from '../domain/amounts';
import type { Ingredient, Recipe } from '../domain/recipe';
import { renderStepText, stepAsides } from '../domain/stepText';
import { useCooked } from '../kitchen/cooked';
import { goToFit, keepFit } from '../kitchen/fitting';
import { StepText } from './Live';

const Dials = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 4v6M5 16v4M12 4v2M12 12v8M19 4v9M19 19v1" /><circle cx="5" cy="13" r="2.6" /><circle cx="12" cy="9" r="2.6" /><circle cx="19" cy="16" r="2.6" /></svg>;

/** Small on purpose, in the row of what it is cooked in: whoever only wants to cook does not have to pass it. */
export const FitLink = ({ onOpen }: { onOpen: () => void }) => <button type="button" className="fit-link" aria-haspopup="dialog" onClick={onOpen}><Dials />להתאים אלי</button>;

/** Keeps the adapted recipe beside the one it was made of. */
export function KeepFit({ recipe, scale, className = '' }: { recipe: Recipe; scale: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  // Two quick presses are one version.
  const done = useRef(false);
  return <><button type="button" className={className} onClick={() => { if (done.current) return; if (keepFit(recipe, scale)) done.current = true; else setFailed(true); }}>לשמור כגרסה</button>{failed && <p role="alert">אין במכשיר מקום לשמור.</p>}</>;
}

/** Says all the time that this is not the recipe as it was written, and leads back to it. */
export function FitBar({ recipe, scale, canEdit, onOpen }: { recipe: Recipe; scale: number; canEdit: boolean; onOpen: () => void }) {
  const fit = fitOf(recipe)!, wasMade = useCooked(recipe.id).length > 0;
  return (
    <section className="fit-bar" aria-label="מותאם אליך">
      <p><b>מותאם אליך:</b> {wantedText(fit.base, fit.wanted.picks)}</p>
      <p><small>לפי יחסים מקובלים.{!wasMade && ' עוד לא נוסה.'}</small></p>
      <div>
        <button type="button" aria-haspopup="dialog" onClick={onOpen}>לשנות</button>
        <button type="button" onClick={() => goToFit(recipe, fit.base.id, scale)}>לחזור למקור</button>
        {canEdit && <KeepFit recipe={recipe} scale={scale} />}
      </div>
    </section>
  );
}

/** What it was before, for one ingredient. Null when it is as it was, also when it only looks so at this amount. */
export function wasOf(recipe: Recipe, i: Ingredient, scale: number): string | null {
  const mark = fitOf(recipe)?.marks.items.get(i.id);
  if (!mark) return null;
  if (!mark.was) return 'חדש';
  const a = scaleIngredient(mark.was, scale), b = scaleIngredient(i, scale), other = mark.was.name !== i.name;
  if (!other && a.amount === b.amount && a.unit === b.unit) return null;
  return isolate(other ? `במקום ${[a.amount, a.unit, a.name].filter(Boolean).join(' ')}` : `היה ${[a.amount, sameUnit(a.unit, b.unit) ? '' : a.unit].filter(Boolean).join(' ')}`);
}

/** What left the recipe, said once at the end of the list. */
export function Gone({ recipe }: { recipe: Recipe }) {
  const fit = fitOf(recipe), there = new Set(recipe.parts.flatMap(p => p.ingredients.map(i => i.id)));
  const gone = [...(fit?.marks.items ?? [])].flatMap(([id, m]) => (m.was && !there.has(id) ? [m.was.name] : []));
  return gone.length ? <p className="fit-gone"><b>ירד מהמתכון:</b> {gone.join(', ')}</p> : null;
}

/** The text of a step, with what was added to it set apart. */
export function StepBody(props: { recipe: Recipe; step: string; text: string; scale: number; pulse: number }) {
  const { recipe, step, text, scale } = props;
  return <><StepWords {...props} />{stepAsides(recipe, recipe.steps.find(s => s.id === step)!, text, scale).map(t => <small key={t} className="step-aside">{t}</small>)}</>;
}

function StepWords({ recipe, step, text, scale, pulse }: { recipe: Recipe; step: string; text: string; scale: number; pulse: number }) {
  const mark = fitOf(recipe)?.marks.steps.get(step), say = (t: string) => <StepText segments={renderStepText(t, recipe, scale)} pulse={pulse} />;
  if (mark && 'whole' in mark) return <span className="step-added">{say(text)}</span>;
  const added = (mark?.added ?? []).map(t => [text.lastIndexOf(t), t] as const).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]);
  let from = 0;
  return <>{added.map(([at, t]) => { const before = text.slice(from, at).trim(); from = at + t.length; return <Fragment key={at}>{before && say(before)} <span className="step-added">{say(t)}</span> </Fragment>; })}{say(from ? text.slice(from).trim() : text)}</>;
}
