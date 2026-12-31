import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { contentOf, fileName, messageOf, whatsAppLink } from './content';
import { A4, pdfOf } from './pdf';
import { manyOf } from '../domain/plural';

const cake = recipes.find(r => r.id === 'lemon-cake')!;

describe('the message', () => {
  it('is whole and clean for every recipe, view and amount', () => {
    for (const r of recipes) for (const view of ['items', 'short', 'detailed'] as const) for (const scale of [0.5, 1, 1.25, 3]) {
      const text = messageOf(contentOf(r, scale, view, true), 'https://example.com/#/x');
      expect(text, r.id).not.toMatch(/undefined|NaN|[{}]|\n{3}|\*\*| {2}/);
      expect(text.match(/\*/g)!.length % 2, r.id).toBe(0);
      expect(text.includes('*הכנה*')).toBe(view !== 'items');
      for (const i of r.parts.flatMap(p => p.ingredients)) expect([i.name, i.singular ?? i.name, manyOf(i.name)].some(n => text.includes(n)), `${r.id}: ${i.name}`).toBe(true);
    }
  });
  it('is at the chosen amount, and says so', () => {
    expect(messageOf(contentOf(cake, 2, 'items'))).toContain('הכמויות פי 2');
    expect(messageOf(contentOf(cake, 2, 'items'))).toContain('▪️ 4 כוסות קמח לבן');
    expect(messageOf(contentOf(cake, 1, 'items'))).not.toContain('פי ');
  });
  it('is never turned by WhatsApp into a list that is set to the left', () => {
    for (const r of recipes) for (const l of messageOf(contentOf(r, 1, 'detailed', true), 'https://example.com/#/x').split('\n')) {
      expect(l, r.id).not.toMatch(/^\s*([•\-*>]|\d+[.)])\s/);
      // The first letter with a direction decides the side of the whole line.
      if (l && !l.startsWith('http')) expect(/[A-Za-z\u05d0-\u05ea\u200f]/.exec(l.replace(/[\u2066-\u2069]/g, ''))![0], l).toMatch(/[\u05d0-\u05ea\u200f]/);
    }
  });
  it('stays within what WhatsApp was seen to take', () => { for (const r of recipes) expect(whatsAppLink(messageOf(contentOf(r, 4, 'detailed', true), `https://example.com/#/${r.id}`)).length, r.id).toBeLessThan(16_000); });
  it('has notes only when asked', () => {
    const own = { ...cake, notes: [{ id: 'n', date: '2026-12-01', text: 'פחות סוכר' }] };
    expect(messageOf(contentOf(own, 1, 'short'))).not.toContain('פחות סוכר');
    expect(messageOf(contentOf(own, 1, 'short', true))).toContain('פחות סוכר');
  });
  it('names a file that every system accepts', () => expect(fileName('עוף 1/2: "טעים"?')).toBe('עוף 12 טעים.pdf'));
});

it('the PDF points to where its objects really are', async () => {
  const page = { jpeg: new Uint8Array([255, 216, 255, 217]), width: 10, height: 14, links: [{ x: 40, y: 800, width: 90, height: 26, url: 'https://example.com/#/(x)' }] };
  const text = new TextDecoder('latin1').decode(await pdfOf([page, page], 'עוגה').arrayBuffer());
  const table = Number(/startxref\n(\d+)/.exec(text)![1]);
  expect(text.slice(table, table + 4)).toBe('xref');
  const offsets = [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].map(m => Number(m[1]));
  offsets.forEach((at, k) => expect(text.slice(at).startsWith(`${k + 1} 0 obj`)).toBe(true));
  expect(text).toContain(`[0 0 ${A4.width} ${A4.height}]`);
  expect(text).toContain('/Title <FEFF05E205D505D205D4>');
  expect(text).toContain('/URI (https://example.com/#/\\(x\\))');
});
