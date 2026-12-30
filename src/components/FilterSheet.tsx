import { useMemo } from 'react';
import type { Recipe } from '../domain/recipe';
import { chosenCount, choicesFor, countOf, NO_FILTER, type Filter } from '../domain/search';
import { themeStyle } from '../theme/themeStyle';
import { recipeCount } from './Dishes';
import { useSheet } from './useSheet';

interface Props { recipes: Recipe[]; filter: Filter; onFilter: (f: Filter) => void; onClose: () => void }

/** Every way to narrow the recipes down. Beside each choice is how many it would leave, so that none leads nowhere. */
export function FilterSheet({ recipes, filter, onFilter, onClose }: Props) {
  const groups = useMemo(() => choicesFor(recipes, filter), [recipes, filter]);
  const count = useMemo(() => countOf(recipes, filter), [recipes, filter]);
  return (
    <dialog className="sheet filter-sheet" aria-labelledby="filter-title" {...useSheet(onClose)}>
      <div>
        <h2 id="filter-title">מה מחפשים?</h2>
        {groups.map(g => (
          <section key={g.title} aria-label={g.title}>
            <h3>{g.title}</h3>
            <div className="filter-row">
              {g.choices.map(c => (
                <button key={c.label} type="button" className={c.category ? 'filter-category' : ''} style={c.category && themeStyle(c.category)} aria-pressed={c.isOn} disabled={!c.isOn && !c.count} onClick={() => onFilter(c.next)}>
                  {c.label}{!c.isOn && <small>{c.count}</small>}
                </button>
              ))}
            </div>
            {g.note && <p className="filter-note">{g.note}</p>}
          </section>
        ))}
      </div>
      <footer className="filter-foot">
        <button type="button" className="main-btn" onClick={onClose}>{count ? `להציג ${recipeCount(count)}` : 'אין מתכון כזה'}</button>
        <button type="button" className="filter-clear" disabled={!chosenCount(filter)} onClick={() => onFilter({ ...NO_FILTER, text: filter.text })}>לנקות</button>
      </footer>
    </dialog>
  );
}
