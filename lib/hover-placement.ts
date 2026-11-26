/* Shared placement for the profile hover panel: it always sits right next to
   the name that was hovered, never out in the middle of the page. Tries right,
   left, below, then above, in that order, and only clamps when nothing fits. */
export type HoverPlacement = {
  top: number;
  left: number;
};

/* Last known pointer position, so a close timer can tell the difference between
   "left the name" and "travelling across the gap toward the panel". */
const pointer = { x: -1, y: -1 };
if (typeof window !== "undefined") {
  window.addEventListener(
    "mousemove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { passive: true },
  );
}

export function pointerOverHoverPanel(pad = 18): boolean {
  if (typeof document === "undefined") return false;
  if (pointer.x < 0 && pointer.y < 0) return false;
  const card = document.querySelector<HTMLElement>(".phc-layer");
  if (!card) return false;
  const rect = card.getBoundingClientRect();
  return (
    pointer.x >= rect.left - pad &&
    pointer.x <= rect.right + pad &&
    pointer.y >= rect.top - pad &&
    pointer.y <= rect.bottom + pad
  );
}

export function placeHoverPanel(
  rect: { top: number; left: number; right: number; bottom: number },
  width: number,
  height: number,
  gap = 10,
  pad = 12,
): HoverPlacement {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxRight = vw - pad;
  const maxBottom = vh - pad;

  /* Keep the panel attached to the hovered name horizontally: start at the
     name's left edge, then pull it back only if it would cross the viewport. */
  const clampLeft = (left: number) => Math.max(pad, Math.min(left, maxRight - width));
  /* Centre side placements on the name instead of top-aligning them, then
     pull the result back inside the viewport. */
  const clampCenterTop = () =>
    Math.max(pad, Math.min(rect.top + (rect.bottom - rect.top) / 2 - height / 2, maxBottom - height));

  const fitsVertically = (top: number) => top >= pad && top + height <= maxBottom;
  const fitsHorizontally = (left: number) => left >= pad && left + width <= maxRight;

  const below: HoverPlacement = { left: clampLeft(rect.left), top: rect.bottom + gap };
  const above: HoverPlacement = { left: clampLeft(rect.left), top: rect.top - height - gap };
  const leftSpot: HoverPlacement = { left: rect.left - width - gap, top: clampCenterTop() };
  const rightSpot: HoverPlacement = { left: rect.right + gap, top: clampCenterTop() };

  /* Prefer stacking the card directly above or below the hovered name (its
     left edge stays aligned with the name), which keeps it anchored to the
     name. Fall back to side placement only when neither fits vertically. */
  const order: HoverPlacement[] = [below, above, leftSpot, rightSpot];

  /* Each candidate must fit both axes so the panel never hangs off-screen. */
  for (const spot of order) {
    if (fitsHorizontally(spot.left) && fitsVertically(spot.top)) return spot;
  }

  /* Nothing fits cleanly (e.g. a tall card on a short window): stay anchored
     to the name and clamp inside the viewport. */
  return {
    left: clampLeft(rect.left),
    top: Math.max(pad, Math.min(rect.bottom + gap, maxBottom - height)),
  };
}
