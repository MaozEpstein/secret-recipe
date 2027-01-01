import { fitInto, LARGE, SMALL } from '../domain/photos';

export class Unreadable extends Error {}
export interface Shrunk { w: number; h: number; large: ArrayBuffer; small: ArrayBuffer }

/** A large one weighs no more than this, also when it is full of leaves and crumbs. */
const MOST = 700_000;

function draw(from: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Unreadable();
  pen.imageSmoothingQuality = 'high';
  // A picture with a transparent background would turn black.
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, w, h);
  pen.drawImage(from, 0, 0, w, h);
  return canvas;
}
const write = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob>((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Unreadable())), 'image/jpeg', quality));
/** An iPhone gives a web page little room for canvases, and takes it back only when it is told to. */
const free = (canvas: HTMLCanvasElement) => { canvas.width = canvas.height = 0; };

/**
 * A photo from a phone weighs many megabytes and says where it was taken. It is drawn again, smaller and standing upright,
 * so only the picture itself is left of it.
 */
export async function shrink(file: Blob): Promise<Shrunk> {
  const url = URL.createObjectURL(file), image = new Image();
  try {
    image.src = url;
    try { await image.decode(); } catch { throw new Unreadable(); }
    if (!image.naturalWidth || !image.naturalHeight) throw new Unreadable();
    const { w, h } = fitInto(image.naturalWidth, image.naturalHeight, LARGE), s = fitInto(w, h, SMALL);
    const large = draw(image, w, h), small = draw(large, s.w, s.h);
    let blob = await write(large, 0.84);
    for (const quality of [0.74, 0.62, 0.5]) if (blob.size > MOST) blob = await write(large, quality);
    const thumb = await write(small, 0.8);
    free(large); free(small);
    return { w, h, large: await blob.arrayBuffer(), small: await thumb.arrayBuffer() };
  } finally { URL.revokeObjectURL(url); }
}
