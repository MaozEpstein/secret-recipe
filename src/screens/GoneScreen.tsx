import { Back } from '../components/icons';
import { homeMemory } from './homeMemory';

/** The address of a recipe that was deleted, or that did not reach this device yet. */
export function GoneScreen({ draft }: { /** It was being edited here when it went away. */ draft: string | null }) {
  return (
    <main className="settings">
      <a className="settings-back" href={homeMemory.hash}><Back />חזרה למתכונים</a>
      <h1>המתכון הזה כבר לא נמצא כאן</h1>
      <p>אולי הוא נמחק, או שהוא נשמר במכשיר אחר ועוד לא הגיע לכאן.</p>
      {draft && <p><a href={`#/edit/${draft}`}>התחלת לערוך אותו במכשיר הזה. להמשיך משם</a></p>}
    </main>
  );
}
