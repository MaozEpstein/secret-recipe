/* Cooking and editing are entered from the recipe, and lead back to it. Without this the recipe would stand twice in the browser's
   history, and the phone's back button would seem to do nothing once. */

let from: string | null = null;
/** The recipe is on the screen: whatever was entered before has ended. */
export const atRecipe = () => { from = null; };
export const enterFrom = (id: string) => { from = id; };
export function returnTo(id: string) {
  const isBefore = from === id;
  from = null;
  if (isBefore) history.back(); else location.replace(`#/${id}`);
}
