import { isolate, scaleIngredient } from '../domain/amounts';
import type { Recipe } from '../domain/recipe';
import { Flash } from './Live';
import { Tick } from './icons';
import { openSubstitutes, SubstituteHint } from './SubstituteSheet';
import { SmallX, useUnfitName } from './Unfit';
import { usePress } from './usePress';
import { Vessels } from './Vessel';

/**
 * large    the ingredients view: big vessels, big amounts
 * side     a column beside the steps
 * compact  two columns, opened above the steps on a phone
 */
export type ListSize = 'large' | 'large-wide' | 'side' | 'compact';
const VESSEL: Record<ListSize, { cup: number; room: number }> = {
  large: { cup: 36, room: 106 },
  'large-wide': { cup: 44, room: 180 },
  side: { cup: 29, room: 88 },
  compact: { cup: 20, room: 46 },
};

interface Props { recipe: Recipe; scale: number; pulse: number; ticked: string[]; onToggle: (id: string) => void; size: ListSize }

/** A press ticks an ingredient off. A long, double or right press shows what can replace it. */
export function IngredientList({ recipe, scale, pulse, ticked, onToggle, size }: Props) {
  const press = usePress(), unfit = useUnfitName();
  return (
    <div className={`items items-${size}`}>
      {!recipe.parts.some(p => p.ingredients.some(i => unfit(i.name))) && <SubstituteHint />}
      {recipe.parts.map(part => (
        <section key={part.name}>
          <h2 className="rule">{part.name}</h2>
          <div className="items-rows">
            {part.ingredients.map(i => {
              const s = scaleIngredient(i, scale);
              const on = ticked.includes(i.id);
              return (
                <button key={i.id} type="button" className={`item ${unfit(i.name) ? 'item-unfit' : ''}`} aria-pressed={on} {...press(() => onToggle(i.id), () => openSubstitutes({ recipe, ingredient: i, scale }))}>
                  <Tick on={on} />
                  <span className="item-amount"><Flash pulse={pulse}><bdi dir="ltr">{s.amount}</bdi>{s.unit && ` ${s.unit}`}</Flash></span>
                  <span className="item-name">{unfit(i.name) && <SmallX />}{s.name}</span>
                  {(s.metric || s.roundedFrom) && <span className="item-metric">{s.roundedFrom ? isolate(`עיגלנו מ-${s.roundedFrom}`) : s.metric}</span>}
                  <Vessels ingredient={i} scaled={s} empty={on} {...VESSEL[size]} />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
