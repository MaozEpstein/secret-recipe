import type { Dish, TopicGroup } from '../domain/book';
import type { Recipe } from '../domain/recipe';
import { markMatches, type Hit } from '../domain/search';
import { lastVersion } from '../screens/homeMemory';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { pictureOf } from './illustrations';

/** The version that the dish's name opens: the last one opened here, or else the first. */
const preferred = (dish: Dish): Recipe => dish.versions.find(v => v.id === lastVersion(dish.name)) ?? dish.versions[0]!;

function Marked({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return text;
  return markMatches(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text));
}

function Versions({ dish }: { dish: Dish }) {
  if (dish.versions.length < 2) return null;
  return (
    <span className="dish-versions">
      {dish.versions.map(v => <a key={v.id} href={`#/${v.id}`} aria-label={`${dish.name}, גרסת ${v.source.label}`}>{v.source.label}</a>)}
    </span>
  );
}

interface Props { dish: Dish; look: 'row' | 'tile'; query?: string; note?: string }

/** One dish. Its name opens a version, and each version also has its own button. */
export function DishCard({ dish, look, query = '', note }: Props) {
  const main = preferred(dish);
  const picture = pictureOf(main);
  const several = dish.versions.length > 1;
  const facts = [main.kosher, several ? `${dish.versions.length} גרסאות` : main.totalTime].join(' · ');
  return (
    <li className={`dish dish-${look}`} style={themeStyle(dish.category)}>
      <a className="dish-main" href={`#/${main.id}`}>
        <span className={`dish-pic ${picture.whole ? 'dish-pic-whole' : ''}`}><img src={picture.url} alt="" /></span>
        <span className="dish-text">
          <b><Marked text={several ? dish.name : main.title} query={query} /></b>
          <small>{note === undefined ? facts : <Marked text={note || facts} query={query} />}</small>
        </span>
      </a>
      <Versions dish={dish} />
    </li>
  );
}

export function DishGroups({ groups, look }: { groups: TopicGroup[]; look: 'row' | 'tile' }) {
  // Dishes that stand alone share one list, so that tiles fill the row; a topic starts its own.
  const runs: TopicGroup[] = [];
  for (const g of groups) {
    const last = runs.at(-1);
    if (!g.name && last && !last.name) last.dishes = [...last.dishes, ...g.dishes];
    else runs.push({ ...g });
  }
  return runs.map((g, i) => (
    <section key={g.name ?? `run-${i}`} className="dish-group">
      {g.name && <h3 className="topic">{g.name}</h3>}
      <ul className={`dishes dishes-${look}`}>{g.dishes.map(d => <DishCard key={d.name} dish={d} look={look} />)}</ul>
    </section>
  ));
}

export function Results({ hits, query, look, onClear }: { hits: Hit[]; query: string; look: 'row' | 'tile'; onClear: () => void }) {
  const count = hits.reduce((n, h) => n + h.versions.length, 0);
  const asked = query.trim();
  if (!count)
    return (
      <section className="results results-none">
        <p role="status">{asked ? <>לא מצאתי מתכון שמתאים ל<b>״{asked}״</b>.</> : 'אין מתכון שמתאים לסינון הזה.'}</p>
        <button type="button" onClick={onClear}>לנקות ולחזור לכל המתכונים</button>
      </section>
    );
  return (
    <section className="results">
      <p role="status">{recipeCount(count)}</p>
      <ul className={`dishes dishes-${look}`}>
        {hits.map(h => <DishCard key={`${h.category}/${h.name}`} dish={h} look={look} query={query} note={[CATEGORIES[h.category].name, h.reason || (h.versions.length > 1 ? `${h.versions.length} גרסאות` : h.versions[0]!.totalTime)].join(' · ')} />)}
      </ul>
    </section>
  );
}

export const recipeCount = (n: number) => (n === 0 ? 'עוד אין מתכונים' : n === 1 ? 'מתכון אחד' : `${n} מתכונים`);
