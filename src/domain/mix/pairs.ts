import type { Picks, Template } from './kit';

/**
 * What goes well together, from dishes that many home cooks know. General knowledge: nobody tasted these for the app.
 * Everything that is not written here is neutral, and neutral is fine. "a: b c" says a with b, and a with c.
 * An id that two slots of the template share is written with its slot: "veg.tomato".
 */
interface Pairs { good: string; odd?: string; /** The dish itself fails, whatever one likes. */ wrong?: Array<[a: string, b: string, why: string]> }

export const PAIRS: Record<string, Pairs> = {
  // Chow mein, fried rice, chicken with broccoli, sweet and sour, coconut curry.
  stirfry: {
    good: `carrot: cabbage pepper onion peas; mushrooms: cabbage broccoli onion; cabbage: onion pasta; pepper: onion
      chickenbreast: broccoli pepper mushrooms soy soygarlic sweetsour coconut lemon rice; tofu: broccoli mushrooms soygarlic coconut; eggs: peas carrot onion soygarlic rice
      soy: broccoli carrot cabbage rice pasta; soygarlic: mushrooms broccoli cabbage pasta rice; chili: pepper carrot cabbage pasta; sweetsour: pepper onion carrot rice
      coconut: cauliflower peas carrot rice; lemon: zucchini broccoli couscous; greenbeans: carrot mushrooms soy soygarlic`,
    odd: 'couscous: soy soygarlic chili sweetsour coconut; eggs: coconut lemon',
  },
  // Salmon with lemon and dill, chicken with potato and rosemary, Greek tray with feta, cauliflower with chickpeas, silan and sweet potato.
  tray: {
    good: `salmon: taste.lemon honey silan potato broccoli dill; fish: taste.lemon potato veg.tomato oregano parsley; chickenparts: potato onion carrot sweetpotato honey silan rosemary taste.lemon; chickenbreast: honey pepper oregano
      tofu: silan broccoli mushrooms springonion; chickpeas: cauliflower sweetpotato eggplant oregano; feta: veg.tomato pepper zucchini sweetpotato oregano mint basil
      potato: carrot onion rosemary; sweetpotato: carrot onion silan rosemary honey; pumpkin: silan rosemary onion; carrot: onion honey; mushrooms: onion rosemary; eggplant: veg.tomato pepper zucchini oregano; pepper: onion zucchini oregano basil; zucchini: veg.tomato oregano basil
      cauliflower: broccoli taste.lemon; broccoli: taste.lemon; parsley: taste.lemon oregano; dill: taste.lemon; veg.tomato: oregano basil; silan: springonion; greenbeans: potato taste.lemon; fennel: fish salmon potato taste.lemon; beet: feta carrot honey; oregano: basil`,
    odd: 'silan: feta fish veg.tomato dill basil; tofu: rosemary oregano dill; honey: feta basil; rosemary: coriander mint springonion; dill: oregano rosemary; mushrooms: pumpkin coriander; sweetpotato: mushrooms veg.tomato; broccoli: rosemary',
  },
  // Goulash, tzimmes and tagine, chraime, bean stew, majadra's lentils in tomato, vegetables for couscous, coconut curry.
  stew: {
    good: `beef: onion carrot potato mushrooms rosemary paste taste.garlic parsley; chickenparts: onion carrot potato mushrooms cumin silan coconut; lentils: onion carrot sweetpotato cumin taste.tomato; beans: onion carrot taste.tomato paste
      chickpeas: pumpkin sweetpotato eggplant cumin taste.tomato coconut couscous zucchini; fish: pepper potato veg.tomato taste.tomato cumin coriander; salmon: coconut pepper coriander
      cumin: pumpkin carrot zucchini couscous coriander; silan: sweetpotato pumpkin carrot onion couscous; coconut: sweetpotato pumpkin carrot rice coriander basil greenbeans; rosemary: potato carrot mushrooms parsley; garlic: potato mushrooms parsley
      taste.tomato: pepper eggplant zucchini rice; paste: pepper eggplant zucchini parsley basil; onion: carrot potato mushrooms pepper; carrot: potato pumpkin cabbage parsley; pepper: veg.tomato eggplant; eggplant: veg.tomato zucchini basil coconut taste.garlic; zucchini: veg.tomato pumpkin basil taste.garlic greenbeans; cabbage: potato beef taste.tomato; greenbeans: beef taste.tomato potato; fennel: fish taste.tomato; mushrooms: paste`,
    odd: 'silan: beans mushrooms veg.tomato dill basil; coconut: beans dill bulgur couscous parsley; rosemary: fish coriander mint springonion; cumin: mushrooms; cabbage: fish salmon; springonion: taste.tomato paste; mushrooms: pumpkin; sweetpotato: mushrooms; fish: mushrooms',
  },
  // Al funghi, alla norma, bolognese, tuna and tomato, puttanesca, primavera, lemon and spinach, broccoli and garlic.
  pasta: {
    good: `cream: mushrooms spinach broccoli peas parmesan chickenbreast; sauce.tomato: tuna ground eggplant zucchini pepper onion parmesan mozzarella
      garlic: broccoli chickpeas spinach zucchini mushrooms parmesan; butter: spinach peas zucchini broccoli parmesan; lemon: tuna spinach zucchini broccoli chickpeas parmesan feta
      olives: tuna veg.tomato pepper eggplant feta; tuna: veg.tomato onion; ground: onion mushrooms eggplant; chickenbreast: mushrooms broccoli spinach; chickpeas: spinach veg.tomato; salmon: cream butter lemon spinach peas
      mozzarella: veg.tomato eggplant; feta: spinach veg.tomato; mushrooms: onion spinach; eggplant: veg.tomato pepper zucchini; zucchini: veg.tomato pepper mozzarella; coconut: peas broccoli pepper chickenbreast salmon; butterpepper: parmesan mushrooms peas broccoli yellowcheese; greenbeans: garlic sauce.tomato`,
    odd: 'butter: tuna eggplant pepper; cream: eggplant chickpeas; lemon: ground; olives: peas; yellowcheese: garlic lemon olives butter; eggplant: peas broccoli salmon; salmon: mozzarella yellowcheese; coconut: parmesan mozzarella feta yellowcheese tuna; butterpepper: tuna eggplant feta; ground: broccoli; sauce.tomato: salmon',
  },
  // Yellow rice with chicken, mujaddara and maqluba, plov, stuffed pepper and cabbage in one pot, biryani, fried rice, rice with peas and dill.
  ricepot: {
    good: `turmeric: chickenparts chickpeas onion carrot cauliflower pumpkin; tomato: ground pepper onion zucchini cabbage; curry: chickpeas chickenbreast cauliflower peas sweetpotato carrot
      dill: peas zucchini chickenparts; soy: chickenbreast mushrooms cabbage carrot peas; raisins: carrot onion ground chickenparts pumpkin chickpeas
      onion: carrot mushrooms pepper chickenparts ground chickpeas; carrot: peas chickenparts chickpeas; mushrooms: chickenbreast; ground: pepper cabbage; lentils: onion turmeric carrot`,
    odd: 'soy: chickpeas lentils pumpkin; raisins: mushrooms pepper; dill: sweetpotato pumpkin; mushrooms: pumpkin',
  },
  // Orange soup, lentil soup, minestrone, borscht and cabbage soup, mushroom soup, corn chowder, green soup, coconut and pumpkin.
  soup: {
    good: `chickenparts: onion carrot potato zucchini pumpkin fennel leek cumin lemon thyme mushrooms coconut; coconut: pumpkin sweetpotato carrot cauliflower redlentils smooth; cumin: redlentils chickpeas carrot onion pumpkin cauliflower; taste.tomato: beans chickpeas ptitim rice cabbage carrot veg.tomato zucchini potato
      thyme: mushrooms potato onion beans cauliflower zucchini; lemon: redlentils chickpeas rice spinach zucchini potato
      onion: carrot potato mushrooms pumpkin sweetpotato zucchini cauliflower cabbage veg.tomato; pumpkin: carrot sweetpotato; carrot: sweetpotato potato cabbage peas; potato: zucchini cauliflower broccoli mushrooms cabbage corn peas; veg.tomato: cabbage beans
      redlentils: carrot pumpkin sweetpotato; lentils: carrot onion potato cumin taste.tomato; beans: carrot cabbage; smooth: pumpkin sweetpotato cauliflower broccoli zucchini; chunky: cabbage beans ptitim chickpeas corn; beet: cabbage carrot potato lemon; fennel: potato veg.tomato carrot lemon; cauliflower: broccoli; mushrooms: rice coconut; spinach: lentils; zucchini: beans cabbage; leek: smooth; broccoli: thyme; sweetpotato: cumin; ptitim: lemon; corn: beans`,
    odd: 'chickenparts: beet; coconut: cabbage beans ptitim; cumin: mushrooms; lemon: corn; broccoli: cabbage veg.tomato; cauliflower: cabbage veg.tomato; pumpkin: mushrooms spinach; smooth: cabbage; beet: corn; fennel: coconut; corn: cauliflower redlentils lentils spinach; mushrooms: redlentils; peas: lentils',
    wrong: [['ptitim', 'smooth', 'פתיתים שטוחנים נעשים דביקים']],
  },
  // Meatballs in tomato sauce, Moroccan fish patties, tuna and potato, gefilte-like fish, falafel.
  patties: {
    good: `ground: onion breadcrumbs bread parsley cumin sauce; tuna: potato sweetpotato parsley dill mustard; salmon: potato sweetpotato dill mustard; fish: onion carrot coriander sauce cumin potato; chickpeas: onion parsley coriander cumin
      cumin: coriander parsley; mustard: dill`,
    odd: 'mustard: chickpeas sauce coriander',
  },
  // Quiches and pashtidot that every Israeli table has.
  pashtida: {
    good: `mushrooms: onion sourcream yellowcheese; zucchini: onion cottage feta yellowcheese mozzarella; broccoli: cottage cauliflower yellowcheese; cauliflower: yellowcheese; spinach: feta ricotta mozzarella onion cottage
      potato: onion sourcream yellowcheese; sweetpotato: feta onion; pumpkin: feta; corn: cottage yellowcheese sourcream; cabbage: onion carrot; carrot: zucchini`,
    odd: 'mayo: yellowcheese mozzarella feta parmesan; spinach: corn; cabbage: ricotta sweetpotato pumpkin; mushrooms: pumpkin; corn: feta mushrooms',
  },
  // Shakshuka, tortilla of potato and onion, frittata of greens.
  eggpan: {
    good: `shakshuka: pepper onion veg.tomato eggplant feta; frittata: mushrooms spinach zucchini potato onion
      pepper: onion veg.tomato; onion: mushrooms potato spinach; spinach: feta mushrooms; zucchini: feta onion; mushrooms: yellowcheese; corn: yellowcheese; mozzarella: veg.tomato; eggplant: veg.tomato feta; potato: yellowcheese; scramble: onion mushrooms veg.tomato yellowcheese`,
    odd: 'corn: eggplant spinach; shakshuka: corn leftpasta; leftpasta: leftpotato; mushrooms: potato',
  },
  // Israeli and Greek salad, tabbouleh, coleslaw, nicoise, sabich, pasta salad with tuna and corn, fattoush.
  salad: {
    good: `cucumber: veg.tomato pepper lettuce yogurt feta tahini sesame bulgur; veg.tomato: pepper feta bulgur seeds; cabbage: carrot mustard sesame almonds chickenbreast; lettuce: mustard eggs chickenbreast; carrot: mustard nuts
      corn: tuna pasta coriander quinoa; bulgur: chickpeas lemon; couscous: chickpeas lemon almonds; pasta: tuna; chickpeas: tahini lemon veg.tomato cucumber parsley; tuna: lemon; eggs: tahini mustard; chickenbreast: mustard coriander
      feta: lemon seeds nuts; lettuce: seeds; parsley: bulgur lemon; mint: bulgur cucumber feta; dill: cucumber yogurt eggs; basil: veg.tomato pasta feta; coriander: chickpeas tahini cabbage; springonion: cabbage corn eggs sesame; fennel: lettuce taste.lemon feta; beet: feta nuts lettuce; mustard: dill; quinoa: feta coriander`,
    odd: 'tahini: feta corn pasta; yogurt: tuna; almonds: tuna corn; mint: tuna mustard; basil: tahini; beet: tuna corn chickenbreast; veg.tomato: cabbage beet; bulgur: cabbage; couscous: cabbage',
  },
  // Tuna melt, pizza toast, sabich in a sandwich, feta with tomato, chicken with mustard.
  toast: {
    good: `main.yellowcheese: tomato mushrooms olives corn onion pizza mustard; main.mozzarella: tomato spinach mushrooms olives pizza garlic; feta: tomato olives spinach pepper cucumber garlic; eggs: tomato spinach onion cheese.yellowcheese whitecheese tahini
      tuna: corn onion pepper olives cucumber mayo; chickpeas: tahini cucumber tomato onion; tofu: mustard mushrooms pepper tahini; chickenbreast: mustard mayo onion pepper mushrooms
      pizza: olives mushrooms corn onion cheese.mozzarella cheese.yellowcheese; whitecheese: cucumber spinach tomato; garlic: mushrooms spinach tomato cheese.mozzarella; mayo: tomato; cheese.yellowcheese: mushrooms onion tomato corn; cheese.mozzarella: tomato spinach`,
    odd: 'pizza: eggs tuna chickpeas tofu cucumber chickenbreast; tahini: main.yellowcheese main.mozzarella feta cheese.yellowcheese cheese.mozzarella corn; mayo: feta main.mozzarella; whitecheese: chickpeas tofu main.yellowcheese main.mozzarella; chickpeas: cheese.yellowcheese cheese.mozzarella corn; cucumber: mushrooms; feta: corn mustard',
  },
  // Ptitim with fried onion, in tomato, with mushrooms, yellow with chickpeas, with peas and carrot.
  ptitim: {
    good: `tomato: onion ground pepper zucchini chickpeas parmesan feta; garlic: mushrooms broccoli spinach zucchini parmesan; turmeric: onion carrot peas chickpeas chickenbreast; curry: carrot peas chickpeas chickenbreast
      lemon: zucchini peas spinach broccoli feta; soy: mushrooms carrot broccoli chickenbreast; onion: mushrooms carrot ground chickenbreast; carrot: peas; ground: pepper; feta: spinach zucchini pepper; parmesan: mushrooms broccoli`,
    odd: 'soy: ground chickpeas feta parmesan; curry: feta parmesan; turmeric: parmesan; lemon: mushrooms corn ground; feta: mushrooms',
  },
  // Chicken schnitzel, fish in lemon, sesame chicken, aubergine in breadcrumbs, crisp tofu.
  schnitzel: {
    good: `chickenbreast: breadcrumbs cornflakes sesame matzomeal taste.mustard paprika; fish: breadcrumbs cornflour groundalmonds lemon; tofu: sesame cornflour cornflakes paprika; eggplant: breadcrumbs sesame matzomeal paprika
      groundalmonds: lemon paprika; cornflakes: paprika; sesame: taste.mustard`,
    odd: 'eggplant: cornflakes taste.mustard; tofu: matzomeal',
  },
  // Banana pancakes, apple and cinnamon, blueberries and lemon, corn fritters, zucchini and feta, spinach and feta.
  pancake: {
    good: `banana: cinnamon vanilla chocolate oats silan berries top.honey; apple: cinnamon oats honey yogurt; berries: vanilla lemon yogurt honey; chocolate: vanilla orange milk; corn: springonion yellowcheese paprika sourcream; zucchini: feta oregano springonion yogurt; spinach: feta oregano
      feta: oregano; yellowcheese: paprika springonion; coconutmilk: banana; lemon: honey; groundalmonds: berries banana vanilla; sourcream: springonion zucchini; oats: top.honey`,
    odd: 'chocolate: apple lemon honey silan; berries: cinnamon silan; coconutmilk: feta yellowcheese spinach oregano sourcream; orange: apple cinnamon; corn: spinach; banana: lemon orange; lemon: silan; groundalmonds: corn sourcream',
  },
  // Spanish almond cake, almonds with orange, with chocolate, with apple and cinnamon.
  almondcake: { good: 'orange: chocolate coconut raisins oil; lemon: berries coconut oil; vanilla: chocolate berries apple butter; cinnamon: apple raisins', odd: 'lemon: chocolate raisins; cinnamon: berries coconut; orange: apple' },
  // Apple and cinnamon, carrot cake, banana bread, chocolate and orange, lemon and berries, lemon and yogurt.
  cake: {
    good: `chocolate: cocoa vanilla banana nuts orange; apple: cinnamon nuts raisins oil; banana: vanilla cinnamon nuts chocolate; carrot: cinnamon nuts raisins orange oil; berries: lemon vanilla yogurt; nuts: cinnamon cocoa
      raisins: cinnamon liquid.orange; coconut: vanilla coconutmilk chocolate; lemon: yogurt; cocoa: milk; vanilla: milk butter; cinnamon: orange`,
    odd: 'lemon: chocolate nuts; cocoa: apple carrot raisins; chocolate: apple carrot; carrot: berries; berries: raisins; coconutmilk: apple butter; banana: carrot',
  },
};

