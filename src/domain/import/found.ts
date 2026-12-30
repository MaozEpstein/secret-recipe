/** A recipe as it was found somewhere: its parts are told apart, and its lines are still as they were written. */
export interface Found {
  title: string;
  /** As written: "4-6 מנות". */
  servings: string;
  minutes: number | null;
  parts: Array<{ name: string; lines: string[] }>;
  steps: string[];
  /** What it is made in: "תבנית אינגליש קייק". */
  pan?: string;
}

/** Why a page could not be read. */
export type ImportProblem = 'address' | 'refused' | 'missing' | 'offline' | 'no-recipe';

/** What api/import.js answers. `text` comes from a page that shows a recipe without marking it as one. */
export type ImportReply = { found: Found } | { title: string; text: string; servings?: string; minutes?: number | null } | { problem: ImportProblem; title?: string };
