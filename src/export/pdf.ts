/** A PDF file of pictures, one to a page, with places on them that open an address. Sizes are in points; a page is A4. */
export const A4 = { width: 595.28, height: 841.89 } as const;

export interface Page {
  jpeg: Uint8Array;
  width: number;
  height: number;
  /** From the top left corner. */
  links: { x: number; y: number; width: number; height: number; url: string }[];
}

/** Text in a PDF is written as UTF-16, which holds Hebrew. */
const words = (t: string) => `<FEFF${[...Array(t.length).keys()].map(k => t.charCodeAt(k).toString(16).padStart(4, '0')).join('').toUpperCase()}>`;
const n = (x: number) => String(Math.round(x * 100) / 100);

export function pdfOf(pages: Page[], title: string): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let size = 0;
  const write = (data: string | Uint8Array) => { const bytes = typeof data === 'string' ? encoder.encode(data) : new Uint8Array(data); chunks.push(bytes); size += bytes.length; };
  const object = (id: number, dictionary: string, stream?: string | Uint8Array) => {
    offsets[id] = size;
    write(`${id} 0 obj\n`);
    if (stream === undefined) write(dictionary);
    else {
      const bytes = typeof stream === 'string' ? encoder.encode(stream) : stream;
      write(`<< ${dictionary} /Length ${bytes.length} >>\nstream\n`); write(bytes); write('\nendstream');
    }
    write('\nendobj\n');
  };

  write('%PDF-1.4\n');
  // Bytes above 127 tell programs that this is not a text file.
  write(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const first = (k: number) => 4 + k * 3;
  object(1, `<< /Type /Catalog /Pages 2 0 R /Lang (he) /ViewerPreferences << /Direction /R2L /DisplayDocTitle true >> >>`);
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, k) => `${first(k)} 0 R`).join(' ')}] >>`);
  object(3, `<< /Title ${words(title)} /Creator ${words('המתכון הסודי')} >>`);
  pages.forEach((p, k) => {
    const id = first(k);
    const links = p.links.map(l => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${n(l.x)} ${n(A4.height - l.y - l.height)} ${n(l.x + l.width)} ${n(A4.height - l.y)}] /A << /S /URI /URI (${encodeURI(l.url).replace(/[()\\]/g, '\\$&')}) >> >>`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R /Annots [${links.join(' ')}] >>`);
    object(id + 1, '', `q ${A4.width} 0 0 ${A4.height} 0 0 cm /P Do Q`);
    object(id + 2, `/Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, p.jpeg);
  });
  const table = size, count = offsets.length;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) write(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
