import { scaleIngredient } from '../domain/amounts';
import { lookOf } from '../domain/pantry';
import type { Ingredient } from '../domain/recipe';
import { SHELVES, type StockItem } from '../domain/stock';
import { Vessels } from './Vessel';

/** One shape and its colour. Without a colour it is only a line. Everything stands on y=42 of a 44×44 square. */
type Layer = [path: string, fill?: string];

const WHITE = '#fff', GREEN = '#6DBB4A', DARK = '#3F9B3A';
const bottle = (c: string, cap = '#8A5A34'): Layer[] => [['M18 12h8c0 4 7 5 7 12v13a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V24c0-7 7-8 7-12Z', c], ['M17 4h10v8H17Z', cap], ['M11 26h22v9H11Z', WHITE]];
const jar = (c: string, lid = '#D9534A'): Layer[] => [['M10 13h24c2 2 3 4 3 7v17a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V20c0-3 1-5 3-7Z', c], ['M9 6h26v7H9Z', lid], ['M14 23h16v11H14Z', WHITE]];
const spice = (c: string): Layer[] => [['M12 18h20v19a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z', c], ['M14 10h16v8H14Z', '#5B4636'], ['M19 14h.1M25 14h.1']];
const bag = (c: string, label = WHITE): Layer[] => [['M9 12l-2 26a4 4 0 0 0 4 4H33a4 4 0 0 0 4-4L35 12Z', c], ['M9 12l3-8h20l3 8Z', c], ['M22 19a8 8 0 1 0 .1 0Z', label]];
const can = (c: string, lid = '#DCE3EC'): Layer[] => [['M8 10V37c0 7 28 7 28 0V10Z', lid], ['M8 17c0 6 28 6 28 0V31c0 6-28 6-28 0Z', c], ['M22 5c-19 0-19 10 0 10s19-10 0-10Z', lid]];
const tub = (c: string): Layer[] => [['M8 21h28l-3 17a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4Z', WHITE], ['M10 28h24l-1.500 8h-21Z', c], ['M5 14h34v7H5Z', c]];
const carton = (c: string): Layer[] => [['M10 17l5-9h14l5 9v22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3Z', WHITE], ['M10 25h24v10H10Z', c], ['M15 3h14v5H15Z', c], ['M10 17h24']];
const block = (c: string): Layer[] => [['M4 24l8-9h28v18l-8 9H4Z', c], ['M4 24h28v18M32 24l8-9']];
const herb = (c: string): Layer[] => [['M22 42V20M22 38L11 27M22 38L33 27'], ['M22 3c8 4 9 14 0 20c-9-6-8-16 0-20Z', c], ['M5 15c9-1 13 5 11 14C7 30 3 23 5 15Z', c], ['M39 15c-9-1-13 5-11 14c9 1 13-6 11-14Z', c]];
const sprig = (c: string): Layer[] => [['M22 42C21 28 22 16 26 4M22 36L12 29M22 28L12 20M23 20L15 11M22 34L33 27M23 25L34 17'], ['M12 29a3 3 0 1 0 .1 0ZM12 18a3 3 0 1 0 .1 0ZM15 9a3 3 0 1 0 .1 0ZM33 25a3 3 0 1 0 .1 0ZM34 15a3 3 0 1 0 .1 0ZM26 2a3 3 0 1 0 .1 0Z', c]];
const tree = (c: string): Layer[] => [['M16 25h12l-2 13c-1 5-7 5-8 0Z', '#CDE59A'], ['M10 30a8 8 0 0 1-3-15a8 8 0 0 1 10-8a9 9 0 0 1 14 2a8 8 0 0 1 6 7a8 8 0 0 1-3 14c-4 2-6-1-7-1c-3 3-7 3-10 0c-2 1-4 2-7 1Z', c], ['M15 16c1-3 4-3 6-1M25 21c1-3 4-3 6-1']];
const ball = (c: string, more: Layer[]): Layer[] => [['M22 7a17.500 17.500 0 1 0 .1 0Z', c], ...more];
const tray = (c: string, inside: string): Layer[] => [['M3 24h38l-4 16a3 3 0 0 1-3 2H10a3 3 0 0 1-3-2Z', '#DCE3EC'], [inside, c]];
const heap = (c: string, dots: string): Layer[] => [['M4 42C4 30 12 20 22 20S40 30 40 42Z', c], [dots]];

