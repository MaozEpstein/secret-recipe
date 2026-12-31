import { useEffect, useRef, useState } from 'react';
import { Back } from '../components/icons';
import { useLibrary } from '../data/library';
import { addressIn, instagramPost, isInstagram, sourceOf } from '../domain/import/address';
import { complete } from '../domain/import/complete';
import type { Found, ImportProblem, ImportReply } from '../domain/import/found';
import { readText } from '../domain/import/text';
import { toImportedForm } from '../domain/import/toForm';
import { keep, loadKept } from './formMemory';
import { homeMemory } from './homeMemory';

/** Why the page did not help, before asking for its text instead. */
const PROBLEMS: Record<ImportProblem, string> = {
  address: 'מהכתובת הזאת אי אפשר לקרוא מתכון.',
  refused: 'האתר לא נותן לאפליקציות לקרוא ממנו.',
  missing: 'אין דף בכתובת הזאת. אולי הקישור נקטע.',
  offline: 'אין תשובה מהאתר. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.',
  'no-recipe': 'הדף נפתח, אבל לא מצאתי בו רשימת מצרכים.',
};
const NOTHING = 'לא מצאתי כאן רשימת מצרכים. צריך לפחות שני מצרכים, כל אחד בשורה.';

async function readPage(url: string): Promise<ImportReply> {
  try {
    const reply = await fetch(`/api/import?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(20_000) });
    return (await reply.json()) as ImportReply;
  } catch { return { problem: 'offline' }; }
}

/** The address that was given, and the title that its page had. */
interface From { url: string; title: string; problem: string }

export function ImportScreen() {
  const { recipes } = useLibrary();
  const [text, setText] = useState('');
  const [from, setFrom] = useState<From | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const waiting = loadKept(null);
  const post = from && instagramPost(from.url);
  const known = from && recipes.find(r => r.source.url === from.url);

  const finish = (found: Found, url: string | null) => {
    if (waiting && !confirm(`יש מתכון חדש שהתחלת ולא שמרת${waiting.form.title ? `: ״${waiting.form.title}״` : ''}.\n\nלהחליף אותו במתכון המיובא?`)) return;
    const { form, checks } = toImportedForm(found, sourceOf(url));
    if (!keep(null, { form, from: null, checks })) { setProblem('הדפדפן לא מאפשר לשמור במכשיר. ייתכן שזו גלישה פרטית.'); return; }
    location.replace('#/new');
  };

  const ask = (url: string, title: string, why: string) => { setFrom({ url, title, problem: why }); setText(''); setProblem(''); };

  const go = async (given = text) => {
    if (reading || !given.trim()) return;
    setProblem('');
    const url = addressIn(given);
    if (!url) {
      const found = readText(given, from?.title);
      if (found) finish(found, from?.url ?? null); else setProblem(NOTHING);
      return;
    }
    const shown = instagramPost(url);
    if (shown) { ask(shown.url, '', ''); return; }
    if (isInstagram(url)) { setProblem('זה קישור לאינסטגרם, אבל לא לפוסט. בפוסט עצמו לוחצים על שיתוף, ואז על העתקת קישור.'); return; }
    setReading(true);
    const reply = await readPage(url);
    if (!alive.current) return;
    setReading(false);
    if ('found' in reply) { finish(complete(reply.found, reply.text), url); return; }
    if ('text' in reply) {
      const found = readText(reply.text, reply.title, true);
      if (found) { finish({ ...found, servings: reply.servings || found.servings, minutes: reply.minutes || found.minutes }, url); return; }
    }
    ask(url, reply.title ?? '', PROBLEMS['problem' in reply ? reply.problem : 'no-recipe']);
  };

  const paste = async () => {
    try {
      const pasted = await navigator.clipboard.readText();
      if (pasted.trim()) { setText(pasted); await go(pasted); return; }
      setProblem('אין טקסט להדביק. קודם מעתיקים את הקישור או את המתכון.');
    } catch { box.current?.focus(); setProblem('הדפדפן לא נתן להדביק לבד. לחיצה ארוכה בתוך המסגרת, ואז ״הדבקה״.'); }
  };

  const field = (
    <form onSubmit={e => { e.preventDefault(); void go(); }}>
      <textarea ref={box} rows={from ? 7 : 4} aria-label={from ? 'הטקסט של המתכון' : 'קישור או טקסט'} placeholder={from ? 'כאן מדביקים את הטקסט' : 'קישור, או הטקסט של המתכון'} value={text} onChange={e => { setText(e.target.value); setProblem(''); }} />
      <div className="import-go">
        <button type="button" className={`main-btn ${text.trim() ? 'main-btn-soft' : ''}`} onClick={() => void paste()} disabled={reading}>להדביק</button>
        {text.trim() && <button type="submit" className="main-btn" disabled={reading}>{reading ? 'קורא…' : 'להמשיך'}</button>}
      </div>
      {reading && <p role="status">קורא את המתכון מהאתר…</p>}
      {problem && <p role="alert" className="settings-problem">{problem}</p>}
    </form>
  );

  return (
    <main className={`settings import ${post ? 'import-post' : ''}`}>
      <button type="button" className="settings-back" onClick={() => { if (from) { setFrom(null); setText(''); setProblem(''); } else location.replace(homeMemory.hash); }}><Back />{from ? 'קישור אחר' : 'חזרה למתכונים'}</button>
      <h1>לייבא מתכון</h1>
      {known && <p className="import-known">המתכון הזה כבר אצלך: <a href={`#/${known.id}`}>{known.title}</a></p>}
      {!from && <>
        <p>מדביקים קישור לדף של מתכון או לפוסט באינסטגרם. אפשר גם להדביק את הטקסט עצמו, למשל מהודעה בוואטסאפ.</p>
        {field}
        <p className="settings-small">המתכון נכנס לטופס העריכה, ושם עוברים עליו לפני ששומרים.</p>
      </>}
      {from && !post && <>
        <p>{from.problem}</p>
        <p>אפשר <a href={from.url} target="_blank" rel="noreferrer">לפתוח את הדף</a>, להעתיק ממנו את המצרכים ואת אופן ההכנה, ולהדביק כאן:</p>
        {field}
      </>}
      {post && <div className="import-two">
        <div>
          <ol className="settings-steps">
            <li>בפוסט שמופיע כאן מסמנים את הטקסט ומעתיקים אותו.</li>
            <li>מדביקים כאן:</li>
          </ol>
          {field}
          <p className="settings-small">אינסטגרם לא מרשה לאפליקציות לקחת את הטקסט לבד. אם המתכון נאמר רק בסרטון ולא כתוב, צריך להקליד אותו.</p>
        </div>
        <div>
          <iframe title="הפוסט באינסטגרם" src={post.embed} sandbox="allow-scripts allow-same-origin allow-popups" />
          <p><a href={post.url} target="_blank" rel="noreferrer">לפתוח באינסטגרם</a></p>
        </div>
      </div>}
    </main>
  );
}
