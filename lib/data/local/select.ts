/* Pure feed selection — the single rulebook every surface quotes.
   Unit-testable without IndexedDB: it only reads a Dataset snapshot.

   Rules (M3 acceptance):
   - deleted gone            : soft-deleted posts never surface
   - blocked excluded        : either direction hides everything
   - muted excluded          : the muter stops seeing the author
   - private respects approval: followers-only/private needs follow edge or
                                approved request; the author always sees own
   - no duplicates           : a bare repost folds into its original card
                                (it marks the original "reposted"), while a
                                quote-repost carries new text and stands alone

   Chronology note: fold the repost row INTO the original's position — the
   original is what renders, so the repost inherits its createdAt. Sorting by
   the repost's own (later) time would float an empty-looking original to the
   top of every feed.

   A bare repost is a re-share, not new content: it never renders as its own
   row — the ORIGINAL card carries the "Undo repost" state instead. Quote-
   reposts carry their own text and stand alone as rows. The raw list keeps
   repost rows so the Undo affordance can derive itself from them; rendered
   surfaces (feed tabs, timelines) use discoverFeed(). */

import type { Dataset } from "./schema";
import type { FeedTab, Post } from "../types";
import { canViewerSeePost, isBlockedEitherWay, isMutedBy } from "./util";

export type SelectOptions = { tab?: FeedTab; communityId?: string; hasMedia?: boolean };

/* The post a viewer effectively sees: for a bare repost, the ORIGINAL is what
   renders, so dedupe keys on it. Quote-reposts keep their own identity. */
function displayTarget(db: Dataset, p: Post): Post | null {
  if (p.repostOfId && !p.quotedPostId) {
    const orig = db.posts[p.repostOfId];
    if (!orig || orig.deletedAt) return null;
    return orig;
  }
  return p;
}

export function selectFeed(db: Dataset, viewerId: string | null, opts: SelectOptions = {}): Post[] {
  /* "foryou" is the retired name of today's discover tab — same pool. */
  const ring = viewerId && (opts.tab === "following")
    ? new Set([...(db.profiles[viewerId]?.followingIds ?? []), viewerId])
    : null;
  /* Repost rows fold into their originals BEFORE ordering: the original keeps
     its own slot in time. A repost of an already-listed original therefore
     adds nothing (no duplicate, no refloat). */
  const listed = new Map<string, Post>();
  for (const p of Object.values(db.posts)) {
    if (p.deletedAt) continue;
    if (viewerId && isBlockedEitherWay(db, viewerId, p.authorId)) continue;
    if (viewerId && isMutedBy(db, viewerId, p.authorId)) continue;
    /* Repost rows are visibility-gated by their author's own reach AND the
       original's — reposting something you cannot see must not smuggle it in. */
    const shown = displayTarget(db, p);
    if (!shown) continue;
    if (!canViewerSeePost(db, p, viewerId)) continue;
    if (shown !== p && !canViewerSeePost(db, shown, viewerId)) continue;
    if (ring && !ring.has(p.authorId)) continue;
    if (opts.communityId && p.communityId !== opts.communityId) continue;
    if (opts.hasMedia && !(p.mediaIds?.length ?? 0) && !p.imageUrl) continue;
    if (!listed.has(shown.id)) listed.set(shown.id, shown);
  }
  return [...listed.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** One fold rule for the whole app: a bare repost renders through its
 * original card; quote-reposts stand alone. selectFeed already folds rows
 * onto originals, so filtering raw lists uses the same predicate. */
export function isBareRepost(p: Post): boolean {
  return !!p.repostOfId && !p.quotedPostId;
}

/* What a flat list should render: originals + quote-reposts, no bare reposts. */
export function discoverFeed(db: Dataset, viewerId: string | null, opts: SelectOptions = {}): Post[] {
  return selectFeed(db, viewerId, opts).filter((p) => !isBareRepost(p));
}
