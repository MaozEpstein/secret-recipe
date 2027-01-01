import { fitOf, wantedText } from '../domain/adapt/adapt';
import { apart, isMix } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';

/** What sets a dish apart from another one with the same name in the list. */
export const besides = (r: Recipe, all: Recipe[]) => { const fit = fitOf(r); if (fit) return `מותאם: ${wantedText(fit.base, fit.wanted.picks)}`; const same = all.filter(x => x !== r && x.title === r.title); if (!same.length) return ''; const kosher = same.some(x => x.kosher !== r.kosher) ? r.kosher : ''; return [kosher, isMix(r.id) ? apart(r, same) : r.source.label].filter(Boolean).join(' · '); };
