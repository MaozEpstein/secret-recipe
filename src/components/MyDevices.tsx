import { useEffect, useState } from 'react';
import { whenText } from '../data/history';
import { useLibrary } from '../data/library';
import { join, leave, syncNow, useSync } from '../data/sync';
import type { SyncFailure } from '../github/client';

/** GitHub's own form, already filled in. */
const NEW_REPOSITORY = `https://github.com/new?${new URLSearchParams({ name: 'secret-recipe-private', visibility: 'private', description: 'הרשימות של המתכון הסודי' })}`;
const MY_KEYS = 'https://github.com/settings/personal-access-tokens';

const PROBLEMS: Record<SyncFailure, string> = {
  offline: 'אין חיבור. מה שמסמנים כאן יישלח כשהוא יחזור.',
  server: 'גיטהאב לא ענה. ננסה שוב בעוד רגע.',
  changed: 'גיטהאב לא ענה. ננסה שוב בעוד רגע.',
  key: 'המפתח לא תקף. אולי נגמר לו התוקף. ב״עריכת מתכונים״ מנתקים, ומחברים מפתח חדש.',
  permission: 'המפתח רואה את המאגר הפרטי, אבל לא יכול לשמור בו. בהגדרות המפתח, תחת Permissions, ל־Contents צריך להיות Read and write.',
  'no-repository': 'לא מצאתי את המאגר הפרטי. או שהוא עוד לא נפתח, או שהמפתח עוד לא מורשה אליו (שלב 2).',
  'not-private': 'המאגר secret-recipe-private פתוח לכולם, ולכן לא נשלח אליו כלום. בהגדרות שלו בגיטהאב משנים אותו ל־Private.',
  'old-app': 'במכשיר אחר יש גרסה חדשה יותר של האפליקציה. צריך לסגור ולפתוח אותה כאן כדי שתתעדכן.',
  unreadable: 'הקובץ שבמאגר הפרטי השתנה ואי אפשר לקרוא אותו, אז לא נגעתי בו. בגיטהאב אפשר להחזיר אותו לגרסה הקודמת.',
  storage: 'אין מקום במכשיר, או שזו גלישה פרטית.',
};

function Joining() {
  const [state, setState] = useState<SyncFailure | 'busy' | null>(null);
  const { outside } = useSync(), problem = state ?? outside;
  const go = async () => { setState('busy'); setState(await join()); };
  return (
    <>
      <p>רשימת הקניות, מה שיש בבית, המועדפים, התמונות, מה שהכנת וההגדרות של מה שלא אוכלים יכולים להיות אותו דבר בטלפון, באייפד ובמחשב.</p>
      <ol className="settings-steps">
        <li>פעם אחת: <a href={NEW_REPOSITORY} target="_blank" rel="noreferrer">פותחים מאגר פרטי בגיטהאב</a>. הטופס כבר ממולא, ורק לוחצים <b dir="ltr">Create repository</b>.</li>
        <li>פעם אחת: <a href={MY_KEYS} target="_blank" rel="noreferrer">נכנסים למפתח בגיטהאב</a>, לוחצים <b dir="ltr">Edit</b>, ותחת <b dir="ltr">Repository access</b> מוסיפים את <b dir="ltr">secret-recipe-private</b>.</li>
        <li>בכל מכשיר: לוחצים כאן.</li>
      </ol>
      <p><button type="button" className="main-btn" disabled={state === 'busy'} onClick={() => void go()}>{state === 'busy' ? 'מחבר…' : 'לסנכרן את המכשיר הזה'}</button></p>
      {problem && problem !== 'busy' && <p role="alert" className="settings-problem">{PROBLEMS[problem]}</p>}
      <p className="settings-small">מה שכבר מסומן כאן לא נמחק. הוא מצטרף למה שיש במכשירים האחרים.</p>
    </>
  );
}

function Joined() {
  const { busy, problem, at } = useSync();
  const [, setNow] = useState(0);
  useEffect(() => { const t = setInterval(() => setNow(n => n + 1), 30_000); return () => clearInterval(t); }, []);
  const passes = problem === 'offline' || problem === 'server' || problem === 'changed';
  const minutes = Math.floor((Date.now() - at) / 60_000);
  const last = !at ? '' : minutes < 1 ? 'עודכן עכשיו.' : minutes < 60 ? `עודכן לפני ${minutes === 1 ? 'דקה' : minutes === 2 ? 'שתי דקות' : `${minutes} דקות`}.` : `עודכן ${whenText(at, Date.now())}.`;
  return (
    <>
      {!problem || passes ? <p>המכשיר הזה מסונכרן עם האחרים. מה שמסמנים כאן יופיע בהם כשפותחים או חוזרים לאפליקציה.</p> : <p>הסנכרון של המכשיר הזה נעצר. מה שמסמנים בו לא מגיע לאחרים.</p>}
      {problem && !passes && <p role="alert" className="settings-problem">{PROBLEMS[problem]} מה שסימנת שמור כאן.</p>}
      <p className="settings-send"><button type="button" className="main-btn" disabled={busy} onClick={syncNow}>{busy ? 'מסנכרן…' : 'לסנכרן עכשיו'}</button><span role="status">{passes ? PROBLEMS[problem] : problem ? '' : last}</span></p>
      <p className="settings-small"><button type="button" onClick={() => { if (confirm('להפסיק לסנכרן את המכשיר הזה? מה שיש בו יישאר בו.')) leave(); }}>להפסיק לסנכרן את המכשיר הזה</button></p>
    </>
  );
}

/** The same lists on all the devices of whoever owns the key. */
export function MyDevices() {
  const { canEdit } = useLibrary(), { on } = useSync();
  return (
    <section>
      <h2>אותן רשימות בכל המכשירים</h2>
      {!canEdit ? <p>רשימת הקניות, המועדפים, התמונות ומה שיש בבית נשמרים במכשיר הזה. כדי שיופיעו גם במכשירים האחרים שלך, מחברים קודם מפתח ב״עריכת מתכונים״.</p> : on ? <Joined /> : <Joining />}
    </section>
  );
}