/** What goes with the second goes with the first too, wherever a template has both. */
const LIKE: Record<string, string> = { leftchicken: 'chickenbreast', leftrice: 'rice', leftpotato: 'potato', leftpasta: 'pasta', leek: 'onion', quinoa: 'bulgur', bread: 'breadcrumbs', oilpepper: 'garlic' };

/** `shy`: allowed, but only a person puts them together. See Option.shy. */
export type Pairing = 'good' | 'odd' | 'shy';
interface Table { of: Map<string, Map<string, Pairing>>; wrong: Map<string, string>; /** The same as `of`, by slot and option apart: it is asked thousands of times for one evening. */ near: Map<string, Map<string, Map<string, Map<string, Pairing>>>> }
const both = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const tables = new Map<string, Table>();

/** The table of one template by "slot.option". It throws on a name that the template does not have, so a test sees a typing mistake. */
export function tableOf(t: Template): Table {
  let table = tables.get(t.id);
  if (table) return table;
  const full = (name: string) => {
    const found = t.slots.flatMap(s => s.options.filter(o => name === o.id || name === `${s.id}.${o.id}`).map(o => `${s.id}.${o.id}`));
    if (found.length !== 1) throw new Error(`${t.id}: "${name}" is ${found.length ? found.join(' or ') : 'unknown'}`);
    return found[0]!;
  };
  table = { of: new Map(), wrong: new Map(), near: new Map() };
  const { good = '', odd = '', wrong = [] } = PAIRS[t.id] ?? {};
  for (const [kind, text] of [['good', good], ['odd', odd]] as const) for (const line of text.split(/[;\n]/).filter(l => l.trim())) {
    const [a, rest] = line.split(':') as [string, string];
    for (const b of rest.trim().split(/\s+/)) {
      const x = full(a.trim()), y = full(b), was = table.of.get(x)?.get(y);
      if (was && was !== kind) throw new Error(`${t.id}: ${x} and ${y} are both good and odd`);
      for (const [p, q] of [[x, y], [y, x]] as const) table.of.set(p, (table.of.get(p) ?? new Map()).set(q, kind));
    }
  }
  for (const s of t.slots) for (const o of s.options) {
    const from = LIKE[o.id] && s.options.some(x => x.id === LIKE[o.id]) && table.of.get(`${s.id}.${LIKE[o.id]}`), me = `${s.id}.${o.id}`;
    // What is said of the thing itself comes first.
    if (from) for (const [b, kind] of from) if (b !== me && !table.of.get(me)?.has(b)) for (const [p, q] of [[me, b], [b, me]] as const) table.of.set(p, (table.of.get(p) ?? new Map()).set(q, kind));
  }
  // Said last, because it is stronger: salmon with cream is good to eat, and still not for everyone.
  for (const s of t.slots) for (const o of s.options) for (const other of o.shy ?? []) for (const s2 of t.slots) if (s2 !== s && s2.options.some(x => x.id === other)) {
    const a = `${s.id}.${o.id}`, b = `${s2.id}.${other}`;
    for (const [p, q] of [[a, b], [b, a]] as const) table.of.set(p, (table.of.get(p) ?? new Map()).set(q, 'shy'));
  }
  for (const [a, b, why] of wrong) table.wrong.set(both(full(a), full(b)), why);
  const deep = <V,>(m: Map<string, V>, k: string, make: () => V): V => { let v = m.get(k); if (v === undefined) m.set(k, v = make()); return v; };
  for (const [a, others] of table.of) { const [s, id] = a.split('.') as [string, string], mine = deep(deep(table.near, s, () => new Map()), id, () => new Map()); for (const [b, kind] of others) { const [s2, id2] = b.split('.') as [string, string]; deep(mine, s2, () => new Map()).set(id2, kind); } }
  tables.set(t.id, table);
  return table;
}

