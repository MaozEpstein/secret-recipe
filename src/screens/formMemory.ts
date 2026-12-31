import type { Form, Problem } from '../domain/form';
import { recipeSchema, type Recipe } from '../domain/recipe';

/* What was typed is kept on the device until it is saved, so that a closed app loses nothing. */
export interface Kept {
  form: Form;
  from: Recipe | null;
  /** Set when the form was filled by an import: what to look at before saving. */
  checks?: Problem[];
}
const keptKey = (id: string | null) => `secret-recipe:form:${id ?? 'new'}`;
export const loadKept = (id: string | null): Kept | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(keptKey(id)) ?? 'null') as Kept | null;
    // Something that is not a whole form would break the screen each time it is opened.
    if (!kept || !Array.isArray(kept.form?.parts) || !Array.isArray(kept.form.steps) || typeof kept.form.title !== 'string' || !kept.form.parts.every(p => Array.isArray(p?.ingredients)) || !Array.isArray(kept.form.rules)) return null;
    return { ...kept, from: recipeSchema.safeParse(kept.from).data ?? null };
  } catch { return null; }
};
export const keep = (id: string | null, value: Kept | null): boolean => { try { if (value) localStorage.setItem(keptKey(id), JSON.stringify(value)); else localStorage.removeItem(keptKey(id)); return true; } catch { /* full or private: the form still works */ return false; } };
