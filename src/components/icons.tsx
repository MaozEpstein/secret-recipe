const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const Back = () => <svg {...stroke} width="25" height="25" viewBox="0 0 24 24" strokeWidth="2.6"><path d="M9 5l7 7-7 7" /></svg>;
export const Minus = () => <svg {...stroke} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2.8"><path d="M5 12h14" /></svg>;
export const Plus = () => <svg {...stroke} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2.8"><path d="M5 12h14M12 5v14" /></svg>;
export const Chevron = ({ up }: { up: boolean }) => (
  <svg {...stroke} className="chevron" width="20" height="24" viewBox="0 0 20 24" strokeWidth="2.4" style={{ transform: up ? 'rotate(180deg)' : undefined }}><path d="M5 10l5 5 5-5" /></svg>
);
export const Tick = ({ on }: { on: boolean }) => (
  <svg className="tick" viewBox="0 0 26 26" fill="none" aria-hidden="true">
    {on ? (
      <><circle cx="13" cy="13" r="12.6" fill="var(--deep)" /><path d="M7.5 13.5l4 4 7.5-8.5" stroke="var(--pop)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></>
    ) : <circle cx="13" cy="13" r="11.6" stroke="var(--line)" strokeWidth="2" />}
  </svg>
);
export const Magnifier = () => <svg {...stroke} width="25" height="25" viewBox="0 0 24 24" strokeWidth="2.7"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5l5 5" /></svg>;
export const Pencil = () => <svg {...stroke} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2.4"><path d="M4 20l1-4.500L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19z" /><path d="M14.500 6.500l3 3" /></svg>;
export const Bin = () => <svg {...stroke} width="22" height="22" viewBox="0 0 24 24" strokeWidth="2.200"><path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5" /></svg>;
export const Clock = () => <svg {...stroke} width="16" height="16" viewBox="0 0 24 24" strokeWidth="2.8"><circle cx="12" cy="13.500" r="8" /><path d="M12 9v4.500l2.800 2M9.500 2.500h5" /></svg>;
export const Sliders = () => <svg {...stroke} width="20" height="20" viewBox="0 0 24 24" strokeWidth="2.600"><path d="M3 7h8M17 7h4M3 17h4M13 17h8" /><circle cx="14" cy="7" r="2.800" /><circle cx="10" cy="17" r="2.800" /></svg>;
export const Dice = () => <svg {...stroke} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2.300"><rect x="4" y="4" width="16" height="16" rx="4.500" /><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01" strokeWidth="3" /></svg>;
export const Clear = () => <svg {...stroke} width="20" height="20" viewBox="0 0 24 24" strokeWidth="3"><path d="M5 5l14 14M19 5L5 19" /></svg>;
