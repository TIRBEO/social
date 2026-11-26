"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { linkHref, linkLabel } from "@/lib/format";

/* "+N more" affordance that opens a small popover listing the extra links. */
export function ProfileLinksMore({ links }: { links: string[] }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const btn = btnRef.current;
    if (btn) {
      const r = btn.getBoundingClientRect();
      setPos({ top: r.bottom + 6, left: r.left });
    }
    const onDown = (e: MouseEvent) => {
      if (popRef.current?.contains(e.target as Node)) return;
      if (btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (links.length === 0) return null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="profile-links-more-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        +{links.length} more
      </button>
      {open && pos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popRef}
              className="profile-links-popover"
              style={{ top: pos.top, left: pos.left }}
              role="dialog"
            >
              {links.map((link) => (
                <a key={link} href={linkHref(link)} target="_blank" rel="noopener me">
                  {linkLabel(link)}
                </a>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
