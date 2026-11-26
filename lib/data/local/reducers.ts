import type { Dataset } from "./schema";
import { DEFAULT_PREFS } from "./schema";
import { edge, emailTaken, uid, usernameTaken, validateEmail, validatePassword, validateUsername } from "./util";
import type { AppNotification, EdgeKey, Id, NotificationKind, Prefs, SessionRecord } from "../types";

/* Every mutation in LocalDataSource funnels through mutate() → a reducer
   here. Reducers are pure (structuredClone in, Dataset out) so vitest can
   exercise feed/graph rules without IndexedDB. */

export function clone<T>(v: T): T {
  return structuredClone(v);
}

export function bump(db: Dataset): void {
  db.clock += 1;
}

/* Stable key for a two-person thread (chats): sorted so both sides compute it
   identically regardless of who opened the conversation first. */
export function threadKey(a: Id, b: Id): EdgeKey {
  return ([a, b].sort().join(":")) as EdgeKey;
}

export function ensurePrefs(db: Dataset, userId: Id): Prefs {
  if (!db.prefs[userId]) db.prefs[userId] = { ...DEFAULT_PREFS };
  return db.prefs[userId];
}

export function pushNotification(
  db: Dataset,
  kind: NotificationKind,
  actorId: Id,
  targetId: Id,
  postId?: Id,
): void {
  if (actorId === targetId) return; // never notify yourself
  const prefs = ensurePrefs(db, targetId);
  const prefKey =
    kind === "like" ? "notifyLikes" :
    kind === "comment" ? "notifyComments" :
    kind === "reply" ? "notifyReplies" :
    kind === "follow" || kind === "follow_request" || kind === "follow_request_accepted" ? "notifyFollows" :
    kind === "repost" ? "notifyReposts" : "notifyMentions";
  if (!prefs[prefKey]) return;
  const at = new Date().toISOString();
  // Collapse spam: refresh the newest same actor+kind+target instead of stacking.
  const existing = db.notifications.find(
    (n) => n.kind === kind && n.actorId === actorId && n.targetId === targetId && n.postId === postId && !n.read,
  );
  if (existing) {
    existing.at = at;
    return;
  }
  const n: AppNotification = { id: uid("n"), kind, actorId, targetId, postId, read: false, at };
  db.notifications.unshift(n);
  if (db.notifications.length > 500) db.notifications.length = 500;
}

/* Full registration with validation + uniqueness, applied to a draft in
   place. Throws Error(code) strings the UI maps to messages. Hashing happens
   before this call — see LocalDataSource.register. */
export function registerUserSync(
  draft: Dataset,
  input: { email: string; username: string; displayName: string },
  passHash: string,
  salt: string,
): { userId: Id } {
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim().toLowerCase();
  if (validateEmail(email)) throw new Error("invalid_email");
  if (validateUsername(username)) throw new Error("invalid_username");
  if (usernameTaken(draft, username)) throw new Error("username_taken");
  if (emailTaken(draft, email)) throw new Error("email_taken");
  const id = uid("u");
  const now = new Date().toISOString();
  /* TEST MODE ONLY: with the shared-DB flag, an explicit opt-out
     (tirbeo.social.gate=1) keeps new accounts UNVERIFIED so the email gate
     itself stays testable across tabs; otherwise registration auto-verifies,
     because a handoff reload in another tab must never run against an
     unverified mirror. Production (no flag) always gates. */
  const testMode = typeof localStorage !== "undefined" && localStorage.getItem("tirbeo.social.shared") === "1";
  const keepGated = testMode && localStorage.getItem("tirbeo.social.gate") === "1";
  draft.users[id] = { id, email, username, passHash, salt, verified: !keepGated, role: "user", demo: false };
  draft.profiles[id] = {
    id, username, displayName: input.displayName.trim() || username, bio: "",
    avatarUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    joinedAt: now, isPrivate: false, replyPolicy: "everyone", mentionPolicy: "everyone",
    followerIds: [], followingIds: [], onboardedAt: null,
  };
  draft.outbox.unshift({
    id: uid("m"), to: email, subject: "Verify your Tirbeo email",
    body: "Confirm this address to unlock posting.", link: `app://verify/${id}`, at: now, read: false,
  });
  return { userId: id };
}

export function createSession(db: Dataset, userId: Id, label: string): { db: Dataset; session: SessionRecord } {
  const next = clone(db);
  const now = new Date().toISOString();
  const session: SessionRecord = { id: uid("s"), userId, token: uid("tok"), label, createdAt: now, lastSeenAt: now };
  next.sessions.unshift(session);
  if (next.sessions.length > 50) next.sessions.length = 50;
  bump(next);
  return { db: next, session };
}

/* Mutates `db` in place — commit hands every reducer a private clone, and
   returning a rebuilt dataset tempts callers into wholesale map replacement,
   which silently drops rows another context added since our snapshot. */
export function toggleFollowEdge(db: Dataset, meId: Id, otherId: Id): void {
  const k = edge(meId, otherId);
  if (db.follows[k]) {
    delete db.follows[k];
    db.profiles[meId].followingIds = db.profiles[meId].followingIds.filter((x) => x !== otherId);
    db.profiles[otherId].followerIds = db.profiles[otherId].followerIds.filter((x) => x !== meId);
  } else {
    db.follows[k] = true;
    if (!db.profiles[meId].followingIds.includes(otherId)) db.profiles[meId].followingIds.push(otherId);
    if (!db.profiles[otherId].followerIds.includes(meId)) db.profiles[otherId].followerIds.push(meId);
    pushNotification(db, "follow", meId, otherId);
  }
}
