import { atRecipe } from '../kitchen/entered';
import { useEffect, useRef, useState } from 'react';
import { Against } from '../components/Against';
import { Divider } from '../components/Divider';
import { FitBar, FitLink } from '../components/FitBar';
import { FitSheet } from '../components/FitSheet';
import { CookedLine } from '../components/HowWasIt';
import { ExportSheet } from '../components/ExportSheet';
import { Notes } from '../components/Notes';
import { IngredientList, type ListSize } from '../components/IngredientList';
import { Chevron } from '../components/icons';
import { Illustration } from '../components/Photos';
import { Footer, SetupNote, Title, TopBar, ViewSwitch } from '../components/RecipeParts';
import { SaveMix } from '../components/SaveMix';
import { ShopButton, ShopState } from '../components/ShopButton';
import { ScaleBar, ScaleJug, Stepper } from '../components/Scale';
import { StepList } from '../components/StepList';
import { useUnfitName } from '../components/Unfit';
import { VersionPicker } from '../components/VersionPicker';
import { VesselDefs } from '../components/Vessel';
import { rememberOpened } from '../data/history';
import { useLibrary } from '../data/library';
import { dishName, versionsOf } from '../domain/book';
import { fitOf, offersFor } from '../domain/adapt/adapt';
import type { DirectionId } from '../domain/adapt/directions';
import { isMix } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';
import { useCooked } from '../kitchen/cooked';
import { rememberImprovised } from '../kitchen/improvised';
import { forGuests } from '../kitchen/tonight';
import { themeStyle } from '../theme/themeStyle';
import { rememberVersion } from './homeMemory';
import { useLayout } from './useLayout';
import { useRecipeState, type View } from './useRecipeState';

export function RecipeScreen({ recipe }: { recipe: Recipe }) {
  const layout = useLayout();
  const { recipes, canEdit } = useLibrary();
  const state = useRecipeState(recipe.id);
  const { scale, pulse, view } = state;
  const [unfolded, setUnfolded] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [fitting, setFitting] = useState<{ start?: DirectionId } | null>(null);
  const fit = fitOf(recipe), base = fit?.base ?? recipe, unfit = useUnfitName();
  const canFit = !fit && offersFor(recipe, unfit).size > 0;
  const body = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const hasPanel = layout === 'wide' || layout === 'low';
  const isPhone = layout === 'phone' || layout === 'compact';

  const mix = isMix(recipe.id), wasMade = useCooked(recipe.id).length > 0;
  useEffect(atRecipe, []);
  useEffect(() => { rememberOpened(recipe.id); if (isMix(recipe.id)) rememberImprovised(base.id); }, [recipe.id, base.id]);
  useEffect(() => { if (!mix) rememberVersion(dishName(base), base.id); }, [base, mix]);

  // Going back to change the ingredients keeps for how many it is.
  useEffect(() => { if (mix) forGuests(scale); }, [mix, scale]);

  // Changing the view shows its beginning: never below the hero, never halfway down the old text.
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    if (page.current && body.current) page.current.scrollTop = Math.min(page.current.scrollTop, body.current.offsetTop);
  }, [view]);

  const list = (size: ListSize) => <>{size !== 'compact' && <div className="shop-row"><ShopButton recipe={recipe} scale={scale} /><ShopState recipe={recipe} scale={scale} /></div>}<IngredientList recipe={recipe} scale={scale} pulse={pulse} ticked={state.ticked} onToggle={state.toggle} size={size} /></>;
  const steps = <StepList recipe={recipe} scale={scale} pulse={pulse} detailed={view === 'detailed'} />;
  const scaleProps = { scale, onScale: state.setScale };
  const setView = (v: View) => state.setView(v);

  const count = recipe.parts.reduce((n, p) => n + p.ingredients.length, 0);
  const ticked = state.ticked.length;

  const link = canFit && <FitLink onOpen={() => setFitting({})} />;
  const versions = fit
    ? <FitBar recipe={recipe} scale={scale} canEdit={canEdit} onOpen={() => setFitting({})} />
    : mix
    ? <div className="mix-bar"><p><b>אלתור.</b> יחסים מקובלים{!wasMade && ', ועוד לא נוסה'}.</p><a href={`#/improvise/${recipe.id}`}>לשנות מצרכים</a>{canEdit && <SaveMix recipe={recipe} scale={scale} />}</div>
    : <VersionPicker recipe={recipe} versions={versionsOf(recipe, recipes)} scale={scale} />;

  const hero = (
    <header className="hero">
      <TopBar id={recipe.id} back={mix ? { href: `#/improvise/${base.id}`, name: 'לאלתור' } : undefined} onExport={() => setExporting(true)} label={recipe.isSample ? 'מתכון לדוגמה' : recipe.draft ? 'חסר פירוט' : undefined} />
      <Title recipe={recipe} scale={scale} pulse={pulse} />
      <Illustration recipe={recipe} />
      {layout === 'compact' ? <ScaleBar {...scaleProps} /> : <ScaleJug {...scaleProps} size={layout === 'phone' || layout === 'low' ? 'phone' : 'large'} />}
    </header>
  );
  const notes = <><CookedLine recipe={recipe} /><Against recipe={recipe} onFit={start => setFitting({ start })} /><Notes recipe={recipe} canEdit={canEdit && !recipe.isSample && !mix && !fit} /></>;
  const footer = <Footer recipe={recipe} canEdit={canEdit && !mix && !fit} canReset={state.isChanged} onReset={state.reset} />;

  const content = view === 'items'
    ? <>{list(isPhone ? 'large' : 'large-wide')}{footer}</>
    : isPhone
      ? (
        <>
          <div className="fold-row"><button type="button" className="fold" aria-expanded={unfolded} onClick={() => setUnfolded(u => !u)}>
            <span>{count === 1 ? 'מצרך אחד' : `${count} מצרכים`}{ticked > 0 && `, ${ticked} מסומנים`}</span><small>{unfolded ? 'לסגור' : 'להציג'}</small><Chevron up={unfolded} />
          </button><ShopButton recipe={recipe} scale={scale} small /></div>
          <ShopState recipe={recipe} scale={scale} />
          {unfolded && list('compact')}
          {steps}
          {footer}
        </>
      )
      : <div className="columns"><div className="col-items">{list('side')}</div>{hasPanel && <Divider part="items" />}<div className="col-steps">{steps}{footer}</div></div>;

  return (
    <div className={`app ${hasPanel ? 'app-wide' : ''} app-${layout}`} style={themeStyle(recipe.category)}>
      <VesselDefs />
      {exporting && <ExportSheet recipe={recipe} scale={scale} view={view} onClose={() => setExporting(false)} />}
      {fitting && <FitSheet recipe={recipe} scale={scale} start={fitting.start} onClose={() => setFitting(null)} />}
      {hasPanel ? (
        <>
          <aside className="panel">{hero}<div className="panel-foot"><Stepper {...scaleProps} /><SetupNote recipe={recipe} scale={scale}>{link}</SetupNote></div></aside>
          <Divider part="panel" />
          <main className="desk">{versions}<div className="desk-body" key={view}>{notes}{content}</div><div className="desk-bar"><ViewSwitch view={view} onView={setView} /></div></main>
        </>
      ) : (
        <>
          <main className="page" ref={page}>{hero}<div className="body" ref={body}>{versions}<SetupNote recipe={recipe} scale={scale}>{link}</SetupNote>{notes}{content}</div></main>
          <div className="dock"><ViewSwitch view={view} onView={setView} /><Stepper {...scaleProps} /></div>
        </>
      )}
    </div>
  );
}
