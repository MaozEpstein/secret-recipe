import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Divider } from '../components/Divider';
import { DishGroups, recipeCount, Results } from '../components/Dishes';
import { categoryArtUrl } from '../components/illustrations';
import { Back, Cart, Gear, History, Plus } from '../components/icons';
import { Pic } from '../components/Pic';
import { VesselDefs } from '../components/Vessel';
import { FilterSheet } from '../components/FilterSheet';
import { SearchBar } from '../components/SearchBar';
import { useUnfit } from '../components/Unfit';
import { SendingNote } from '../components/SendingNote';
import { useLibrary } from '../data/library';
import { buildBook, type CategoryPage } from '../domain/book';
import { countOf, isFiltering, NO_FILTER, quickFilters, refusedIn, search, type Filter } from '../domain/search';
import { stockItem } from '../domain/stock';
import { useLoved } from '../kitchen/loved';
import { lovedRecipes } from './lovedRecipes';
import { sayWithout, setOnlyFit, useOnlyFit } from '../kitchen/tonight';
import { useShopping } from '../kitchen/shopping';
import { CATEGORIES, type CategoryId } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { homeMemory, lastCategory, rememberCategory } from './homeMemory';
import { useLayout } from './useLayout';

/** The recipe box: every category is a card standing behind the next one. */
export function HomeScreen({ category }: { category: CategoryId | null }) {
  const layout = useLayout();
  const { recipes: all, canEdit } = useLibrary();
  const unfit = useUnfit(), fitting = useMemo(() => all.filter(r => !unfit(r)), [all, unfit]), crossed = all.length - fitting.length;
  // What does not suit is crossed out, or left out of everything here when that was asked for.
  const isHiding = useOnlyFit() && crossed > 0, recipes = isHiding ? fitting : all;
  const book = useMemo(() => buildBook(recipes), [recipes]);
  const quick = useMemo(() => quickFilters(all), [all]);
  const isWide = layout === 'wide' || layout === 'low';
  const [chosen, setFilterState] = useState<Filter>(homeMemory.filter);
  // The hearts, also of dishes that are not in the book: improvised ones, and those that were adapted.
  const hearts = useLoved(), loved = useMemo(() => lovedRecipes(all, hearts), [all, hearts]), isLoved = Boolean(chosen.loved) && loved.recipes.length > 0;
  const filter = useMemo(() => (chosen.loved && !isLoved ? { ...chosen, loved: undefined } : chosen), [chosen, isLoved]);
  const everyone = isLoved ? loved.recipes : all, pool = useMemo(() => (isLoved ? (isHiding ? loved.recipes.filter(r => !unfit(r)) : loved.recipes) : recipes), [isLoved, isHiding, loved, recipes, unfit]);
  const [more, setMore] = useState(false);
  // What is offered instead waits until the typing stops: it takes longer to work out than one letter takes to type.
  const [asked, setAsked] = useState(filter);
  useEffect(() => { if (asked === filter) return; const wait = setTimeout(() => setAsked(filter), 350); return () => clearTimeout(wait); }, [asked, filter]);
  const page = useRef<HTMLDivElement>(null);
  const openCard = useRef<HTMLElement>(null);

  const setFilter = (f: Filter) => { if (f.text !== filter.text || f.diets.join() !== filter.diets.join() || f.kosher !== filter.kosher) sayWithout(); homeMemory.filter = f; setFilterState(f); if (page.current) page.current.scrollTop = 0; };
  const filtering = isFiltering(filter);
  const left = useShopping().buy.length;
  const hits = useMemo(() => (filtering ? search(pool, filter).map(h => { const about = loved.about.get(h.versions[0]!.id); return isLoved && about ? { ...h, reason: [about, h.reason].filter(Boolean).join(' · ') } : h; }) : []), [pool, filter, filtering, loved, isLoved]);

  /** What the search would have found among those that are left out: it is there, and that has to be said. */
  const leftOut = useMemo(() => (filtering && isHiding ? countOf(everyone, filter) - hits.reduce((n, h) => n + h.versions.length, 0) : 0), [filtering, isHiding, everyone, filter, hits]);
  const filled = book.filter(c => c.count);
  const shown: CategoryPage | undefined = book.find(c => c.id === category && (c.count || !isHiding))
    ?? (isWide ? filled.find(c => c.id === lastCategory()) ?? filled[0] : undefined);

  // Coming back from a recipe restores the place; opening a card brings that card to the top.
  const settled = useRef(false);
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    if (!settled.current) { settled.current = true; el.scrollTop = homeMemory.hash === location.hash ? homeMemory.scroll : 0; }
    else if (category && openCard.current && !isWide) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollTo({ top: openCard.current.offsetTop - 6, behavior: still ? 'auto' : 'smooth' });
    } else if (isWide) el.scrollTop = 0;
    homeMemory.hash = location.hash || '#/';
    homeMemory.fromHistory = null;
    if (category) rememberCategory(category);
  }, [category, isWide]);
  useEffect(() => { homeMemory.scroll = page.current?.scrollTop ?? 0; }, [filter]);

  const choose = (id: CategoryId) => {
    if (filtering) setFilter(NO_FILTER);
    const close = !isWide && !filtering && category === id;
    location.hash = close ? '#/' : `#/category/${id}`;
  };

  const top = (
    <header className={`home-top ${canEdit ? 'home-top-edit' : ''}`}>
      <h1><img src="/icon.svg" alt="" /><span>המתכון הסודי<small>{isHiding ? `${fitting.length} מתאימים מתוך ${all.length}` : `${recipeCount(all.length)}${crossed ? `, ${fitting.length} מתאימים` : ''}`}</small></span></h1>
      <nav className="home-tools" aria-label="כלים">
        {canEdit && <a href={shown && !filtering ? `#/new/${shown.id}` : '#/new'} className="home-new" aria-label="מתכון חדש"><Plus /></a>}
        <a href="#/history" aria-label="היסטוריה"><History /></a>
        <a href="#/settings" aria-label="הגדרות"><Gear /></a>
      </nav>
      <SendingNote />
      <SearchBar filter={filter} quick={quick} onFilter={setFilter} onMore={() => setMore(true)} hearts={loved.recipes.length > 0} fit={crossed ? { isOn: isHiding, toggle: () => setOnlyFit(!isHiding) } : undefined} />
      <div className="home-ways">
      <a className="home-pantry" href="#/pantry" onClick={() => { if (filtering) sayWithout(refusedIn(filter)); }}><VesselDefs /><span className="home-pantry-pics" aria-hidden="true">{['carrot', 'eggs', 'flour'].map(id => <Pic key={id} item={stockItem(id)!} size={30} />)}</span><b>מה מכינים ממה שיש?</b><Back /></a>
      <a className="home-shopping" href="#/shopping" aria-label={left ? `רשימת קניות, נשארו ${left}` : 'רשימת קניות'}><Cart />{left > 0 && <span aria-hidden="true">{left}</span>}</a>
      </div>
      {more && <FilterSheet recipes={pool} filter={filter} onFilter={setFilter} onClose={() => setMore(false)} />}
    </header>
  );
  const cards = (
    <div className="box">
      {book.map(c => {
        const open = !filtering && shown?.id === c.id;
        return (
          <section key={c.id} ref={open ? openCard : undefined} className={`card ${open ? 'card-open' : ''}`} style={themeStyle(c.id)}>
            <h2>
              <button type="button" className="card-tab" aria-expanded={isWide ? undefined : open} aria-current={isWide && open ? 'true' : undefined} disabled={!c.count} onClick={() => choose(c.id)}>
                <span className={`card-name ${CATEGORIES[c.id].name.length > 16 ? 'card-name-long' : ''}`}>{CATEGORIES[c.id].name}</span>
                <span className="card-count">{isHiding && !c.count ? 'אין מתאימים' : recipeCount(c.count)}</span>
                <img src={categoryArtUrl(c.id)} alt="" />
              </button>
            </h2>
            {open && !isWide && <div className="card-body"><DishGroups groups={c.groups} look="row" /></div>}
          </section>
        );
      })}
    </div>
  );
  const results = <Results recipes={recipes} hits={hits} filter={filter} later={asked} onFilter={setFilter} look={isWide ? 'tile' : 'row'} onClear={() => setFilter(NO_FILTER)} hidden={leftOut} onShowHidden={() => setOnlyFit(false)} />;
  const remember = () => { homeMemory.scroll = page.current?.scrollTop ?? 0; };

  if (isWide)
    return (
      <div className="home home-wide">
        <aside className="home-side">{top}{cards}</aside>
        <Divider part="home" />
        <main className={`home-main ${filtering ? 'home-main-plain' : ''}`} ref={page} onScroll={remember} style={shown && !filtering ? themeStyle(shown.id) : undefined}>
          {filtering ? results : shown ? <><h2 className="home-title">{CATEGORIES[shown.id].name}</h2><p className="home-count">{recipeCount(shown.count)}</p><DishGroups groups={shown.groups} look="tile" /></> : <p>{isHiding ? 'אין מתכון שמתאים להגדרות.' : 'עוד אין מתכונים.'}</p>}
        </main>
      </div>
    );
  return <main className={`home home-stack home-${layout}`} ref={page} onScroll={remember}>{top}{filtering ? results : cards}</main>;
}
