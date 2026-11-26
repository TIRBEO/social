"use client";

/* ═══ Linkify — turns #hashtags and @mentions inside post/comment text into
   real links, reusing the same Unicode-safe grammars the store indexes by.
   Plain strings come back untouched; anything odd stays plain text. ═══ */

import Link from "next/link";
import type { ReactNode } from "react";

const TOKEN = /(#[\p{L}\p{M}\d_]+|@[a-z0-9_]+)/giu;

export function linkifyText(text: string): ReactNode[] {
  if (!text) return [];
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    const token = m[0];
    if (token.startsWith("#")) {
      const tag = token.slice(1).toLowerCase();
      out.push(
        <Link key={key++} href={`/tag/${encodeURIComponent(tag)}`} className="th-link">
          {token}
        </Link>,
      );
    } else {
      const handle = token.slice(1).toLowerCase();
      out.push(
        <Link key={key++} href={`/u/${encodeURIComponent(handle)}`} className="th-link">
          {token}
        </Link>,
      );
    }
    last = i + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
