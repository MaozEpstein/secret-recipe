import type { ReactNode } from 'react';
import type { Segment } from '../domain/stepText';

/** Text that flashes briefly each time `pulse` grows, to show that the amount has changed. */
export function Flash({ pulse, className = '', children }: { pulse: number; className?: string; children: ReactNode }) {
  return <span key={pulse} className={`${className} ${pulse ? 'flash' : ''}`}>{children}</span>;
}

export function StepText({ segments, pulse }: { segments: Segment[]; pulse: number }) {
  return segments.map((s, i) => (s.live ? <Flash key={`${i}-${pulse}`} pulse={pulse} className="live">{s.text}</Flash> : <span key={i}>{s.text}</span>));
}