export const whyNot = (t: Template, slotA: string, a: string, slotB: string, b: string) => { const { wrong } = tableOf(t); return wrong.size ? wrong.get(both(`${slotA}.${a}`, `${slotB}.${b}`)) ?? null : null; };

export interface Fit { good: string[]; odd: string[]; shy: string[] }
/** How one option sits with what is chosen: the "slot.option" that it goes well with, and those that it is odd with. */
export function fitOf(t: Template, picks: Picks, slot: string, id: string): Fit {
  const mine = tableOf(t).near.get(slot)?.get(id), fit: Fit = { good: [], odd: [], shy: [] };
  if (mine) for (const s in picks) { const there = mine.get(s); if (there) for (const x of picks[s]!) { const kind = there.get(x); if (kind) fit[kind].push(`${s}.${x}`); } }
  return fit;
}

/** Every odd or good pair inside a choice, each once. */
export function pairsIn(t: Template, picks: Picks, kind: Pairing): Array<[string, string]> {
  const all = Object.entries(picks).flatMap(([s, ids]) => ids.map(id => `${s}.${id}`)), { of } = tableOf(t);
  return all.flatMap((a, i) => all.slice(i + 1).filter(b => of.get(a)?.get(b) === kind).map((b): [string, string] => [a, b]));
}
