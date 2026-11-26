import type { CSSProperties } from "react";

/**
 * The fleet's waiting mark: a ring that takes the colour of the label beside
 * it, defined once in globals.css as `.spinner` so every app draws it the same
 * way. Call sites put the words in their own element; the ring is decorative.
 */
export function Spinner({
  size = 14,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`spinner ${className}`}
      style={{ "--spinner-size": `${size}px` } as CSSProperties}
      aria-hidden="true"
    />
  );
}
