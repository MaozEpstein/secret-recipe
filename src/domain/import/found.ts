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
  /** Lines from the list of the page that were not taken, for saying so. */
  left?: string[];
  /** Lines that were taken as the names of parts only because of how they open: "קרם", "בצק". */
  headed?: string[];
  /** It was written in one breath, and the list was picked out of the sentences. */
  told?: boolean;
  /** The page goes on to another recipe, which was not taken. */
  another?: boolean;
}

/** Why a page could not be read. */
export type ImportProblem = 'address' | 'refused' | 'missing' | 'offline' | 'no-recipe';

/** What api/import.js answers. `text` is what the page shows: beside `found` to complete it, or alone when the page does not mark its recipe as one. */
export type ImportReply = { found: Found; text?: string } | { title: string; text: string; servings?: string; minutes?: number | null } | { problem: ImportProblem; title?: string };
