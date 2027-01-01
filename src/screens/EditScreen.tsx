import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AutoTextarea } from '../components/AutoTextarea';
import { Back, Bin, Chevron, Plus } from '../components/icons';
import { VesselDefs, Vessels } from '../components/Vessel';
import { findRecipe, freshen, saveRecipe, useLibrary } from '../data/library';
import { scaleIngredient } from '../domain/amounts';
import { versionsOf } from '../domain/book';
import { returnTo } from '../kitchen/entered';
import { newId, sameRecipe } from '../domain/changes';
import { buildRecipe, dropIngredient, emptyForm, eraseWholeLabel, fromLabels, insertLabel, labelsOf, newIngredient, newPart, newStep, SERVINGS, toForm, toLabels, UNIT_LABELS, unlinked, type Form, type FormIngredient, type FormStep, type Problem } from '../domain/form';
import { lookOf } from '../domain/pantry';
import { isDairy, isMeat } from '../domain/diet';
import { UNITS, type Recipe, type Unit } from '../domain/recipe';
import { parseAmount } from '../domain/scaling';
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';
import { keep, loadKept } from './formMemory';
import { homeMemory } from './homeMemory';

/** How the number of pans is shown inside a text. */
const PANS = '[מספר]';

export function EditScreen({ id, category }: { id: string | null; category: CategoryId | null }) {
  const [ready, setReady] = useState(!id);
  useEffect(() => { if (id) void freshen(id).finally(() => setReady(true)); }, [id]);
  if (!ready) return <main className="edit-wait" role="status">פותח את המתכון…</main>;
  return <Editor id={id} original={id ? findRecipe(id) ?? null : null} category={category} />;
}

