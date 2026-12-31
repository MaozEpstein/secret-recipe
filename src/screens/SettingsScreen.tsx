import { useState } from 'react';
import { Back } from '../components/icons';
import { ColourPicker } from '../components/ColourPicker';
import { EatingPicker } from '../components/EatingPicker';
import { SoundPicker } from '../components/SoundPicker';
import { MyDevices } from '../components/MyDevices';
import { sendingText } from '../components/SendingNote';
import { connect, disconnect, resolveConflict, send, useLibrary } from '../data/library';
import { afterKey, useSync } from '../data/sync';
import type { Change } from '../domain/changes';
import type { Failure } from '../github/client';
import { appleTimerLink, isApple, setAppleTimer, SHORTCUT_NAME, usesAppleTimer } from '../kitchen/appleTimer';
import { homeMemory } from './homeMemory';

/** GitHub's own form, already filled in, except for the choice of repository, which it does not allow to prepare. */
const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'secret-recipe', description: 'Editing recipes in the secret-recipe app', expires_in: '366', contents: 'write' })}`;

const CONNECT_PROBLEMS: Record<Failure | 'storage', string> = {
  offline: 'אין תשובה מגיטהאב. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.',
  key: 'גיטהאב לא מכיר את המפתח הזה. אולי חסר בו חלק, או שהתוקף שלו נגמר.',
  permission: 'המפתח תקין, אבל אין לו הרשאה לשמור. בטופס צריך לבחור את secret-recipe, ותחת Permissions להשאיר Contents עם Read and write.',
  changed: 'גיטהאב לא קיבל את הבקשה. כדאי לנסות שוב.',
  'old-app': 'המתכון נשמר בגרסה חדשה יותר של האפליקציה. צריך לסגור ולפתוח אותה כדי שתתעדכן.',
  server: 'לגיטהאב יש תקלה כרגע. כדאי לנסות שוב בעוד כמה דקות.',
  storage: 'הדפדפן לא מאפשר לשמור במכשיר. ייתכן שזו גלישה פרטית.',
};

function Connect() {
  const [key, setKey] = useState('');
  const [state, setState] = useState<Failure | 'storage' | 'checking' | null>(null);
  const submit = async () => {
    if (!key.trim() || state === 'checking') return;
    setState('checking');
    const problem = await connect(key.trim());
    if (problem) setState(problem); else void afterKey();
  };
  return (
    <>
      <p>כדי לשנות מתכונים מהמכשיר הזה צריך מפתח אישי מגיטהאב. עושים את זה פעם אחת.</p>
      <ol className="settings-steps">
        <li><a href={NEW_KEY} target="_blank" rel="noreferrer">פותחים את הטופס בגיטהאב</a>. הוא כבר ממולא.</li>
        <li>תחת <b dir="ltr">Repository access</b> בוחרים <b dir="ltr">Only select repositories</b>, ואז <b dir="ltr">secret-recipe</b>. אם כבר פתחת את המאגר הפרטי של הרשימות, בוחרים גם את <b dir="ltr">secret-recipe-private</b>.</li>
        <li>לוחצים <b dir="ltr">Generate token</b> ומעתיקים את המפתח.</li>
        <li>מדביקים אותו כאן:</li>
      </ol>
      <form onSubmit={e => { e.preventDefault(); void submit(); }}>
        <input type="password" dir="ltr" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="המפתח האישי" placeholder="github_pat_…" value={key} onChange={e => { setKey(e.target.value); setState(null); }} />
        <button type="submit" className="main-btn" disabled={!key.trim() || state === 'checking'}>{state === 'checking' ? 'בודק…' : 'לחבר'}</button>
      </form>
      {state && state !== 'checking' && <p role="alert" className="settings-problem">{CONNECT_PROBLEMS[state]}</p>}
      <p className="settings-small">המפתח נשמר רק במכשיר הזה ומאפשר לשנות רק את המתכונים האלה. לא שולחים אותו לאף אחד. אם המכשיר אבד, מוחקים את המפתח בגיטהאב.</p>
    </>
  );
}

const STATE: Record<Change['state'], string> = { waiting: 'ממתין לשליחה', sent: 'נשמר. יופיע בשאר המכשירים בעוד כמה דקות', conflict: 'השתנה גם במכשיר אחר' };

function Conflict({ change }: { change: Change }) {
  const theirs = change.theirs?.recipe;
  return (
    <div className="settings-conflict">
      <p>{!change.recipe ? 'מחקת את המתכון, ובינתיים הוא השתנה במכשיר אחר.' : theirs ? 'המתכון השתנה כאן וגם במכשיר אחר. מה להשאיר?' : 'שינית את המתכון, ובינתיים הוא נמחק במכשיר אחר.'}</p>
      {theirs && change.recipe && <Differences mine={change} />}
      <div>
        <button type="button" className="main-btn" onClick={() => resolveConflict(change.id, 'mine')}>{change.recipe ? 'את שלי, מהמכשיר הזה' : 'למחוק בכל זאת'}</button>
        <button type="button" className="main-btn main-btn-soft" onClick={() => resolveConflict(change.id, 'theirs')}>{theirs ? 'את זה שבמכשיר האחר' : 'להשאיר מחוק'}</button>
      </div>
    </div>
  );
}

/** Only the lines that differ, so that choosing does not mean comparing two whole recipes. */
function Differences({ mine }: { mine: Change }) {
  const lines = (r: Change['recipe']) => (r ? [r.title, r.totalTime, `${r.servings.amount} ${r.servings.many}`, ...r.parts.flatMap(p => p.ingredients.map(i => `${i.name}: ${Math.round(i.amount * 100) / 100}`)), ...r.steps.map(s => `${s.verb} ${s.short.replace(/\{([^{}]*)\}/g, (_, id: string) => r.parts.flatMap(p => p.ingredients).find(i => i.id === id.split(/[:?]/)[0])?.name ?? '')}`), ...(r.notes ?? []).map(n => n.text)] : []);
  const a = lines(mine.recipe), b = lines(mine.theirs!.recipe);
  const only = (x: string[], y: string[]) => x.filter(l => !y.includes(l)).slice(0, 6);
  const side = (title: string, list: string[]) => <div><b>{title}</b>{list.length ? <ul>{list.map(l => <li key={l}>{l}</li>)}</ul> : <p>שינויים בפירוט בלבד</p>}</div>;
  return <div className="settings-diff">{side('במכשיר הזה', only(a, b))}{side('במכשיר האחר', only(b, a))}</div>;
}

function Connected() {
  const library = useLibrary();
  const { changes, sending, problem } = library;
  const waiting = changes.some(c => c.state === 'waiting');
  const leave = () => {
    if (confirm(waiting ? 'יש שינויים שעוד לא נשלחו. הם יישארו במכשיר, ויישלחו רק אחרי שתחבר מפתח שוב. לנתק?' : 'לנתק את המכשיר הזה מעריכה?')) disconnect();
  };
  return (
    <>
      <p>המכשיר הזה מחובר, ואפשר לשנות בו מתכונים.</p>
      {(problem === 'key' || problem === 'permission') && <p role="alert" className="settings-problem">{CONNECT_PROBLEMS[problem]} מה שכתבת שמור כאן. צריך לנתק ולחבר מפתח חדש.</p>}
      {problem === 'old-app' && <p role="alert" className="settings-problem">{CONNECT_PROBLEMS[problem]} מה שכתבת שמור כאן.</p>}
      {changes.length > 0 && (
        <>
          <h3>שינויים מהמכשיר הזה</h3>
          <ul className="settings-changes">
            {changes.map(c => (
              <li key={c.id}>
                <b>{(c.recipe ?? c.before)?.title ?? c.id}</b>
                <span>{!c.recipe && c.state !== 'conflict' && 'נמחק. '}{STATE[c.state]}</span>
                {c.state === 'conflict' && <Conflict change={c} />}
              </li>
            ))}
          </ul>
        </>
      )}
      {waiting && <p className="settings-send"><button type="button" className="main-btn" disabled={sending} onClick={() => void send()}>{sending ? 'שולח…' : 'לשלוח עכשיו'}</button><span role="status">{!sending && problem === 'offline' ? 'אין חיבור. השינויים יישלחו כשהוא יחזור.' : !sending && problem === 'server' ? 'גיטהאב לא ענה. ננסה שוב בפתיחה הבאה.' : sendingText(library)}</span></p>}
      <p className="settings-small"><button type="button" onClick={leave}>לנתק את המכשיר הזה</button></p>
    </>
  );
}

/** The owner makes the shortcut once, by hand: Apple does not let a web app create it. */
function AppleTimer() {
  const [on, setOn] = useState(usesAppleTimer);
  const change = (next: boolean) => { setAppleTimer(next); setOn(next); };
  return (
    <section>
      <h2>טיימר שמצלצל גם כשהטלפון נעול</h2>
      {on ? (
        <>
          <p>כל טיימר מופעל גם בשעון של הטלפון. כדי לבטל אותו שם, נכנסים לשעון.</p>
          <p className="settings-small"><button type="button" onClick={() => change(false)}>להפסיק להשתמש בשעון</button></p>
        </>
      ) : (
        <>
          <p>אפליקציה כזאת לא יכולה לצלצל כשהטלפון נעול, אבל השעון של אפל כן. מגדירים קיצור דרך פעם אחת:</p>
          <ol className="settings-steps">
            <li>פותחים את האפליקציה <b>קיצורי דרך</b> ויוצרים קיצור חדש.</li>
            <li>קוראים לו בדיוק כך: <b>{SHORTCUT_NAME}</b></li>
            <li>מוסיפים את הפעולה <b>התחלת טיימר</b>. במקום המספר בוחרים <b>קלט הקיצור</b>, וביחידות <b>דקות</b>.</li>
            <li>חוזרים לכאן ומנסים: <a href={appleTimerLink(1)}>טיימר של דקה אחת</a></li>
          </ol>
          <p><button type="button" className="main-btn" onClick={() => change(true)}>זה עבד, להפעיל תמיד</button></p>
        </>
      )}
    </section>
  );
}

/** `editing`: somebody came here in order to edit, and has no permission on this device yet. */
export function SettingsScreen({ editing }: { editing: boolean }) {
  const { canEdit, changes, problem } = useLibrary(), sync = useSync();
  // What brought a person here comes first: a recipe that cannot be saved is more urgent than a sound.
  const [urgent] = useState(editing || changes.some(c => c.state !== 'sent') || problem !== null);
  const edit = <section><h2>עריכת מתכונים</h2>{canEdit ? <Connected /> : <Connect />}</section>;
  const [astray] = useState(canEdit && sync.on && sync.problem !== null && sync.problem !== 'offline' && sync.problem !== 'server');
  return (
    <main className="settings">
      <a className="settings-back" href={homeMemory.hash}><Back />חזרה למתכונים</a>
      <h1>הגדרות</h1>
      {urgent && edit}
      {astray && <><MyDevices />{!urgent && edit}</>}
      <EatingPicker />
      <SoundPicker />
      <ColourPicker />
      {isApple() && <AppleTimer />}
      {!urgent && !astray && edit}
      {!astray && <MyDevices />}
    </main>
  );
}
