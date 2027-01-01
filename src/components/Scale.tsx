import { useEffect, useRef, useState } from 'react';
import { isolate, toFraction } from '../domain/amounts';
import { MAX_SCALE, MIN_SCALE, SCALE_MARKS, markPosition, nudge, parseScale } from '../domain/scaling';
import { Minus, Plus } from './icons';

interface Props { scale: number; onScale: (scale: number) => void }

const JUGS = {
  phone: {
    w: 160, h: 296, pitch: 44, first: 266, ball: 50,
    glass: 'M26 12H156C150 20 144 28 144 42V272a24 24 0 0 1-24 24H50a24 24 0 0 1-24-24Z',
    handle: 'M26 78C-36 70-36 226 26 218', rim: 'M26 12H156',
    marksLeft: 26, marksWidth: 118, tick: 144,
  },
  large: {
    w: 184, h: 394, pitch: 58, first: 349, ball: 58,
    glass: 'M36 12H180C168 20 162 28 162 42V370a24 24 0 0 1-24 24H60a24 24 0 0 1-24-24Z',
    handle: 'M36 92H26a16 16 0 0 0-16 16V270a16 16 0 0 0 16 16H36', rim: 'M36 12H180',
    marksLeft: 36, marksWidth: 126, tick: 162,
  },
} as const;

/** The scale as a measuring jug: every mark is a button, and the level shows what is chosen. */
export function ScaleJug({ scale, onScale, size }: Props & { size: keyof typeof JUGS }) {
  const j = JUGS[size];
  const level = j.first - j.pitch * markPosition(scale);
  const y = (k: number) => j.first - j.pitch * k;
  const ticks = SCALE_MARKS.map((_, k) => `M${j.tick - 20} ${y(k)}H${j.tick}${k ? `M${j.tick - 10} ${y(k - 0.5)}H${j.tick}` : ''}`).join('');
  return (
    <div role="group" aria-label="כמה להכין" className={`jug jug-${size}`} style={{ width: j.w, height: j.h }}>
      <svg viewBox={`0 0 ${j.w} ${j.h}`} width={j.w} height={j.h} aria-hidden="true">
        <defs><clipPath id="jug-glass"><path d={j.glass} /></clipPath></defs>
        <path d={j.handle} fill="none" stroke="var(--deep)" strokeWidth="15" strokeLinecap="round" />
        <path d={j.glass} fill="var(--hero-soft)" />
        <g clipPath="url(#jug-glass)">
          <g className="jug-level" style={{ transform: `translateY(${level}px)` }}>
            <rect width={j.w} height={j.h + 60} fill="var(--pop)" />
            <rect width={j.w} height="2.5" fill="var(--deep)" opacity=".5" />
          </g>
        </g>
        <path d={ticks} stroke="var(--deep)" strokeWidth="3" strokeLinecap="round" />
        <path d={j.rim} stroke="var(--deep)" strokeWidth="8" strokeLinecap="round" />
      </svg>
      <div className="jug-marks" style={{ left: j.marksLeft, width: j.marksWidth, top: y(5) - j.pitch / 2 }}>
        {[...SCALE_MARKS].reverse().map(m => (
          <button key={m} type="button" aria-pressed={m === scale} aria-label={`פי ${toFraction(m)}`} style={{ height: j.pitch }} onClick={() => onScale(m)}>
            <bdi dir="ltr">{toFraction(m)}</bdi>
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="jug-ball" style={{ width: j.ball, height: j.ball, left: j.marksLeft + 6, top: -j.ball / 2, transform: `translateY(${level}px)` }}>
        <small>פי</small><bdi dir="ltr">{toFraction(scale)}</bdi>
      </div>
    </div>
  );
}

/** The same scale lying down, for screens too short for the jug. */
export function ScaleBar({ scale, onScale }: Props) {
  const at = `${Math.min(97, ((markPosition(scale) + 0.5) / SCALE_MARKS.length) * 100)}%`;
  return (
    <div role="group" aria-label="כמה להכין" className="bar">
      <div className="bar-tube"><div className="bar-level" style={{ width: at }} /></div>
      <div className="bar-marks">
        {SCALE_MARKS.map(m => (
          <button key={m} type="button" aria-pressed={m === scale} aria-label={`פי ${toFraction(m)}`} onClick={() => onScale(m)}><bdi dir="ltr">{toFraction(m)}</bdi></button>
        ))}
      </div>
      <div aria-hidden="true" className="bar-ball" style={{ insetInlineStart: at }}><bdi dir="ltr">{toFraction(scale)}</bdi></div>
    </div>
  );
}

/** Quarter steps, and a number that can be typed over. */
export function Stepper({ scale, onScale }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false), value = useRef<HTMLButtonElement>(null), byKey = useRef(false);
  useEffect(() => { if (draft === null && byKey.current) { byKey.current = false; value.current?.focus({ preventScroll: true }); } }, [draft]);
  const finish = () => {
    const typed = draft === null || cancelled.current ? null : parseScale(draft);
    cancelled.current = false;
    setDraft(null);
    if (typed !== null) onScale(typed);
  };
  return (
    <div role="group" aria-label="שינוי הכמות" className="stepper">
      <button type="button" className="step-btn" aria-label="פחות, רבע כמות" disabled={scale <= MIN_SCALE} onClick={() => onScale(nudge(scale, -1))}><Minus /></button>
      {draft === null ? (
        <button ref={value} type="button" className="step-value" aria-label={`פי ${toFraction(scale)}. להקלדת כמות אחרת`} onClick={() => setDraft('')}>
          פי <bdi dir="ltr" aria-live="polite">{toFraction(scale)}</bdi>
        </button>
      ) : (
        <input
          className="step-input" dir="ltr" inputMode="decimal" autoFocus aria-label="פי כמה להכין, בין חצי לארבע"
          placeholder={isolate(toFraction(scale))} value={draft}
          onChange={e => setDraft(e.target.value)} onBlur={finish}
          onKeyDown={e => { if (e.key === 'Escape') cancelled.current = true; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); byKey.current = true; e.currentTarget.blur(); } }}
        />
      )}
      <button type="button" className="step-btn" aria-label="יותר, רבע כמות" disabled={scale >= MAX_SCALE} onClick={() => onScale(nudge(scale, 1))}><Plus /></button>
    </div>
  );
}