function Editor({ id, original, category }: { id: string | null; original: Recipe | null; category: CategoryId | null }) {
  const { recipes } = useLibrary();
  const [fresh] = useState(() => (original ? toForm(original) : emptyForm(category ?? '')));
  const [kept] = useState(() => loadKept(id));
  const [form, setForm] = useState<Form>(kept?.form ?? fresh);
  const [resumed, setResumed] = useState(Boolean(kept));
  const [checks, setChecks] = useState(kept?.checks);
  const [errors, setErrors] = useState<Problem[]>([]);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const page = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  /** What the form was filled from. It is saved against this, whatever happened to the recipe since. */
  const opened = resumed && kept ? kept.from : original;
  const isChanged = JSON.stringify(form) !== JSON.stringify(fresh);
  useEffect(() => {
    const timer = setTimeout(() => keep(id, isChanged ? { form, from: opened, checks } : null), 300);
    return () => clearTimeout(timer);
  }, [form, isChanged, id, opened, checks]);

  const set = (patch: Partial<Form>) => { setForm(f => ({ ...f, ...patch })); setErrors([]); };
  const labels = useMemo(() => labelsOf(form), [form]);
  const theme = form.category || original?.category || 'spreads';
  const isSample = Boolean(original?.isSample);
  const locked = original && !isSample ? versionsOf(original, recipes).length > 1 : false;
  const outdated = resumed && kept && !sameRecipe(kept.from, original);
  const { missing, beside } = useMemo(() => buildRecipe(form, { id: id ?? 'new', original, book: recipes }), [form, id, original, recipes]);

  const show = (field: string) => {
    const target = page.current?.querySelector<HTMLElement>(`[data-field="${CSS.escape(field)}"]`);
    target?.closest('details')?.setAttribute('open', '');
    target?.scrollIntoView({ block: 'center' });
    target?.focus({ preventScroll: true });
  };

  const save = (versionLabel?: string) => {
    const target = versionLabel === undefined && id && !(kept?.from?.isSample && !original) ? id : newId('own');
    const built = buildRecipe(form, { id: target, original, versionLabel, book: recipes });
    setErrors(built.errors);
    if (!built.recipe) {
      if (built.errors[0]!.field !== 'version') { dialog.current?.close(); show(built.errors[0]!.field); }
      return;
    }
    dialog.current?.close();
    if (!saveRecipe(target, built.recipe, target === id ? opened : undefined)) { setFailed(true); return; }
    keep(id, null);
    // Replaced, so that "back" from the recipe leads to the book and not into the form.
    returnTo(target);
  };
  const remove = () => {
    if (!id || !confirm(`למחוק את ״${original!.title}״?\n\nאפשר לשחזר אותו אחר כך מההיסטוריה בגיטהאב.`)) return;
    keep(id, null);
    saveRecipe(id, null, original);
    location.replace(homeMemory.hash);
  };
  const leave = () => { if (id) returnTo(id); else location.replace(homeMemory.hash); };
  const restart = () => { setForm(fresh); setResumed(false); setChecks(undefined); setErrors([]); keep(id, null); };

  const setIngredient = (iid: string, patch: Partial<FormIngredient>) => set({ parts: form.parts.map(p => ({ ...p, ingredients: p.ingredients.map(i => (i.id === iid ? { ...i, ...patch } : i)) })) });
  const setStep = (sid: string, patch: Partial<FormStep>) => set({ steps: form.steps.map(s => (s.id === sid ? { ...s, ...patch } : s)) });
  const moveStep = (k: number, by: number) => { const steps = [...form.steps]; const [s] = steps.splice(k, 1); steps.splice(k + by, 0, s!); set({ steps }); };
  const bad = (field: string) => errors.some(e => e.field === field) || undefined;
  /** Name, and mark when it is wrong, for the field that a problem can point to. */
  const field = (name: string) => ({ 'data-field': name, 'aria-invalid': bad(name) });
  const servingWords = [...new Set([form.servingsMany, ...Object.keys(SERVINGS)])];
  const names = form.parts.flatMap(p => p.ingredients.map(i => i.name)), mixed = names.some(isMeat) && names.some(isDairy);
  const hasRules = original && original.scaling.length > 0;

  return (
    <main className="edit" style={themeStyle(theme)} ref={page}>
      <VesselDefs />
      <header className="edit-top">
        <h1 className="unseen">{id ? 'עריכת מתכון' : 'מתכון חדש'}</h1>
        <button type="button" onClick={leave}><Back />{isChanged ? 'לצאת בלי לשמור' : 'חזרה'}</button>
        <AutoTextarea className="edit-title" aria-label="שם המתכון" placeholder="שם המתכון" value={form.title} onChange={e => set({ title: e.target.value.replace(/\n/g, ' ') })} {...field('title')} />
        {isSample && <p>זה מתכון לדוגמה. השינויים יישמרו כמתכון שלך, לידו.</p>}
        {!id && !isChanged && <a className="edit-import" href="#/import">לייבא מקישור, מאינסטגרם או מטקסט</a>}
        {resumed && !checks && <p role="status">{outdated ? 'המשכנו מהמקום שעצרת, אבל המתכון השתנה מאז. ' : 'המשכנו מהמקום שעצרת. '}<button type="button" onClick={restart}>להתחיל מחדש</button></p>}
      </header>

      <div className="edit-body">
        {checks && (
          <section className="edit-checks" aria-label="מה לבדוק">
            <h2>מולא לבד. כדאי לעבור על זה לפני ששומרים</h2>
            <ul>{checks.map(c => <li key={c.field + c.text}><button type="button" onClick={() => show(c.field)}>{c.text}</button></li>)}</ul>
            {beside && <p>כבר יש אצלך ״{form.title.trim()}״. המתכון הזה יישמר כגרסה נוספת לידו.</p>}
            <p className="edit-checks-end">{form.source?.url && <a href={form.source.url} target="_blank" rel="noreferrer">למתכון המקורי</a>}<button type="button" onClick={() => { if (confirm('למחוק את מה שיובא ולהתחיל מטופס ריק?')) restart(); }}>להתחיל מחדש</button></p>
          </section>
        )}
        <section className="edit-facts" aria-label="פרטים">
          <label><span>קטגוריה</span>
            <select value={form.category} disabled={locked} onChange={e => set({ category: e.target.value as CategoryId })} {...field('category')}>
              {!form.category && <option value="">לבחור</option>}
              {CATEGORY_IDS.map(c => <option key={c} value={c}>{CATEGORIES[c].name}</option>)}
            </select>
          </label>
          <label><span>כשרות</span>
            <select value={form.kosher} onChange={e => set({ kosher: e.target.value as Recipe['kosher'] })} {...field('kosher')}>
              {!form.kosher && <option value="">לבחור</option>}
              {['בשרי', 'חלבי', 'פרווה'].map(k => <option key={k}>{k}</option>)}
            </select>
          </label>
          {mixed && <p className="edit-mixed" role="status">יש כאן גם {names.find(isMeat)} וגם {names.find(isDairy)}: בשר וחלב יחד. כדאי לבדוק.</p>}
          <label><span>כמה יוצא</span>
            <span className="edit-pair">
              <input inputMode="decimal" aria-label="מספר" value={form.servings} onChange={e => set({ servings: e.target.value })} {...field('servings')} />
              <select aria-label="של מה" value={form.servingsMany} onChange={e => set({ servingsMany: e.target.value })}>{servingWords.map(w => <option key={w}>{w}</option>)}</select>
            </span>
          </label>
          <label><span>זמן, בדקות</span><input inputMode="numeric" value={form.minutes} onChange={e => set({ minutes: e.target.value })} {...field('minutes')} /></label>
          <label><span>תגיות, עם פסיק</span><input value={form.tags} placeholder="קל, שבת" onChange={e => set({ tags: e.target.value })} /></label>
          {form.source && <label><span>המקור</span><input maxLength={14} value={form.source.label} onChange={e => set({ source: { ...form.source!, label: e.target.value } })} {...field('source')} /></label>}
          {!locked && <label><span>נושא, אם יש</span><input value={form.topic} placeholder="למשל: חזה עוף" onChange={e => set({ topic: e.target.value })} /></label>}
        </section>

        <div className="edit-columns">
          <section className="edit-items" aria-label="מצרכים">
            {form.parts.map((p, k) => (
              <div key={p.id}>
                <h2 className="rule">
                  <input aria-label="שם החלק" placeholder="שם החלק, למשל: לרוטב" value={p.name} onChange={e => set({ parts: form.parts.map(x => (x.id === p.id ? { ...x, name: e.target.value } : x)) })} />
                </h2>
                {p.ingredients.map(i => <IngredientRow key={i.id} item={i} field={field} onChange={patch => setIngredient(i.id, patch)} onRemove={() => { setForm(f => dropIngredient(f, i.id)); setErrors([]); }} />)}
                <button type="button" className="edit-add" onClick={() => set({ parts: form.parts.map(x => (x.id === p.id ? { ...x, ingredients: [...x.ingredients, newIngredient(form)] } : x)) })}><Plus />מצרך{form.parts.length > 1 && ` ל״${p.name || `חלק ${k + 1}`}״`}</button>
              </div>
            ))}
            <button type="button" className="edit-add" onClick={() => set({ parts: [...form.parts, newPart(form)] })}><Plus />חלק נוסף, כמו רוטב או ציפוי</button>
          </section>

          <section className="edit-steps" aria-label="הכנה">
            <h2 className="rule">הכנה</h2>
            <ol>
              {form.steps.map((s, k) => (
                <StepCard
                  key={s.id} step={s} number={k + 1} labels={labels} field={field} onChange={patch => setStep(s.id, patch)}
                  onUp={k > 0 ? () => moveStep(k, -1) : undefined} onDown={k < form.steps.length - 1 ? () => moveStep(k, 1) : undefined}
                  onRemove={() => set({ steps: form.steps.filter(x => x.id !== s.id) })}
                />
              ))}
            </ol>
            <button type="button" className="edit-add" onClick={() => set({ steps: [...form.steps, newStep(form)] })}><Plus />שלב</button>

            <details className="edit-more">
              <summary>הכלי וזמן הבישול<Chevron up={false} /></summary>
              {form.rules.map((r, k) => (
                <fieldset key={r.upTo}>
                  {hasRules && form.rules.length > 1 && <legend>{k === form.rules.length - 1 ? 'בכמויות גדולות יותר' : `עד פי ${Math.round(r.upTo * 100) / 100}`}</legend>}
                  {([['setup', 'באיזה כלי'], ['time', 'כמה זמן מבשלים'], ['note', 'למה לשים לב']] as const).map(([name, label]) => (
                    <label key={name}><span>{label}</span><AutoTextarea value={r[name].replaceAll('{n}', PANS)} onChange={e => set({ rules: form.rules.map((x, n) => (n === k ? { ...x, [name]: e.target.value.replaceAll(PANS, '{n}') } : x)) })} {...field(`${name}:${k}`)} /></label>
                  ))}
                </fieldset>
              ))}
              {form.rules.some(r => r.setup.includes('{n}')) && <p>{PANS} מתחלף לבד במספר הכלים שמתאים לכמות.</p>}
            </details>
            {missing.length > 0 && !errors.length && (
              <details className="edit-more">
                <summary>המתכון יסומן ״חסר פירוט״<Chevron up={false} /></summary>
                <p>אפשר לשמור גם ככה. מה חסר:</p>
                <ul>{missing.map(m => <li key={m}>{m}</li>)}</ul>
              </details>
            )}
            {original && !isSample && <p className="edit-remove"><button type="button" onClick={remove}><Bin />למחוק את המתכון</button></p>}
          </section>
        </div>
      </div>

      <footer className="edit-bar">
        {(errors.length > 0 && errors[0]!.field !== 'version' || failed) && (
          <div role="alert">{failed ? 'אין מקום במכשיר לשמור את השינוי.' : <button type="button" onClick={() => show(errors[0]!.field)}>{errors[0]!.text}{errors.length > 1 && ` (ועוד ${errors.length - 1})`}</button>}</div>
        )}
        <div>
          {!isSample && <button type="button" className="main-btn" disabled={!isChanged} onClick={() => save()}>לשמור</button>}
          {original && <button type="button" className={`main-btn ${isSample ? '' : 'main-btn-soft'}`} disabled={!isChanged && !isSample} onClick={() => { setVersion('שלי'); setErrors([]); dialog.current?.showModal(); }}>{isSample ? 'לשמור כמתכון שלי' : 'לשמור כגרסה חדשה'}</button>}
        </div>
      </footer>

      <dialog ref={dialog} className="edit-dialog" onClose={() => setVersion(null)}>
        {version !== null && (
          <form onSubmit={e => { e.preventDefault(); save(version); }}>
            <h2>איך לקרוא לגרסה?</h2>
            <p>היא תופיע ליד הגרסאות האחרות של המנה. המקור לא ישתנה.</p>
            <input autoFocus aria-label="שם הגרסה" maxLength={14} value={version} onChange={e => { setVersion(e.target.value); setErrors([]); }} />
            {errors[0]?.field === 'version' && <p role="alert">{errors[0].text}</p>}
            <div><button type="submit" className="main-btn">לשמור</button><button type="button" onClick={() => dialog.current?.close()}>ביטול</button></div>
          </form>
        )}
      </dialog>
    </main>
  );
}

