import { useEffect, useRef } from 'react';
import type { Filter, QuickFilter } from '../domain/search';
import { homeMemory } from '../screens/homeMemory';
import { Clear, Magnifier } from './icons';

interface Props { filter: Filter; quick: QuickFilter[]; onFilter: (f: Filter) => void }

export function SearchBar({ filter, quick, onFilter }: Props) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!homeMemory.focusSearch) return;
    homeMemory.focusSearch = false;
    input.current?.focus();
  }, []);
  return (
    <search className="search">
      <div className="search-field">
        <Magnifier />
        <input
          ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
          aria-label="חיפוש מתכון" placeholder="שם, מצרך או תגית" value={filter.text}
          onChange={e => onFilter({ ...filter, text: e.target.value })}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') onFilter({ ...filter, text: '' }); }}
        />
        {filter.text && <button type="button" aria-label="לנקות את החיפוש" onClick={() => { onFilter({ ...filter, text: '' }); input.current?.focus(); }}><Clear /></button>}
      </div>
      <div className="chips" role="group" aria-label="סינון מהיר">
        {quick.map(q => <button key={q.label} type="button" aria-pressed={q.isOn(filter)} onClick={() => onFilter(q.toggle(filter))}>{q.label}</button>)}
      </div>
    </search>
  );
}
