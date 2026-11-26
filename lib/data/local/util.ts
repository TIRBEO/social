import type { Dataset } from "./schema";
import type { EdgeKey, Id, Post, Profile } from "../types";

/* Web Crypto ids — an optimistic id echoed to a future server should not be
   reproducible from the moment it was made (same reasoning as mock-source). */
export function uid(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateUsername(u: string): string | null {
  if (!USERNAME_RE.test(u)) return "3–20 characters: lowercase letters, numbers, underscores.";
  return null;
}

export function validateEmail(e: string): string | null {
  if (!EMAIL_RE.test(e.trim().toLowerCase())) return "Enter a valid email address.";
  return null;
}

export function validatePassword(p: string): string | null {
  if (p.length < 8) return "At least 8 characters.";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Include at least one letter and one number.";
  return null;
}

export const POST_MAX_CHARS = 500;
export const POST_MAX_IMAGES = 4;
export const COMMENT_MAX_CHARS = 500;

export function usernameTaken(db: Dataset, username: string, exceptId?: Id): boolean {
  const u = username.toLowerCase();
  return Object.values(db.users).some((x) => x.username.toLowerCase() === u && x.id !== exceptId);
}

export function emailTaken(db: Dataset, email: string, exceptId?: Id): boolean {
  const e = email.trim().toLowerCase();
  return Object.values(db.users).some((x) => x.email.toLowerCase() === e && x.id !== exceptId);
}

export function edge(a: Id, b: Id): EdgeKey {
  return `${a}:${b}` as EdgeKey;
}

export function isFollowing(db: Dataset, followerId: Id, followingId: Id): boolean {
  return db.follows[edge(followerId, followingId)] === true;
}

export function hasApprovedRequest(db: Dataset, followerId: Id, authorId: Id): boolean {
  const r = db.followRequests[edge(followerId, authorId)];
  return r?.status === "approved";
}

export function isBlockedEitherWay(db: Dataset, a: Id, b: Id): boolean {
  return db.blocks[edge(a, b)] === true || db.blocks[edge(b, a)] === true;
}

/* Unverified accounts are a half-state: they can sign in and browse, but the
   gate on the write path is applied where each mutation happens (see
   LocalDataSource.meId), not here — reducers stay pure of session concerns. */
export function isVerified(db: Dataset, userId: Id): boolean {
  return db.users[userId]?.verified === true;
}

/* Can `viewer` see `post`? Author always can. Followers-only/private posts
   need an approved follow edge; blocked either way hides everything;
   suspended authors are hidden. */
export function canViewerSeePost(db: Dataset, post: Post, viewerId: Id | null): boolean {
  if (post.deletedAt) return false;
  const author = db.profiles[post.authorId];
  if (!author) return false;
  const authorUser = db.users[post.authorId];
  if (authorUser?.suspendedAt) return false;
  if (viewerId === post.authorId) return true;
  if (viewerId && isBlockedEitherWay(db, viewerId, post.authorId)) return false;
  if (post.visibility === "followers" || author.isPrivate) {
    if (!viewerId) return false;
    return isFollowing(db, viewerId, post.authorId) || hasApprovedRequest(db, viewerId, post.authorId);
  }
  return true;
}

export function isMutedBy(db: Dataset, viewerId: Id, authorId: Id): boolean {
  return db.mutes[edge(viewerId, authorId)] === true;
}

/* The single source of truth for feed membership so every surface agrees. */
export function eligiblePosts(db: Dataset, viewerId: Id | null): Post[] {
  return Object.values(db.posts).filter((p) => {
    if (!canViewerSeePost(db, p, viewerId)) return false;
    if (viewerId && isMutedBy(db, viewerId, p.authorId)) return false;
    return true;
  });
}

export function byNewest(a: Post, b: Post): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

/* \p{L}\p{M}: combining marks (Devanagari matras, accents) must continue a
   tag — without \p{M}, #काठमाडौं truncates to #क. */
export function extractHashtags(text: string): string[] {
  const found = text.match(/#[\p{L}\p{M}\d_]+/gu);
  if (!found) return [];
  return [...new Set(found.map((t) => t.slice(1).toLowerCase()))];
}

export function mentionsFromText(text: string): Id[] {
  const found = text.match(/@([a-z0-9_]+)/gi);
  if (!found) return [];
  return found.map((m) => m.slice(1).toLowerCase());
}

export function profileByDisplay(p: Profile): string {
  return p.displayName;
}