type FieldProps = (name: string) => { 'data-field': string; 'aria-invalid': true | undefined };

function IngredientRow({ item, field, onChange, onRemove }: { item: FormIngredient; field: FieldProps; onChange: (patch: Partial<FormIngredient>) => void; onRemove: () => void }) {
  const amount = parseAmount(item.amount);
  const was = item.original;
  const look = was && was.name === item.name && was.unit === item.unit ? was : lookOf(item.name, item.unit, amount ?? 1);
  const drawn = { ...look, id: item.id, name: item.name, unit: item.unit, amount: amount ?? 1 };
  const said = item.name || 'מצרך חדש';
  return (
    <div className="edit-item">
      <input className="edit-name" aria-label="שם המצרך" placeholder="שם המצרך" value={item.name} onChange={e => onChange({ name: e.target.value })} {...field(`name:${item.id}`)} />
      <input className="edit-amount" inputMode="text" aria-label={`כמות: ${said}`} placeholder="כמה" value={item.amount} onChange={e => onChange({ amount: e.target.value })} {...field(`amount:${item.id}`)} />
      <select aria-label={`יחידה: ${said}`} value={item.unit} onChange={e => onChange({ unit: e.target.value as Unit })}>{UNITS.map(u => <option key={u} value={u}>{UNIT_LABELS[u]}</option>)}</select>
      <span className="edit-drawing"><Vessels key={`${look.vessel}-${amount}`} ingredient={drawn} scaled={scaleIngredient(drawn, 1)} empty={!amount} cup={25} room={60} /></span>
      <button type="button" className="edit-bin" aria-label={`להסיר: ${said}`} onClick={onRemove}><Bin /></button>
    </div>
  );
}

