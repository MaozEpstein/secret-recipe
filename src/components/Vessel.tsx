import type { CSSProperties } from 'react';
import type { ScaledAmount } from '../domain/amounts';
import type { Ingredient, VesselKind } from '../domain/recipe';

interface Shape {
  w: number;
  h: number;
  /** Top of the inside, where a full level stands. */
  top: number;
  /** Width relative to a cup. */
  size: number;
  body: string;
  /** Drawn behind the body: handles and stems. */
  behind?: string;
  behindWidth?: number;
  /** Drawn over the filled body. */
  detail?: string;
}

const SPOON: Shape = { w: 30, h: 46, top: 16, size: 0.68, body: 'M15 16.5a12.5 13.5 0 1 0 0 27a12.5 13.5 0 1 0 0-27Z', behind: 'M15 3.5V16', behindWidth: 5 };

const SHAPES: Record<VesselKind, Shape> = {
  cup: { w: 42, h: 46, top: 4, size: 1, body: 'M40 4H10V34a9 9 0 0 0 9 9H31a9 9 0 0 0 9-9Z', behind: 'M10 13H7.5a5 5 0 0 0-5 5V25a5 5 0 0 0 5 5H10' },
  tbsp: SPOON,
  tsp: { ...SPOON, size: 0.54 },
  egg: { w: 30, h: 40, top: 2, size: 0.7, body: 'M15 2C23 2 28 15 28 25a13 13 0 0 1-26 0C2 15 7 2 15 2Z' },
  lemon: { w: 32, h: 44, top: 2, size: 0.68, body: 'M16 2C15 6 13 7 10 9C2 14 2 30 10 35C13 37 15 38 16 42C17 38 19 37 22 35C30 30 30 14 22 9C19 7 17 6 16 2Z' },
  onion: { w: 38, h: 44, top: 3, size: 0.86, body: 'M19 3C20 9 23 11 28 14C37 19 37 34 28 39C24 41 14 41 10 39C1 34 1 19 10 14C15 11 18 9 19 3Z', detail: 'M19 13C13 21 13 32 17 39M19 13C25 21 25 32 21 39' },
  clove: { w: 24, h: 36, top: 2, size: 0.52, body: 'M12 2C13 9 22 14 22 24C22 31 18 34 12 34C6 34 2 31 2 24C2 14 11 9 12 2Z' },
  pack: { w: 50, h: 40, top: 4, size: 1.2, body: 'M8 4H42a6 6 0 0 1 6 6V30a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z', detail: 'M11 15q4-4 8 0t8 0t8 0M15 25q4-4 8 0t8 0t8 0' },
};

/** The clip shapes shared by every vessel on the screen. Render once. */
export function VesselDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="defs">
      <defs>{Object.entries(SHAPES).map(([kind, s]) => <clipPath key={kind} id={`vessel-${kind}`}><path d={s.body} /></clipPath>)}</defs>
    </svg>
  );
}

interface Props {
  ingredient: Ingredient;
  scaled: ScaledAmount;
  /** Emptied once the ingredient is ticked off. */
  empty: boolean;
  /** Width of a cup in px; the other vessels follow. */
  cup: number;
  /** Room for the whole group in px. Vessels that do not fit are nested. */
  room: number;
}

/** The amount as filled vessels: 2½ cups are two full cups and a half-full one. Decorative; the number is always written too. */
export function Vessels({ ingredient, scaled, empty, cup, room }: Props) {
  const shape = SHAPES[ingredient.vessel];
  const holds = ingredient.vesselHolds ?? 1;
  const amount = scaled.value / holds;
  const count = Math.max(1, Math.ceil(amount - 1e-6));
  const width = cup * shape.size;
  const pitch = count > 1 ? Math.min(width + 3, (room - width) / (count - 1)) : 0;
  // Nested this tightly they are a smudge, not a drawing; the written amount says it better.
  if (count > 1 && pitch < 4) return null;
  // Slots exist for the largest scale, so that vessels grow and shrink in place instead of popping.
  const slots = Math.max(count, Math.ceil((ingredient.amount / holds) * 4));
  const depth = shape.h - 3 - shape.top;
  const stroke = (cup > 40 ? 2.4 : 1.8) * (shape.w / width);

  return (
    <span aria-hidden="true" className="vessels">
      {Array.from({ length: slots }, (_, k) => {
        const shown = k < count;
        const level = empty || !shown ? 0 : Math.min(1, Math.max(0, amount - k));
        const slot: CSSProperties = { width: shown ? width : 0, marginInlineStart: shown && k ? pitch - width : 0, opacity: shown ? 1 : 0 };
        return (
          <span key={k} className="slot" style={slot}>
            <svg viewBox={`0 0 ${shape.w} ${shape.h}`} style={{ width, height: (width * shape.h) / shape.w }}>
              {shape.behind && <path d={shape.behind} fill="none" stroke="var(--deep)" strokeWidth={shape.behindWidth ?? stroke} strokeLinecap="round" strokeLinejoin="round" />}
              <path d={shape.body} fill="#fff" />
              <g clipPath={`url(#vessel-${ingredient.vessel})`}>
                <g className="level" style={{ transform: `translateY(${(1 - level) * depth}px)`, opacity: level ? 1 : 0 }}>
                  <rect y={shape.top} width={shape.w} height={shape.h} fill={ingredient.color} />
                  <rect y={shape.top} width={shape.w} height="1.6" fill="var(--deep)" opacity=".45" />
                </g>
              </g>
              {shape.detail && <path d={shape.detail} fill="none" stroke="var(--deep)" strokeWidth={stroke * 0.7} strokeLinecap="round" opacity=".45" />}
              <path d={shape.body} fill="none" stroke="var(--deep)" strokeWidth={stroke} strokeLinejoin="round" />
            </svg>
          </span>
        );
      })}
    </span>
  );
}
