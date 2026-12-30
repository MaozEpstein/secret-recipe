import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

/** The parts of the wide screens whose width can be changed, each kept on this device. */
const PARTS = { panel: 'החלק עם שם המתכון', items: 'המצרכים', home: 'הכרטיסיות', pantry: 'המדפים' } as const;
type Part = keyof typeof PARTS;

const KEY = 'secret-recipe:widths';
let widths: Partial<Record<Part, number>> = {};
try { widths = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as typeof widths | null) ?? {}; } catch { /* the usual widths */ }

/** The width is a variable of the page, and the styles keep it between the least and the most that each screen can take. */
function apply(part: Part) {
  const px = widths[part], root = document.documentElement.style;
  if (typeof px === 'number' && px > 0) root.setProperty(`--w-${part}`, `${Math.round(px)}px`); else root.removeProperty(`--w-${part}`);
}
(Object.keys(PARTS) as Part[]).forEach(apply);

function set(part: Part, px: number | null) {
  // Dragged past the edge it is the least there is, and not the usual width.
  if (px === null) delete widths[part]; else widths[part] = Math.max(1, px);
  apply(part);
  try { localStorage.setItem(KEY, JSON.stringify(widths)); } catch { /* private mode: it lasts until the page is closed */ }
}

const STEP = 32;

/** The line between two parts. It is dragged, or moved with the arrows; a double click puts it back. The part before it is on its right. */
export function Divider({ part }: { part: Part }) {
  const from = useRef<{ x: number; width: number } | null>(null);
  const line = useRef<HTMLDivElement>(null);
  const before = () => line.current!.previousElementSibling!.getBoundingClientRect().width;
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { x: e.clientX, width: before() };
  };
  const move = (e: PointerEvent) => { if (from.current) set(part, from.current.width + from.current.x - e.clientX); };
  const up = () => {
    if (!from.current) return;
    // What the styles did not allow is not kept, so that the next drag starts where the line is seen.
    if (widths[part] !== undefined) set(part, before());
    from.current = null;
  };
  useEffect(() => { line.current!.setAttribute('aria-valuenow', String(Math.round(before()))); });
  const key = (e: KeyboardEvent) => {
    const by = { ArrowLeft: STEP, ArrowRight: -STEP }[e.key];
    if (by) set(part, before() + by); else if (e.key === 'Home') set(part, null); else return;
    e.preventDefault();
    set(part, e.key === 'Home' ? null : before());
  };
  return (
    <div
      ref={line} className="divider" role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={`שינוי הרוחב של ${PARTS[part]}`} title="גוררים כדי להגדיל או להקטין. לחיצה כפולה מחזירה לגודל הרגיל."
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} onDoubleClick={() => set(part, null)}
    />
  );
}
