import { useEffect, useRef } from 'react';
import { chosenCount, type Filter, type QuickFilter } from '../domain/search';
import { homeMemory } from '../screens/homeMemory';
import { Clear, Heart, Magnifier, Sliders } from './icons';

interface Props { filter: Filter; quick: QuickFilter[]; onFilter: (f: Filter) => void; onMore: () => void; /** Only when something does not suit the settings. */ fit?: { isOn: boolean; toggle: () => void }; /** Only when something has a heart. */ hearts?: boolean }

export function SearchBar({ filter, quick, onFilter, onMore, fit, hearts }: Props) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!homeMemory.focusSearch) return;
    homeMemory.focusSearch = false;
    input.current?.focus();
  }, []);
  const chosen = chosenCount(filter);
  return (
    <search className="search">
      <div className="search-field">
        <Magnifier />
        <input
          ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
          aria-label="חיפוש מתכון" placeholder="עוף בלי ביצים עד 40 דק׳" value={filter.text}
          onChange={e => onFilter({ ...filter, text: e.target.value })}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') onFilter({ ...filter, text: '' }); }}
        />
        {filter.text && <button type="button" aria-label="לנקות את החיפוש" onClick={() => { onFilter({ ...filter, text: '' }); input.current?.focus(); }}><Clear /></button>}
      </div>
      <div className="chips" role="group" aria-label="סינון מהיר">
        <button type="button" className="chip-more" aria-haspopup="dialog" onClick={onMore}><Sliders />סינון{chosen > 0 && <b>{chosen}</b>}</button>
        {hearts && <button type="button" className="chip-loved" aria-pressed={Boolean(filter.loved)} onClick={() => onFilter({ ...filter, loved: filter.loved ? undefined : true })}><Heart on />מועדפים</button>}
        {fit && <button type="button" aria-pressed={fit.isOn} onClick={fit.toggle}>רק מה שמתאים</button>}
        {quick.map(q => <button key={q.label} type="button" aria-pressed={q.isOn(filter)} onClick={() => onFilter(q.toggle(filter))}>{q.label}</button>)}
      </div>
    </search>
  );
}