function StepCard({ step, number, labels, field, onChange, onUp, onDown, onRemove }: { step: FormStep; number: number; labels: Map<string, string>; field: FieldProps; onChange: (patch: Partial<FormStep>) => void; onUp?: () => void; onDown?: () => void; onRemove: () => void }) {
  const isEmpty = !step.verb && !step.short && !step.detailed;
  return (
    <li className="edit-step" style={{ '--number': `"${number}"` } as CSSProperties}>
      <div className="edit-step-head">
        <input className="edit-verb" aria-label={`שלב ${number}: מה עושים, במילה אחת`} placeholder="מערבבים" value={step.verb} onChange={e => onChange({ verb: e.target.value })} {...field(`verb:${step.id}`)} />
        <input className="edit-time" aria-label={`שלב ${number}: כמה זמן`} placeholder="כמה זמן" value={toLabels(step.time, labels)} onChange={e => onChange({ time: fromLabels(e.target.value, labels) })} />
      </div>
      <StepField label="בקצר" name="short" step={step} labels={labels} field={field} onChange={onChange} />
      <StepField label="במפורט" name="detailed" step={step} labels={labels} field={field} onChange={onChange} />
      <label className="edit-text"><span>מוכן כש</span><AutoTextarea value={step.doneWhen} onChange={e => onChange({ doneWhen: e.target.value })} /></label>
      <div className="edit-step-tools">
        <button type="button" disabled={!onUp} onClick={onUp} aria-label={`שלב ${number}: להעלות`}><Chevron up /></button>
        <button type="button" disabled={!onDown} onClick={onDown} aria-label={`שלב ${number}: להוריד`}><Chevron up={false} /></button>
        <button type="button" aria-label={`להסיר את שלב ${number}`} onClick={() => { if (isEmpty || confirm(`להסיר את שלב ${number}?`)) onRemove(); }}><Bin /></button>
      </div>
    </li>
  );
}

