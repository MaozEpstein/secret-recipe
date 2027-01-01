import { useRef, useState, type CSSProperties } from 'react';
import { whenText } from '../data/history';
import { usePhoto } from '../data/photos';
import { syncNow, useSync, useSynced } from '../data/sync';
import type { Photo } from '../domain/photos';
import type { Recipe } from '../domain/recipe';
import { addPhoto, putFirst, removePhoto, useIsWaiting, usePhotos } from '../kitchen/photos';
import { shrink, Unreadable } from '../kitchen/shrink';
import { Chevron } from './icons';
import { pictureOf } from './illustrations';
import { useSheet } from './useSheet';

/** What the dish looked like here. Until there is a photo, and wherever it cannot be brought, its drawing. */
export function Illustration({ recipe }: { recipe: Recipe }) {
  const photos = usePhotos(recipe.id), { url } = usePhoto(photos[0]?.id, 'small'), [isOpen, setOpen] = useState(false);
  const drawing = pictureOf(recipe);
  if (!photos.length) return <img className="art" src={drawing.url} alt={drawing.alt} />;
  return (
    <>
      {url
        ? <button type="button" className="art photo" aria-haspopup="dialog" aria-label={photos.length > 1 ? `${photos.length} תמונות של המנה, להגדלה` : 'התמונה של המנה, להגדלה'} onClick={() => setOpen(true)}><img src={url} alt="" />{photos.length > 1 && <span>{photos.length}</span>}</button>
        : <img className="art" src={drawing.url} alt={drawing.alt} />}
      {isOpen && <PhotoSheet recipe={recipe} onClose={() => setOpen(false)} />}
    </>
  );
}

/** At the end of the cooking. */
export function DonePicture({ recipe }: { recipe: Recipe }) {
  const { url } = usePhoto(usePhotos(recipe.id)[0]?.id, 'small');
  return <img className={`cook-art ${url ? 'cook-photo' : ''}`} src={url ?? pictureOf(recipe).url} alt="" />;
}

const MOST = 10;
/** A phone offers its camera and its gallery, a computer its files. */
export function AddPhoto({ recipe, name = 'הוספת תמונה' }: { recipe: Recipe; name?: string }) {
  const input = useRef<HTMLInputElement>(null), [isBusy, setBusy] = useState(false), [said, setSaid] = useState<{ text: string; isProblem?: true } | null>(null);
  const take = async (files: File[]) => {
    setBusy(true); setSaid(null);
    let added = 0, problem = '';
    for (const file of files.slice(0, MOST)) {
      try { await addPhoto(recipe.id, await shrink(file)); added++; } catch (e) {
        problem = e instanceof Unreadable ? `את ${file.name ? `״${file.name}״` : 'הקובץ'} אי אפשר לפתוח כאן כתמונה. אם היא מאייפון, אפשר להוסיף אותה מהאייפון עצמו.` : 'אין מקום במכשיר, או שזו גלישה פרטית. התמונה לא נשמרה.';
      }
    }
    if (files.length > MOST && !problem) problem = `אפשר עד ${MOST} תמונות בפעם אחת. השאר לא נוספו.`;
    setBusy(false);
    setSaid(problem ? { text: `${added ? (added === 1 ? 'תמונה אחת נוספה. ' : `${added} תמונות נוספו. `) : ''}${problem}`, isProblem: true } : { text: added === 1 ? 'התמונה נוספה' : `${added} תמונות נוספו` });
    if (added) syncNow();
  };
  return (
    <>
      <button type="button" disabled={isBusy} onClick={() => input.current?.click()}>{isBusy ? 'מוסיף…' : name}</button>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="תמונות של המנה" onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; if (files.length) void take(files); }} />
      <span role="status" className={said?.isProblem ? 'photo-problem' : 'photo-said'}>{said?.text}</span>
    </>
  );
}

/** Where a photo is, in words: one that is only here may be lost together with the device. */
function Whereabouts({ photo }: { photo: Photo }) {
  const isWaiting = useIsWaiting(photo.id), isSynced = useSynced(), { problem } = useSync();
  return <>{!isWaiting ? 'בכל המכשירים שלך' : !isSynced ? 'רק במכשיר הזה' : problem ? 'עוד לא נשלחה. תישלח כשיהיה חיבור' : 'בדרך למכשירים האחרים'}</>;
}

function Large({ photo }: { photo: Photo }) {
  const large = usePhoto(photo.id, 'large'), small = usePhoto(photo.id, 'small'), url = large.url ?? small.url;
  return (
    <div className="photo-large" aria-busy={!large.url && !large.missing}>
      {url ? <img src={url} alt="" /> : <p>{large.missing === 'gone' ? 'התמונה הזו כבר לא במאגר' : large.missing ? 'התמונה עוד לא הגיעה לכאן. צריך חיבור' : 'מביא את התמונה…'}</p>}
    </div>
  );
}

/** One photo as large as the screen allows, in its own proportions. */
export function PhotoSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const photos = usePhotos(recipe.id), everywhere = useSynced(), sheet = useSheet(onClose);
  const [seen, setSeen] = useState(photos[0]?.id);
  const at = Math.max(0, photos.findIndex(p => p.id === seen)), photo = photos[at];
  if (!photo) return null;
  const go = (by: number) => setSeen(photos[at + by]?.id ?? photo.id);
  const remove = () => {
    if (!confirm(everywhere ? 'למחוק את התמונה מכל המכשירים?' : 'למחוק את התמונה?')) return;
    if (photos.length === 1) onClose(); else setSeen((photos[at + 1] ?? photos[at - 1])!.id);
    removePhoto(photo.id, everywhere);
    syncNow();
  };
  return (
    <dialog {...sheet} className="sheet photo-sheet" aria-label={`תמונות של ${recipe.title}`} style={{ '--w': photo.w, '--h': photo.h } as CSSProperties}>
      <div>
        <Large key={photo.id} photo={photo} />
        <div className="photo-about">
          {photos.length > 1 && <p className="photo-turn"><button type="button" aria-label="לתמונה הקודמת" disabled={at === 0} onClick={() => go(-1)}><Chevron up={false} /></button><span role="status">{at + 1} מתוך {photos.length}</span><button type="button" aria-label="לתמונה הבאה" disabled={at === photos.length - 1} onClick={() => go(1)}><Chevron up={false} /></button></p>}
          <p>נוספה {whenText(photo.at, Date.now())} · <Whereabouts photo={photo} /></p>
          <div className="photo-tools">
            {at > 0 && <button type="button" onClick={() => putFirst(photo.id)}>להציג ראשונה</button>}
            <button type="button" onClick={remove}>מחיקה</button>
          </div>
          <button type="button" className="sheet-close" onClick={onClose}>סגירה</button>
        </div>
      </div>
    </dialog>
  );
}
