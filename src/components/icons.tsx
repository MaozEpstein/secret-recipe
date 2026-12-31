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
export const Share = () => <svg {...stroke} width="22" height="22" viewBox="0 0 24 24" strokeWidth="2.600"><path d="M12 15V3M7.500 7.500L12 3l4.500 4.500M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>;
export const Paper = () => <svg {...stroke} width="28" height="28" viewBox="0 0 24 24" strokeWidth="2"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8ZM14 3v5h5M9 13h6M9 17h6" /></svg>;
export const Photo = () => <svg {...stroke} width="28" height="28" viewBox="0 0 24 24" strokeWidth="2"><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3.500 17l5-5 4 4 3-3 5 4.500" /><circle cx="15.500" cy="8.700" r="1.400" /></svg>;
export const Copy = () => <svg {...stroke} width="19" height="19" viewBox="0 0 24 24" strokeWidth="2.300"><path d="M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1ZM16 5V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1" /></svg>;
export const WhatsApp = () => <svg {...stroke} width="28" height="28" viewBox="0 0 24 24" strokeWidth="2"><path d="M3.500 20.500l1.300-4.600A8.700 8.700 0 1 1 8.100 19.200Z" /><path d="M9 8.200c-1.200 1.200-.3 3.600 1.500 5.300s4.100 2.500 5.300 1.300l-1.900-1.700-1.300.8c-1-.5-1.900-1.400-2.400-2.400l.7-1.300Z" fill="currentColor" strokeWidth="1" /></svg>;
export const Gear = () => <svg {...stroke} width="26" height="26" viewBox="0 0 24 24" strokeWidth="2"><path d="M10.35 5.10L10.37 2.23L13.63 2.23L13.65 5.10A7.1 7.1 0 0 1 15.71 5.95L15.71 5.95L17.76 3.94L20.06 6.24L18.05 8.29A7.1 7.1 0 0 1 18.90 10.35L18.90 10.35L21.77 10.37L21.77 13.63L18.90 13.65A7.1 7.1 0 0 1 18.05 15.71L18.05 15.71L20.06 17.76L17.76 20.06L15.71 18.05A7.1 7.1 0 0 1 13.65 18.90L13.65 18.90L13.63 21.77L10.37 21.77L10.35 18.90A7.1 7.1 0 0 1 8.29 18.05L8.29 18.05L6.24 20.06L3.94 17.76L5.95 15.71A7.1 7.1 0 0 1 5.10 13.65L5.10 13.65L2.23 13.63L2.23 10.37L5.10 10.35A7.1 7.1 0 0 1 5.95 8.29L5.95 8.29L3.94 6.24L6.24 3.94L8.29 5.95Z" /><circle cx="12" cy="12" r="3" /></svg>;
/** A clock with an arrow going back. The same size and weight as the gear beside it. */
export const History = () => <svg {...stroke} width="26" height="26" viewBox="0 0 24 24" strokeWidth="2"><path d="M3.6 9.200A9 9 0 1 1 3 12.800" /><path d="M3 4.200v5.200h5.200" /><path d="M12 7.200v5.200l3.500 2.200" /></svg>;
export const Cart = () => <svg {...stroke} width="26" height="26" viewBox="0 0 24 24" strokeWidth="2.1"><path d="M21.500 4h-2.600L16.600 15.500H6.300L4.200 7.500h14" /><circle cx="8" cy="19.600" r="1.500" fill="currentColor" /><circle cx="15" cy="19.600" r="1.500" fill="currentColor" /></svg>;
export const Heart = ({ on }: { on: boolean }) => <svg {...stroke} className="heart" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2.4" style={on ? { fill: 'currentColor' } : undefined}><path d="M12 20.200C6.500 16 3 12.700 3 8.900A4.700 4.700 0 0 1 12 6.900 4.700 4.700 0 0 1 21 8.900C21 12.700 17.500 16 12 20.200Z" /></svg>;
/** Beside the name of a dish. */
export const Loved = () => <svg className="loved" viewBox="0 0 24 24" role="img" aria-label="במועדפים"><path d="M12 20.600C6 16 2.500 12.700 2.500 8.500A5 5 0 0 1 12 6.100 5 5 0 0 1 21.500 8.500C21.500 12.700 18 16 12 20.600Z" /></svg>;
export const Clear = () => <svg {...stroke} width="20" height="20" viewBox="0 0 24 24" strokeWidth="3"><path d="M5 5l14 14M19 5L5 19" /></svg>;