const DRAWN: Record<string, Layer[]> = {
  pepper: [['M22 13C28 8 39 12 37 24C36 35 31 42 27 42C25 42 24 40 22 40S19 42 17 42C13 42 8 35 7 24C5 12 16 8 22 13Z', '#E8442E'], ['M22 13C22 8 23 5 27 3', undefined], ['M16 18C14 23 15 30 17 34M28 18C30 23 29 30 27 34']],
  hotpepper: [['M31 11C40 12 40 22 34 29C27 37 16 42 5 41C14 37 20 31 23 23C24 17 26 11 31 11Z', '#4FA04A'], ['M31 12C31 8 33 5 37 3', undefined], ['M30 18C28 25 24 30 19 34']],
  potato: [['M12 16C20 8 36 10 39 22C42 34 32 42 20 42C8 42 2 34 5 26C6 21 9 19 12 16Z', '#D9B27A'], ['M15 25h.1M25 20h.1M31 30h.1M19 35h.1']],
  sweetpotato: [['M3 36C6 22 18 11 41 12C40 30 28 43 12 42C7 42 3 40 3 36Z', '#E07F3E'], ['M14 31l6-2M25 23l6-2M23 34l5-2']],
  zucchini: [['M7 40C2 34 6 28 12 24L29 9L37 16L22 33C17 39 11 44 7 40Z', '#5FA845'], ['M29 9L35 3L42 9L37 16Z', '#A9CE7A'], ['M14 32L29 17']],
  eggplant: [['M28 12C36 18 38 28 32 36C26 43 13 44 8 38C3 31 8 24 16 21C22 18 23 14 28 12Z', '#6B3FA0'], ['M23 14C26 8 30 7 33 8L38 3M23 14C28 13 32 16 34 20C37 16 36 11 33 8Z', GREEN]],
  pumpkin: [['M22 14C36 9 42 18 41 28C40 38 32 43 22 42C12 43 4 38 3 28C2 18 8 9 22 14Z', '#F2922C'], ['M22 14C15 20 15 36 22 42C29 36 29 20 22 14ZM22 14C22 9 23 6 27 4']],
  cabbage: ball('#B9DD8C', [['M22 42V20M22 34C16 32 12 27 11 20M22 34C28 32 32 27 33 20M22 26L17 16M22 26L27 16']]),
  cauliflower: [...tree('#FBF4E2'), ['M10 30C6 34 11 41 18 41M34 30C38 34 33 41 26 41', undefined]],
  broccoli: tree(DARK),
  mushrooms: [['M16 24h12l2 14c0 5-16 5-16 0Z', '#FBF1E3'], ['M3 25C3 12 12 5 22 5S41 12 41 25C34 29 10 29 3 25Z', '#C99B72'], ['M14 15h.1M24 12h.1M31 19h.1']],
  spinach: [['M22 3C36 10 38 26 22 34C6 26 8 10 22 3Z', DARK], ['M22 12V42M22 22L15 17M22 22L29 17M22 29L16 25M22 29L28 25']],
  lettuce: [['M22 5C28 1 35 6 34 12C41 15 41 24 36 27C36 36 29 42 22 42S8 36 8 27C3 24 3 15 10 12C9 6 16 1 22 5Z', '#8CCB5A'], ['M22 42V14M22 32L13 24M22 32L31 24M22 23L16 16M22 23L28 16']],
  peas: [['M3 20C14 40 34 40 41 14C44 32 34 42 22 42S4 34 3 20Z', GREEN], ['M13 27a4 4 0 1 0 .1 0ZM22 29a4 4 0 1 0 .1 0ZM31 25a4 4 0 1 0 .1 0Z', '#A6DD6D']],
  corn: [['M22 3C30 5 32 18 30 38H14C12 18 14 5 22 3Z', '#FFCF33'], ['M22 4V36M15 14H29M14 22H30M14 30H30'], ['M22 42C12 42 7 34 7 21C14 24 20 31 22 42ZM22 42C32 42 37 34 37 21C30 24 24 31 22 42Z', GREEN]],
  springonion: [['M19 30C19 18 14 12 9 4M22 30V3M25 30C25 18 30 12 35 4', DARK], ['M18 27h8c1 5 4 7 4 10a8 5 0 0 1-16 0c0-3 3-5 4-10Z', '#F7F7EC']],
  ginger: [['M6 34C3 27 9 24 14 26C13 19 14 11 20 11S26 18 25 23C29 17 38 15 40 21S36 30 31 32C32 39 26 42 21 40C15 43 8 41 6 34Z', '#DDB478'], ['M12 32l5 2M20 18l3 1M32 23l3 2']],
  greenbeans: [['M7 12C10 26 20 36 37 38C40 38 41 34 38 33C25 31 16 23 13 10C12 7 6 8 7 12Z', GREEN], ['M21 6C22 18 28 26 39 28C42 28 42 24 40 23C32 21 28 15 27 5C26 2 21 3 21 6Z', '#8ACB5E'], ['M15 23h.1M22 29h.1M29 33h.1M29 17h.1M34 23h.1']],
  leek: [['M17 22C15 14 10 9 5 7L14 5L19 12L22 2L25 12L30 5L39 7C34 9 29 14 27 22Z', DARK], ['M17 21H27L26 39c0 4-8 4-8 0Z', '#F7F7EC'], ['M20 24V34M24 24V34']],
  fennel: [['M17 24L12 4M22 24V3M27 24L32 4M12 9L7 6M32 9L37 6'], ['M16 22h12c7 3 9 9 6 14c-3 7-21 7-24 0c-3-5-1-11 6-14Z', '#E9F2D0'], ['M17 25C14 30 15 35 18 39M27 25C30 30 29 35 26 39M22 24V39']],
  beet: [['M22 16C14 8 8 8 5 3C14 1 20 4 22 14C24 4 30 1 39 3C36 8 30 8 22 16Z', GREEN], ['M22 14C34 14 38 22 35 29C32 36 25 37 22 43C19 37 12 36 9 29C6 22 10 14 22 14Z', '#A3204A'], ['M15 22C14 26 16 30 19 32']],
  bread: [['M9 20C3 18 4 8 13 8H31C40 8 41 18 35 20V39a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z', '#E8B573'], ['M14 20C11 18 11 13 15 13H29C33 13 33 18 30 20V37H14Z', '#FBE8C8']],
  leftrice: [['M4 24H40C40 34 33 42 22 42S4 34 4 24Z', '#5AA9E6'], ['M7 24C8 15 14 11 22 11S36 15 37 24Z', '#FBF6EA'], ['M15 19h.1M21 16h.1M27 19h.1M31 21h.1M21 21h.1']],
  leftchicken: [['M4 26H40C40 35 33 42 22 42S4 35 4 26Z', '#F2922C'], ['M7 26C5 18 13 15 16 19C17 11 26 11 26 18C31 13 39 19 36 26Z', '#E9B98A'], ['M14 22l4-1M23 20l4 2']],
  leftpotato: [['M4 26H40C40 35 33 42 22 42S4 35 4 26Z', '#6DBB4A'], ['M7 26C5 18 13 14 18 18C22 12 33 13 36 20C37 22 37 24 36 26Z', '#F0D489'], ['M14 21h.1M22 19h.1M30 21h.1']],
  leftpasta: [['M4 26H40C40 35 33 42 22 42S4 35 4 26Z', '#D9534A'], ['M7 26C6 16 14 12 22 12S38 16 37 26Z', '#FFD873'], ['M12 25C13 18 20 17 22 21S29 25 32 19M17 25C19 20 25 19 27 25']],
  parsley: herb(GREEN), coriander: herb('#58A83C'), mint: herb('#5CC08A'), basil: herb(DARK), dill: sprig('#7DB950'), thyme: sprig('#8FA868'), rosemary: sprig('#5F8F6B'), oregano: sprig('#7F9E3F'),
  apple: [['M22 15C30 9 41 14 39 26C38 36 31 42 27 42C24 42 24 41 22 41S20 42 17 42C13 42 6 36 5 26C3 14 14 9 22 15Z', '#E5483B'], ['M22 15C21 10 22 6 24 3'], ['M24 8c3-5 8-5 11-4c-2 5-6 7-11 4Z', GREEN]],
  banana: [['M8 6C8 24 18 36 38 34C41 34 42 37 39 39C24 47 3 36 3 8C3 5 8 3 8 6Z', '#FFD84A'], ['M7 14C10 27 20 37 34 37']],
  orange: ball('#FF9B2B', [['M22 7c2-5 7-5 10-4c-2 5-6 6-10 4Z', GREEN], ['M15 25h.1M25 21h.1M28 32h.1M19 34h.1']]),
  berries: [['M13 22a9.500 9.500 0 1 0 .1 0Z', '#5A5FC4'], ['M31 22a9.500 9.500 0 1 0 .1 0Z', '#D93A5B'], ['M22 8a9.500 9.500 0 1 0 .1 0Z', '#8A4FB8'], ['M20 15l2 2l2-2M11 29l2 2l2-2M29 29l2 2l2-2']],
  chickenbreast: [['M8 40C1 34 4 22 13 14C22 6 36 6 39 15C42 25 34 29 30 34C25 42 15 46 8 40Z', '#F7C3AE'], ['M13 33C14 25 21 18 30 15M20 35C22 30 26 27 31 24']],
  ground: tray('#D9645A', 'M7 24C3 17 10 13 14 15C15 8 24 8 26 13C32 9 40 14 37 24Z'),
  beef: [['M8 38C0 31 4 13 18 9C32 5 43 14 40 25C38 34 30 32 25 37C20 43 13 43 8 38Z', '#C9433F'], ['M14 20a4 4 0 1 0 .1 0Z', WHITE], ['M22 30C26 27 32 27 35 22']],
  salmon: [['M4 34C6 18 18 9 40 10C41 26 32 40 12 41C7 41 4 39 4 34Z', '#FF8F6B'], ['M12 35C14 26 22 19 34 16M20 36C23 30 28 26 36 23']],
  tuna: can('#5AA9E6'), tofu: block('#F7F1DF'),
  milk: carton('#8EC5F5'), cream: carton('#F9C7D4'), coconutmilk: can('#F3E7CF'),
  butter: block('#FFE07A'), feta: block('#FBFBF7'), whitecheese: tub('#A9D3F7'), cottage: tub('#8FD19E'), ricotta: tub('#F5C6A5'), yogurt: tub('#F7A8C0'), sourcream: tub('#9BB6EE'),
  yellowcheese: [['M3 26L28 10C36 11 41 18 41 26V42H3Z', '#FFCB3D'], ['M3 26H41'], ['M12 31a3 3 0 1 0 .1 0ZM25 32a3.500 3.500 0 1 0 .1 0ZM34 30a2 2 0 1 0 .1 0Z', WHITE]],
  parmesan: [['M4 30L32 8L40 26V42H4Z', '#F0D489'], ['M4 30L40 26'], ['M13 36h.1M22 33h.1M30 37h.1']],
  mozzarella: [['M13 20a11 11 0 1 0 .1 0Z', '#FFFDF6'], ['M30 14a14 14 0 1 0 .1 0Z', '#FFFDF6'], ['M23 24C24 20 27 18 30 18']],
  rice: bag('#F4EFE2', '#5AA9E6'), pasta: bag('#FFD873', '#D9534A'), couscous: bag('#EFC777'), bulgur: bag('#C99A5B'), ptitim: bag('#F6E3A8', '#6DBB4A'), quinoa: bag('#EADFC2', '#D9534A'), redlentils: bag('#F28A4B'), lentils: bag('#8E8A4C'), oats: bag('#E6CFA2', '#8A5A34'), breadcrumbs: bag('#D9A35B'), matzomeal: bag('#EBCB90', '#5AA9E6'), cornflakes: bag('#F2A93B', '#D9534A'),
  lasagna: [['M4 32l22-6l14 8l-22 8Z', '#FFD873'], ['M4 23l22-6l14 8l-22 8Z', '#FFE39A'], ['M4 14l22-6l14 8l-22 8Z', '#FFD873']],
  chickpeas: can('#E9C46A'), beans: can('#B5533C'), crushedtomatoes: can('#E8442E'), tomatopaste: [['M14 20V38c0 5 16 5 16 0V20Z', '#DCE3EC'], ['M14 24c0 4 16 4 16 0V34c0 4-16 4-16 0Z', '#C7321F'], ['M22 16c-11 0-11 7 0 7s11-7 0-7Z', '#DCE3EC']],
  nuts: heap('#C68B52', 'M14 36C17 32 20 36 17 39M26 38C25 33 30 32 31 37M20 28C23 25 26 28 23 31'), almonds: heap('#D9A066', 'M12 37l5-4M22 38l5-4M20 29l5-4M31 36l4-4'), seeds: heap('#A9B36B', 'M13 36l3-3M22 37l3-3M20 29l3-3M31 37l3-3M28 30l3-3'), sesame: heap('#F0DDB0', 'M13 37h.1M20 33h.1M27 37h.1M24 27h.1M33 35h.1M17 29h.1'), raisins: heap('#7A4A6B', 'M12 37h3M21 36h3M20 28h3M30 37h3M28 30h3'), coconut: heap('#FFFDF6', 'M13 38l4-3M22 37l5 1M20 29l4-2M31 36l3 2'),
  flour: bag('#FBF3E0', '#E9B44C'), groundalmonds: bag('#E9D2A8', '#B9824A'), sugar: bag('#F2F6FC', '#F58FB0'), brownsugar: bag('#C98B4A'), icingsugar: bag('#EAD7F0'), cornflour: bag('#FFF6D6', '#6DBB4A'),
  bakingpowder: can('#F58FB0'), bakingsoda: can('#8EC5F5'), cocoa: can('#7A4A2E'), yeast: [['M9 12H35V42H9Z', '#E9B44C'], ['M9 6H35V12H9Z', '#C98B2E'], ['M15 21H29V33H15Z', WHITE]],
  chocolate: [['M8 4H36V26H8Z', '#6B3E26'], ['M8 15H36M22 4V26'], ['M6 22H38V42H6Z', '#D9534A']],
  vanilla: bottle('#6B4226', '#3A2A20'),
  salt: spice('#F4F6FA'), blackpepper: spice('#5A5048'), paprika: spice('#D4552A'), chiliflakes: spice('#C8321E'), cumin: spice('#B98A4B'), turmeric: spice('#F2B01E'), curry: spice('#E0A21B'), cinnamon: spice('#A5653A'),
  oil: bottle('#FFD84A', '#F2922C'), oliveoil: bottle('#A9B83A', '#4F5B1E'), soy: bottle('#4A2A1C', '#D9534A'), vinegar: bottle('#F3E9CF', '#7A4A6B'), silan: bottle('#7A3B1E', '#E9B44C'), chilisauce: bottle('#E8442E', DARK),
  honey: jar('#F5A623', '#FFD84A'), tahini: jar('#E3C79A', '#8A5A34'), mustard: jar('#F2C12E', '#8A5A34'), mayo: jar('#FFF8E3', '#5AA9E6'), olives: jar('#7E9440', '#4F5B1E'),
};

