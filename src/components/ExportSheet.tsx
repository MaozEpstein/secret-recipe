import { useEffect, useMemo, useState } from 'react';
import { useLibrary } from '../data/library';
import { servingsLabel } from '../domain/scaling';
import type { Recipe } from '../domain/recipe';
import { contentOf, fileName, messageOf, whatsAppLink } from '../export/content';
import { drawPdf } from '../export/draw';
import { isApple } from '../kitchen/appleTimer';
import { VIEWS, type View } from '../screens/useRecipeState';
import { themeStyle } from '../theme/themeStyle';
import { Copy, Paper, WhatsApp } from './icons';
import { useSheet } from './useSheet';

interface Props { recipe: Recipe; scale: number; view: View; onClose: () => void }
interface Ready { file: File; preview: string; pages: number }

/** A phone hands the file straight to WhatsApp, to a printer or to another app. A computer keeps it among the downloads. */
const canSend = (file: File) => matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }));

export function ExportSheet({ recipe, scale, view: shown, onClose }: Props) {
  const [view, setView] = useState<View>(shown);
  const [withNotes, setWithNotes] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  const [said, setSaid] = useState('');
  const { changes } = useLibrary();
  // A recipe that is still only on this device has no address that others could open.
  const isPublished = !changes.some(c => c.id === recipe.id && c.state !== 'sent');
  const link = isPublished ? `${location.origin}/#/${recipe.id}` : undefined;
  const content = useMemo(() => contentOf(recipe, scale, view, withNotes), [recipe, scale, view, withNotes]);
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
    return () => { current = false; if (preview) URL.revokeObjectURL(preview); };
  }, [recipe, content, link]);

  const save = ({ file }: Ready) => {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    // Some browsers read the file only a while later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setSaid('הקובץ נשמר בהורדות.');
  };
  const send = async (r: Ready) => {
    try { await navigator.share({ files: [r.file], title: recipe.title }); }
    // Closing the phone's window without choosing is not a failure.
    catch (e) { if ((e as Error).name !== 'AbortError') save(r); }
  };
  const copy = () => navigator.clipboard.writeText(message).then(() => setSaid('הטקסט הועתק.'), () => setSaid('הדפדפן לא מאפשר להעתיק כאן.'));
  const sends = ready !== null && canSend(ready.file);

  return (
    <dialog className="sheet export-sheet" style={themeStyle(recipe.category)} aria-labelledby="export-title" {...useSheet(onClose)}>
      <div>
        <h2 id="export-title">ייצוא</h2>
        <p className="export-amount">{[servingsLabel(recipe, scale), content.scaled].filter(Boolean).join(' · ')}</p>
        <div className="export-views" role="group" aria-label="מה לשלוח">
          {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => { setView(v.id); setSaid(''); }}>{v.label}</button>)}
        </div>
        {(recipe.notes?.length ?? 0) > 0 && <label className="export-notes"><input type="checkbox" checked={withNotes} onChange={e => setWithNotes(e.target.checked)} />לצרף את ההערות שלי</label>}
        <div className="export-ways">
          <span className={`export-page ${ready ? '' : 'export-page-wait'}`} aria-hidden="true">{ready && <img src={ready.preview} alt="" />}</span>
          <div>
            <a className="export-way export-whatsapp" href={whatsAppLink(message)} target="_blank" rel="noreferrer"><WhatsApp /><span><b>וואטסאפ</b><small>הודעה עם המתכון</small></span></a>
            <button type="button" className="export-way" disabled={!ready} onClick={() => ready && (sends ? void send(ready) : save(ready))}>
              <Paper /><span><b>PDF</b><small>{!ready ? 'מכין…' : `${sends ? 'לשלוח או להדפיס' : 'לשמור במחשב'}${ready.pages > 1 ? `, ${ready.pages} עמודים` : ''}`}</small></span>
            </button>
            {sends && !isApple() && <button type="button" className="export-small" onClick={() => save(ready)}>לשמור את ה-PDF במכשיר</button>}
            <button type="button" className="export-small" onClick={() => void copy()}><Copy />להעתיק כטקסט</button>
          </div>
        </div>
        <p className="export-said" role="status">{said}</p>
        <button type="button" className="sheet-close" onClick={onClose}>סגירה</button>
      </div>
    </dialog>
  );
}
