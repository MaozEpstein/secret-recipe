import { useLibrary, type Library } from '../data/library';
import { useSync } from '../data/sync';

/** What the owner should know about changes that are not on GitHub yet. Empty when there is nothing to say. */
export function sendingText({ changes, sending, problem }: Pick<Library, 'changes' | 'sending' | 'problem'>): string {
  if (changes.some(c => c.state === 'conflict')) return 'מתכון השתנה בשני מקומות. צריך לבחור גרסה';
  const waiting = changes.filter(c => c.state === 'waiting').length;
  if (!waiting) return '';
  const what = waiting === 1 ? 'שינוי אחד' : `${waiting} שינויים`;
  if (problem === 'key') return `המפתח לא תקף. ${what} ${waiting === 1 ? 'שמור' : 'שמורים'} במכשיר`;
  if (problem === 'permission') return `למפתח אין הרשאה לשמור. ${what} ${waiting === 1 ? 'שמור' : 'שמורים'} במכשיר`;
  if (problem === 'old-app') return `צריך לעדכן את האפליקציה. ${what} ${waiting === 1 ? 'שמור' : 'שמורים'} במכשיר`;
  return sending ? `${what} בדרך…` : `${what} ${waiting === 1 ? 'ממתין' : 'ממתינים'} לשליחה`;
}

export function SendingNote() {
  const library = useLibrary(), { on, problem } = useSync();
  // A missing connection passes by itself. What does not pass would otherwise be found out only when a list is missing.
  const isStuck = library.canEdit && on && problem !== null && problem !== 'offline' && problem !== 'server';
  const text = sendingText(library) || (isStuck ? 'הרשימות לא מגיעות לשאר המכשירים' : '');
  return <div role="status" className="sending">{text && <a href="#/settings">{text}</a>}</div>;
}
