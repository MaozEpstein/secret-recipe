import { enterFrom } from '../kitchen/entered';
import { useState, type CSSProperties } from 'react';
import { isolate } from '../domain/amounts';
import type { Recipe, Step } from '../domain/recipe';
import { setupFor } from '../domain/scaling';
import { renderStepText } from '../domain/stepText';
import { StepText } from './Live';
import { Chevron } from './icons';
import { TimerButton } from './TimerButton';

interface Props { recipe: Recipe; scale: number; pulse: number; detailed: boolean }

export function StepList({ recipe, scale, pulse, detailed }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { note, time: cookingTime } = setupFor(recipe, scale);
  const text = (t: string) => <StepText segments={renderStepText(t, recipe, scale)} pulse={pulse} />;
  const time = (s: Step) => <TimerButton recipe={recipe} step={s} text={isolate((s.time ?? '').replace('{time}', cookingTime))} />;
  const toggle = (id: string) => setOpen(was => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; });
  const doneWhen = (s: Step) => s.doneWhen && <span className="step-done"><b>מוכן כש:</b> {s.doneWhen}</span>;

  return (
    <section className={`steps ${detailed ? 'steps-detailed' : 'steps-short'}`} style={{ '--verb': Math.max(...recipe.steps.map(s => s.verb.length)) } as CSSProperties}>
      <h2 className="rule">הכנה<a className="cook-link" href={`#/cook/${recipe.id}`} onClick={() => enterFrom(recipe.id)}>מתחילים לבשל</a></h2>
      <ol>
        {recipe.steps.map(s => {
          if (detailed)
            return (
              <li key={s.id} className="step">
                <div className="step-head"><h3>{s.verb}</h3>{time(s)}</div>
                <p className="step-text">{text(s.detailed ?? s.short)}</p>
                {s.showsScalingNote && note && <p className="step-note">{note}</p>}
                {s.doneWhen && <p>{doneWhen(s)}</p>}
              </li>
            );
          const isOpen = open.has(s.id);
          return (
            <li key={s.id} className={`step ${isOpen ? 'step-open' : ''}`}>
              {/* It lies under the whole step, so that the timer can be a button of its own on top of it. */}
              <button type="button" className="step-toggle" aria-expanded={isOpen} aria-labelledby={`verb-${s.id} text-${s.id}`} onClick={() => toggle(s.id)} />
              <span className="step-verb" id={`verb-${s.id}`}>{s.verb}</span>
              {time(s)}
              <Chevron up={isOpen} />
              <span className="step-text" id={`text-${s.id}`}>{text(isOpen ? s.detailed ?? s.short : s.short)}</span>
              {isOpen && s.showsScalingNote && note && <span className="step-note">{note}</span>}
              {isOpen && doneWhen(s)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
