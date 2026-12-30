import { useState, type CSSProperties } from 'react';
import { isolate } from '../domain/amounts';
import type { Recipe, Step } from '../domain/recipe';
import { setupFor } from '../domain/scaling';
import { renderStepText } from '../domain/stepText';
import { StepText } from './Live';
import { Chevron } from './icons';

interface Props { recipe: Recipe; scale: number; pulse: number; detailed: boolean }

export function StepList({ recipe, scale, pulse, detailed }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { note, time: cookingTime } = setupFor(recipe, scale);
  const text = (t: string) => <StepText segments={renderStepText(t, recipe, scale)} pulse={pulse} />;
  const time = (s: Step) => isolate((s.time ?? '').replace('{time}', cookingTime));
  const toggle = (id: string) => setOpen(was => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; });
  const doneWhen = (s: Step) => s.doneWhen && <span className="step-done"><b>מוכן כש:</b> {s.doneWhen}</span>;

  return (
    <section className={`steps ${detailed ? 'steps-detailed' : 'steps-short'}`} style={{ '--verb': Math.max(...recipe.steps.map(s => s.verb.length)) } as CSSProperties}>
      <h2 className="rule">הכנה</h2>
      <ol>
        {recipe.steps.map(s => {
          if (detailed)
            return (
              <li key={s.id} className="step">
                <div className="step-head"><h3>{s.verb}</h3><span className="step-time">{time(s)}</span></div>
                <p className="step-text">{text(s.detailed ?? s.short)}</p>
                {s.showsScalingNote && note && <p className="step-note">{note}</p>}
                {s.doneWhen && <p>{doneWhen(s)}</p>}
              </li>
            );
          const isOpen = open.has(s.id);
          return (
            <li key={s.id}>
              <button type="button" className="step" aria-expanded={isOpen} onClick={() => toggle(s.id)}>
                <span className="step-verb">{s.verb}</span>
                <span className="step-time">{time(s)}</span>
                <Chevron up={isOpen} />
                <span className="step-text">{text(isOpen ? s.detailed ?? s.short : s.short)}</span>
                {isOpen && s.showsScalingNote && note && <span className="step-note">{note}</span>}
                {isOpen && doneWhen(s)}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