let pressed = false;
for (const [say, is] of [['pointerdown', true], ['mousedown', true], ['pointerup', false], ['mouseup', false], ['pointercancel', false]] as const) window.addEventListener(say, () => { pressed = is; }, true);
const isPressed = () => pressed;

/** A step's text. Amounts are inserted as labels, so that they keep following the scale. */
function StepField({ label, name, step, labels, field, onChange }: { label: string; name: 'short' | 'detailed'; step: FormStep; labels: Map<string, string>; field: FieldProps; onChange: (patch: Partial<FormStep>) => void }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [active, setActive] = useState(false), closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The row goes away only after the finger does: otherwise the button that is being pressed moves from under it.
  const close = () => { clearTimeout(closing.current); closing.current = setTimeout(() => (isPressed() ? close() : setActive(false)), 120); };
  useEffect(() => () => clearTimeout(closing.current), []);
  const shown = toLabels(step[name], labels);
  const put = (next: { text: string; caret: number }) => {
    caret.current = next.caret;
    onChange({ [name]: fromLabels(next.text, labels) });
  };
  // The text was changed by the app and not by the keyboard: the caret has to be put back in its place.
  useEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });
  const first = unlinked(step[name], labels);
  const named = [...labels].filter(([, l]) => l !== 'מצרך' && !/^מצרך \d+$/.test(l)).sort((a, b) => Number(first.includes(b[0])) - Number(first.includes(a[0])));
  return (
    <div className="edit-text" onFocus={() => { clearTimeout(closing.current); setActive(true); }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <label><span>{label}</span>
        <AutoTextarea ref={input} value={shown} {...field(`${name}:${step.id}`)} onChange={e => {
          const { value, selectionStart } = e.target;
          const next = eraseWholeLabel(shown, value, selectionStart);
          if (next.text === value) onChange({ [name]: fromLabels(value, labels) }); else put(next);
        }} />
      </label>
      {active && named.length > 0 && (
        <div className="edit-labels" role="group" aria-label="להוסיף כמות לשלב">
          <span>כמות:</span>
          {named.map(([id, l]) => (
            // Keeping the focus in the text keeps the phone's keyboard open.
            <button key={id} type="button" className={first.includes(id) ? 'edit-label-hint' : ''} onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => { input.current?.focus(); put(insertLabel(shown, input.current?.selectionStart ?? shown.length, l)); }}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}