const shelfOf = new Map(SHELVES.flatMap(s => s.items.map(i => [i.id, s.id] as const)));
const vessels = new Map<string, Ingredient>();

/** What the recipes already draw, such as an onion or an egg, looks the same here. */
function vesselOf(item: StockItem): Ingredient {
  let i = vessels.get(item.id);
  if (!i) {
    const unit = lookOf(item.name, 'piece', 1).vessel !== 'pack' || shelfOf.get(item.id) === 'protein' ? 'piece' : 'cup';
    i = { id: 'x', name: item.name, amount: 1, unit, ...lookOf(item.name, unit, 1), vesselHolds: 1 };
    vessels.set(item.id, i);
  }
  return i;
}

/** An item as it stands in the kitchen: a bottle of oil, a bag of flour, an onion. */
export function Pic({ item, size }: { item: StockItem; size: number }) {
  const layers = DRAWN[item.id];
  if (!layers) {
    const i = vesselOf(item);
    return <Vessels ingredient={{ ...i, amount: 0.25 }} scaled={{ ...scaleIngredient(i, 1), value: 1 }} empty={false} cup={size * 0.92} room={size * 1.2} />;
  }
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden="true" className="pic" fill="none" stroke="var(--deep)" strokeWidth={size > 34 ? 2 : 2.4} strokeLinecap="round" strokeLinejoin="round">
      {layers.map(([d, fill], n) => <path key={n} d={d} fill={fill ?? 'none'} />)}
    </svg>
  );
}

/** For the tests: every item has a drawing of its own, or a vessel that is not just a cup. */
export const hasOwnPic = (item: StockItem) => Boolean(DRAWN[item.id]) || !['cup', 'pack'].includes(vesselOf(item).vessel);
