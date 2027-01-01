import { useEffect, useMemo, useState } from 'react';
import { fitOf } from '../domain/adapt/adapt';
import { useOwnNotes } from '../kitchen/cooked';
import { useLibrary } from '../data/library';
import { servingsLabel } from '../domain/scaling';
import type { Recipe } from '../domain/recipe';
import { captionOf, contentOf, fileName, messageOf, whatsAppLink } from '../export/content';
import { drawCards, drawPdf, drawPoster } from '../export/draw';
import { isApple } from '../kitchen/appleTimer';
import { VIEWS, type View } from '../screens/useRecipeState';
import { themeStyle } from '../theme/themeStyle';
import { Copy, Paper, Photo, WhatsApp } from './icons';
import { useSheet } from './useSheet';

interface Props { recipe: Recipe; scale: number; view: View; onClose: () => void }
interface Ready { file: File; preview: string; pages: number }

/** A phone hands the file straight to WhatsApp, to a printer or to another app. A computer keeps it among the downloads. */
const canSend = (files: File[]) => matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files }));
const isTouch = () => matchMedia('(pointer: coarse)').matches;

export function ExportSheet({ recipe, scale, view: shown, onClose }: Props) {
  const [view, setView] = useState<View>(shown), mine = useOwnNotes(recipe.id);
  const noted = useMemo(() => (mine.length ? { ...recipe, notes: [...(recipe.notes ?? []), ...mine] } : recipe), [recipe, mine]);
  const [withNotes, setWithNotes] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  /** The recipe as pictures: several for a phone, or one that a computer can copy. */
  const [pictures, setPictures] = useState<File[] | null>(null);
  const [said, setSaid] = useState('');
  const { changes } = useLibrary();
  // A recipe that is still only on this device has no address that others could open.
  const from = fitOf(recipe)?.base.id, isPublished = !changes.some(c => (c.id === recipe.id || c.id === from) && c.state !== 'sent');
  // An app that has not been updated yet knows nothing of a dish without eggs, and would open it with eggs: this address it does not open at all.
  const link = isPublished ? `${location.origin}/#/${recipe.id.includes('--egg-noegg') ? 'dish/' : ''}${recipe.id}` : undefined;
  const content = useMemo(() => contentOf(noted, scale, view, withNotes), [noted, scale, view, withNotes]);
  const message = messageOf(content, link);

  // Made ahead of the press, because a phone opens its sharing window only right after one.
  useEffect(() => {
    let current = true, preview = '';
    setReady(null);
    drawPdf(recipe, content, link).then(made => {
      if (!current) return;
      preview = URL.createObjectURL(made.preview);
      setReady({ file: new File([made.file], fileName(recipe.title), { type: 'application/pdf' }), preview, pages: made.pages });
    }).catch((e: unknown) => { console.error(e); if (current) setSaid('לא הצלחתי להכין PDF. אפשר לשלוח בוואטסאפ או להעתיק.'); });
    // A window that is closed at once may still be loading its picture.
    return () => { current = false; const old = preview; if (old) setTimeout(() => URL.revokeObjectURL(old), 10_000); };
  }, [recipe, content, link]);

  useEffect(() => {
    let current = true;
    setPictures(null);
    (isTouch() ? drawCards(recipe, content) : drawPoster(recipe, content).then(p => [p])).then(made => {
      if (current) setPictures(made.map((b, k) => new File([b], fileName(made.length > 1 ? `${recipe.title} ${k + 1}` : recipe.title, b.type === 'image/png' ? 'png' : 'jpg'), { type: b.type })));
    }).catch((e: unknown) => { console.error(e); if (current) setSaid('לא הצלחתי להכין תמונה. אפשר לשלוח הודעה כתובה.'); });
    return () => { current = false; };
  }, [recipe, content]);

  const save = (file: File) => {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    // Some browsers read the file only a while later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setSaid('הקובץ נשמר בהורדות.');
  };
  const send = async (files: File[], text?: string) => {
    try { await navigator.share({ files, title: recipe.title, ...(text && { text }) }); }
    // Closing the phone's window without choosing is not a failure.
    catch (e) { if ((e as Error).name !== 'AbortError') files.forEach(save); }
  };
  /** An address cannot carry a picture into WhatsApp, so on a computer it is copied, and pasted there. */
  const paste = async (picture: File) => {
    try { await navigator.clipboard.write([new ClipboardItem({ [picture.type]: picture })]); }
    catch { save(picture); setSaid('התמונה נשמרה בהורדות. אפשר לגרור אותה לשיחה בוואטסאפ.'); return; }
    window.open(whatsAppLink(captionOf(content, link)), '_blank', 'noopener');
    setSaid('התמונה הועתקה. בוואטסאפ בוחרים שיחה ולוחצים ' + (/Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V') + '.');
  };
  const copy = () => navigator.clipboard.writeText(message).then(() => setSaid('הטקסט הועתק.'), () => setSaid('הדפדפן לא מאפשר להעתיק כאן.'));
  const sends = ready !== null && canSend([ready.file]), sendsPictures = pictures !== null && canSend(pictures);

  return (
    <dialog className="sheet export-sheet" style={themeStyle(recipe.category)} aria-labelledby="export-title" {...useSheet(onClose)}>
      <div>
        <h2 id="export-title">ייצוא</h2>
        <p className="export-amount">{[servingsLabel(recipe, scale), content.scaled].filter(Boolean).join(' · ')}</p>
        <div className="export-views" role="group" aria-label="מה לשלוח">
          {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => { setView(v.id); setSaid(''); }}>{v.label}</button>)}
        </div>
        {(noted.notes?.length ?? 0) > 0 && <label className="export-notes"><input type="checkbox" checked={withNotes} onChange={e => setWithNotes(e.target.checked)} />לצרף את ההערות שלי</label>}
        <div className="export-ways">
          <span className={`export-page ${ready ? '' : 'export-page-wait'}`} aria-hidden="true">{ready && <img src={ready.preview} alt="" />}</span>
          <div>
            <a className="export-way export-whatsapp" href={whatsAppLink(message)} target="_blank" rel="noreferrer"><WhatsApp /><span><b>וואטסאפ</b><small>הודעה כתובה</small></span></a>
            <button type="button" className="export-way export-whatsapp" disabled={!pictures} onClick={() => pictures && (sendsPictures ? void send(pictures, captionOf(content, link)) : isTouch() ? pictures.forEach(save) : void paste(pictures[0]!))}>
              <Photo /><span><b>וואטסאפ עם תמונה</b><small>{!pictures ? 'מכין…' : sendsPictures ? (pictures.length > 1 ? `${pictures.length} תמונות של המתכון` : 'תמונה של המתכון') : isTouch() ? 'לשמור את התמונות' : 'מעתיק תמונה, ושם מדביקים'}</small></span>
            </button>
            <button type="button" className="export-way" disabled={!ready} onClick={() => ready && (sends ? void send([ready.file]) : save(ready.file))}>
              <Paper /><span><b>PDF</b><small>{!ready ? 'מכין…' : `${sends ? 'לשלוח או להדפיס' : 'לשמור במחשב'}${ready.pages > 1 ? `, ${ready.pages} עמודים` : ''}`}</small></span>
            </button>
            {sends && !isApple() && <button type="button" className="export-small" onClick={() => save(ready.file)}>לשמור את ה-PDF במכשיר</button>}
            <button type="button" className="export-small" onClick={() => void copy()}><Copy />להעתיק כטקסט</button>
          </div>
        </div>
        <p className="export-said" role="status">{said}</p>
        <button type="button" className="sheet-close" onClick={onClose}>סגירה</button>
      </div>
    </dialog>
  );
}
