/* One profile preview at a time, with a deliberate hand-off: moving from one
   name to another closes the card that is showing, and the next one waits for
   the close to finish before it appears. */

export const OPEN_EVENT = "tirbeo:hover-card-open";
export const CLOSE_EVENT = "tirbeo:hover-card-close";

/* Air left between a closing card and the next one opening. */
export const HANDOFF_DELAY = 200;

let openKey: string | null = null;

export function markCardOpen(key: string) {
  openKey = key;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: key }));
}

/* Only a card that actually held the slot announces its close, so a late or
   duplicated close from an already-closed card cannot cascade to the others. */
export function markCardClosed(key: string) {
  if (openKey !== key) return;
  openKey = null;
  window.dispatchEvent(new CustomEvent(CLOSE_EVENT, { detail: key }));
}

/* Dismiss whatever preview is showing, unless it is the caller's own. Returns
   true when a card was actually closed, so the caller can wait HANDOFF_DELAY
   before opening its own. */
export function closeOtherCard(key: string): boolean {
  if (!openKey || openKey === key) return false;
  const closing = openKey;
  openKey = null;
  window.dispatchEvent(new CustomEvent(CLOSE_EVENT, { detail: closing }));
  return true;
}
