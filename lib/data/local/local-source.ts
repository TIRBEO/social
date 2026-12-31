import { importRoot, kvGet, kvPut, mediaDelete, overrideSessionUser, sessionClear, sessionGet, sessionSet, withTabLock } from "./idb";
import { getMediaUrl, processAndStore } from "./media";
import { clone, ensurePrefs, pushNotification, registerUserSync, threadKey, toggleFollowEdge } from "./reducers";
import { selectFeed } from "./select";
import { buildSeedDataset, migrate, DEMO_PASSWORD } from "./schema";
import type { Dataset } from "./schema";
import { announceRev, inTestMode, mergeDatasets, onRemoteChange, recordTombstones, resyncGraphEdges, sameDataset, stampAllRows, stampTouched } from "./sync";
import {
  byNewest,
  edge,
  eligiblePosts,
  hasApprovedRequest,
  emailTaken,
  extractHashtags,
  isBlockedEitherWay,
  isFollowing,
  mentionsFromText,
  uid,
  validateEmail,
  validatePassword,
  validateUsername,
  usernameTaken,
} from "./util";
import { verifyPassword, hashPassword, randomToken } from "@/lib/auth/crypto";
import type { DataSource } from "../source";
import type {
  AppNotification,
  AuditEntry,
  ChatMessage,
  Community,
  Comment,
  FeedTab,
  FollowRequest,
  Id,
  MailItem,
  NewPostInput,
  Page,
  Post,
  Prefs,
  Profile,
  Report,
  ReportReason,
  ReportTargetType,
  SearchResults,
  SessionRecord,
  User,
} from "../types";

const ROOT_KEY = "root";
/* Identifies this browser context in row stamps ("writer@clock"); stable for
   the life of the JS realm so cross-context ties break deterministically. */
const WRITER_ID = uid("w");
const LOCKOUT_KEY = "tirbeo.social.login.lockout";
const MAX_LOGIN_FAILS = 5;
const LOCKOUT_MS = 60_000;

/* The browser-local V1 store. One Dataset in memory, mirrored to IndexedDB
   on every mutation, announced to other tabs. */
export class LocalDataSource implements DataSource {
  private db!: Dataset;
  private currentUserId: Id | null = null;
  private initPromise: Promise<void> | null = null;
  private unwatch: (() => void) | null = null;

  /* Boot once per JS context. Freshness comes from the BroadcastChannel /
     storage-event push (reloadFromDisk) plus explicit syncs on reads and
     commits — not from re-reading disk on every init() call. */
  async init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    /* Seeding is a read-modify-write against a database another context may be
       seeding concurrently — serialize it with the same lock every commit uses. */
    await withTabLock(async () => {
      const stored = await kvGet<Dataset>(ROOT_KEY);
      if (stored && typeof stored.version === "number") {
        this.db = migrate(stored);
        stampAllRows(this.db, this.db.clock);
      } else {
        this.db = buildSeedDataset();
        // Demo accounts share one password so the login screen can sign you in as
        // them. Fixed salt → identical hashes across tabs, which keeps seeds equal.
        const demoHashes = new Map<string, string>();
        for (const u of Object.values(this.db.users)) {
          if (!u.demo) continue;
          let passHash = demoHashes.get(u.salt);
          if (!passHash) {
            passHash = await hashPassword(DEMO_PASSWORD, u.salt);
            demoHashes.set(u.salt, passHash);
          }
          u.passHash = passHash;
        }
        stampAllRows(this.db, 0);
        await this.persist();
      }
    });
    const savedUser = this.probeUserId ?? sessionGet();
    if (savedUser && this.db.users[savedUser]) this.currentUserId = savedUser;
    this.unwatch = onRemoteChange(() => {
      void this.reloadFromDisk();
    });
  }

  private async reloadFromDisk(): Promise<void> {
    /* The mirror swap takes the same lock writers hold, so a reload can never
       interleave between a commit's fold and its persist. No clock bump here:
       reads must leave MY logical clock untouched or presence comparisons
       against foreign clocks drift into false "deleted elsewhere" verdicts. */
    let changed = false;
    await withTabLock(async () => {
      const stored = await kvGet<Dataset>(ROOT_KEY);
      if (!stored) return;
      const disk = migrate(stored);
      if (sameDataset(disk, this.db)) return;
      this.db = mergeDatasets(this.db, disk);
      changed = true;
    });
    if (changed) notifySubscribers();
  }

  /* ── write path ── */

  private async commit(mutate: (draft: Dataset) => void): Promise<void> {
    await withTabLock(async () => {
      /* Read disk under the same lock that guards its writes, so the merge is
         atomic against other contexts' commits. Mutate OUR mirror first and
         fold disk into the result afterwards: stampTouched then stamps only
         rows we truly authored or changed — foreign adds keep their own
         origin@clock stamps instead of inheriting ours. Inheriting them makes
         every later fold see "my" copy causally ahead of disk and resurrect
         rows another tab hard-deleted. */
      const stored = await kvGet<Dataset>(ROOT_KEY);
      const disk = stored && typeof stored.version === "number" ? migrate(stored) : null;
      const before = clone(this.db);
      const draft = clone(this.db);
      mutate(draft);
      draft.clock = Math.max(before.clock, disk?.clock ?? 0) + 1;
      stampTouched(before, draft, WRITER_ID);
      recordTombstones(before, draft, WRITER_ID);
      if (disk) this.db = mergeDatasets(draft, disk);
      else this.db = draft;
      await this.persist();
    });
    notifySubscribers();
  }

  /* Plain write: callers hold the tab lock (commit) or seed at boot. Commit
     folds disk AFTER mutating inside the same lock, so what we write already
     contains every disk fact we have observed plus my fresh edit. */
  private async persist(): Promise<void> {
    try {
      await kvPut(ROOT_KEY, this.db);
      announceRev(this.db.clock);
    } catch (e) {
      if (isQuotaError(e)) throw new Error("storage_full");
      throw e;
    }
  }

  onChange(cb: () => void): () => void {
    subscribers.add(cb);
    return () => subscribers.delete(cb);
  }

  setCurrentUser(userId: Id): void {
    /* TEST MODE ONLY (shared-DB flag): a probe-driven identity handoff owns this
       realm until logout — provider load effects must not snap it back to the
       sessionStorage value another tab's login left there. Production never
       calls setActingUserForTests, so this branch is always false. */
    if (this.probeUserId !== null) {
      this.currentUserId = this.probeUserId;
      return;
    }
    this.currentUserId = userId;
    sessionSet(userId);
  }

  /* TEST MODE ONLY (shared-DB flag): pin this realm's acting user to the probe-
     handed account for its lifetime (until logout). Other tabs are untouched. */
  private probeUserId: Id | null = null;

  setActingUserForTests(userId: Id): void {
    try {
      if (localStorage.getItem("tirbeo.social.shared") !== "1") return;
    } catch {
      return;
    }
    this.probeUserId = userId;
    this.currentUserId = userId;
    overrideSessionUser(userId);
  }



  private meId(): Id {
    if (!this.currentUserId) throw new Error("not_signed_in");
    return this.currentUserId;
  }

  /* Like `meId`, but refuses writes from an account whose email is still
     unconfirmed — the M1 gate. Browsing stays open so the banner is reachable. */
  private verifiedMeId(): Id {
    const id = this.meId();
    if (!this.isCurrentUserVerified()) throw new Error("email_not_verified");
    return id;
  }

  /* Full-dataset snapshot for the cross-partition bridge (tests, future
     device sync). Not the user-facing JSON export — that is privacy-scoped. */
  async rawDataset(): Promise<string> {
    await this.init();
    return JSON.stringify(this.db);
  }

  /* The local store's moderation role — u_you seeds as admin. */
  isAdminUser(): boolean {
    return this.currentUserId !== null && this.db.users[this.currentUserId]?.role === "admin";
  }

  isCurrentUserVerified(): boolean {
    if (!this.currentUserId) return false;
    // Seeded demo accounts (incl. the root "you") carry no password until the
    // first boot hashes one in; they are pre-verified and never see the gate.
    const u = this.db.users[this.currentUserId];
    return u?.verified === true || u?.demo === true;
  }

  /* Cheap authoritative re-check for the verify banner: pull the acting
     user's row from disk without disturbing anything else in the mirror. */
  async refreshCurrentUserFlag(): Promise<void> {
    if (!this.currentUserId) return;
    const stored = await kvGet<Dataset>(ROOT_KEY);
    const fresh = stored?.users?.[this.currentUserId];
    if (fresh && this.db.users[this.currentUserId]?.verified !== fresh.verified) {
      this.db.users[this.currentUserId] = structuredClone(fresh);
      notifySubscribers();
    }
  }

  /* Who may @-mention `targetId`? everyone | followers (of the author) |
     none. Enforced where the mention happens — reducers stay pure of it. */
  private mentionAllowed(db: Dataset, targetId: Id, actorId: Id): boolean {
    const p = db.profiles[targetId];
    if (!p) return false;
    if (actorId === targetId) return true;
    if (p.mentionPolicy === "everyone") return true;
    if (p.mentionPolicy === "nobody") return false;
    return isFollowing(db, actorId, targetId) || hasApprovedRequest(db, actorId, targetId);
  }

  /* Authoritative profile for graph decisions (e.g. private → request flow). */
  private async profileFresh(id: Id): Promise<Profile> {
    await this.syncFromDisk();
    const p = this.db.profiles[id];
    if (!p) throw new Error("no_such_profile");
    return p;
  }

  private user(id: Id): User {
    const u = this.db.users[id];
    if (!u) throw new Error("no_such_user");
    return u;
  }

  private profile(id: Id): Profile {
    const p = this.db.profiles[id];
    if (!p) throw new Error("no_such_profile");
    return p;
  }

  /* ── boot / identity ── */

  async getSessionUser(): Promise<Profile> {
    await this.init();
    await this.syncFromDisk();
    return clone(this.profile(this.meId()));
  }

  /* ── auth ── */

  private checkLockout(): void {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return;
    const until = Number(raw);
    if (until > Date.now()) throw new Error("locked_out");
    localStorage.removeItem(LOCKOUT_KEY);
  }

  private noteLoginFail(): void {
    const key = "tirbeo.social.login.fails";
    const n = Number(localStorage.getItem(key) ?? "0") + 1;
    localStorage.setItem(key, String(n));
    if (n >= MAX_LOGIN_FAILS) {
      localStorage.setItem(LOCKOUT_KEY, String(Date.now() + LOCKOUT_MS));
      localStorage.setItem(key, "0");
    }
  }

  private clearLoginFails(): void {
    localStorage.removeItem("tirbeo.social.login.fails");
    localStorage.removeItem(LOCKOUT_KEY);
  }

  async register(input: { email: string; username: string; displayName: string; password: string }) {
    await this.init();
    /* Fold disk BEFORE hashing/validating so another context's registrations
       are visible to the uniqueness checks; commit re-folds under the write
       lock for the final word. */
    await this.syncFromDisk();
    const salt = randomToken(8);
    const passHash = await hashPassword(input.password, salt);
    let userId = "";
    let session!: SessionRecord;
    await this.commit((draft) => {
      /* Mutate the folded draft in place — replacing whole maps would discard
         rows another context added after our snapshot was taken. */
      const created = registerUserSync(draft, input, passHash, salt);
      userId = created.userId;
      const now = new Date().toISOString();
      session = { id: uid("s"), userId, token: uid("tok"), label: "This browser", createdAt: now, lastSeenAt: now };
      draft.sessions.unshift(session);
      if (draft.sessions.length > 50) draft.sessions.length = 50;
    });
    this.setCurrentUser(userId);
    return { user: { id: userId, username: input.username.toLowerCase(), email: input.email }, session };
  }

  /* Cross-partition bridge (tests): adopt another world's dataset while
     keeping MY acting user, my profile edits, and my session rows — an import
     must never sign me in as someone else or drop my login. Merges INTO my
     live mirror rather than overwriting it: rows I wrote after their snapshot
     carry a newer clock and win changed keys; their adds land; ties break to
     disk (theirs) for presence so concurrent registrations both survive. */
  async importDatasetPreservingSelf(json: string): Promise<void> {
    const parsed = JSON.parse(json) as Dataset;
    const incoming = migrate(parsed);
    stampAllRows(incoming, incoming.clock);
    await withTabLock(async () => {
      const before = this.db;
      const base = mergeDatasets(incoming, before);
      const meId = this.currentUserId;
      if (meId && before.users[meId]) base.users[meId] = structuredClone(before.users[meId]);
      if (meId && before.profiles[meId]) base.profiles[meId] = structuredClone(before.profiles[meId]);
      base.sessions = [
        ...structuredClone(before.sessions.filter((x) => x.userId === meId)),
        ...base.sessions.filter((x) => x.userId !== meId),
      ];
      base.clock = Math.max(before.clock, incoming.clock) + 1;
      this.db = resyncGraphEdges(base);
      await importRoot(this.db);
      announceRev(this.db.clock);
    });
    notifySubscribers();
  }

  async login(identifier: string, password: string) {
    await this.init();
    this.checkLockout();
    const id = identifier.trim().toLowerCase();
    const user = Object.values(this.db.users).find(
      (u) => u.username.toLowerCase() === id || u.email.toLowerCase() === id,
    );
    const ok = user ? await verifyPassword(password, user.salt, user.passHash) : false;
    if (!user || !ok) {
      this.noteLoginFail();
      throw new Error("bad_credentials");
    }
    if (user.deactivatedAt) throw new Error("account_deactivated");
    if (user.suspendedAt) throw new Error("account_suspended");
    this.clearLoginFails();
    const now = new Date().toISOString();
    const session: SessionRecord = { id: uid("s"), userId: user.id, token: uid("tok"), label: "This browser", createdAt: now, lastSeenAt: now };
    await this.commit((draft) => {
      draft.sessions.unshift(session);
      if (draft.sessions.length > 50) draft.sessions.length = 50;
    });
    this.setCurrentUser(user.id);
    return { user: { id: user.id, username: user.username, email: user.email }, session };
  }

  async logout(sessionId?: Id): Promise<void> {
    await this.init();
    const sid = sessionId ?? this.db.sessions.find((s) => s.userId === this.currentUserId)?.id;
    await this.commit((draft) => {
      draft.sessions = draft.sessions.filter((s) => s.id !== sid);
    });
    this.currentUserId = null;
    this.probeUserId = null;
    sessionClear();
  }

  async listSessions(): Promise<SessionRecord[]> {
    await this.init();
    await this.syncFromDisk();
    return clone(this.db.sessions.filter((s) => s.userId === this.currentUserId));
  }

  async revokeSession(sessionId: Id): Promise<void> {
    await this.commit((draft) => {
      draft.sessions = draft.sessions.filter((s) => s.id !== sessionId);
    });
  }

  async requestEmailVerification(userId?: Id): Promise<void> {
    await this.init();
    const id = userId ?? this.meId();
    await this.commit((draft) => {
      draft.outbox.unshift({
        id: uid("m"),
        to: draft.users[id].email,
        subject: "Verify your Tirbeo email",
        body: "Confirm this address to unlock posting.",
        link: `app://verify/${id}`,
        at: new Date().toISOString(),
        read: false,
      });
    });
  }

  async verifyEmail(token: string): Promise<{ ok: boolean; error?: string }> {
    await this.init();
    const userId = token.startsWith("app://verify/") ? token.slice("app://verify/".length) : token;
    const user = this.db.users[userId];
    if (!user) return { ok: false, error: "invalid_token" };
    if (!user.verified) {
      await this.commit((draft) => {
        draft.users[userId].verified = true;
        draft.outbox = draft.outbox.filter((m) => m.link !== `app://verify/${userId}`);
      });
    }
    return { ok: true };
  }

  async requestPasswordReset(email: string): Promise<void> {
    await this.init();
    const user = Object.values(this.db.users).find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    // Generic on purpose: never confirm whether an address exists.
    await this.commit((draft) => {
      if (user) {
        const token = uid("rst");
        draft.outbox.unshift({
          id: uid("m"), to: user.email, subject: "Reset your Tirbeo password",
          body: "Open this link to choose a new password. It expires after one use.",
          link: `app://reset/${token}/${user.id}`, at: new Date().toISOString(), read: false,
        });
      }
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
    await this.init();
    const mail = this.db.outbox.find((m) => m.link === token);
    const match = mail?.link?.match(/^app:\/\/reset\/([^/]+)\/(.+)$/);
    if (!mail || !match) return { ok: false, error: "invalid_token" };
    const [, , userId] = match;
    const user = this.db.users[userId];
    if (!user) return { ok: false, error: "invalid_token" };
    if (validatePassword(newPassword)) return { ok: false, error: "weak_password" };
    const salt = randomToken(8);
    const hash = await hashPassword(newPassword, salt);
    await this.commit((draft) => {
      draft.users[userId].passHash = hash;
      draft.users[userId].salt = salt;
      draft.outbox = draft.outbox.filter((m) => m.id !== mail.id); // single-use
    });
    return { ok: true };
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
    await this.init();
    const user = this.user(this.meId());
    if (!(await verifyPassword(oldPassword, user.salt, user.passHash))) return { ok: false, error: "bad_password" };
    if (validatePassword(newPassword)) return { ok: false, error: "weak_password" };
    const salt = randomToken(8);
    const hash = await hashPassword(newPassword, salt);
    await this.commit((draft) => {
      draft.users[user.id].passHash = hash;
      draft.users[user.id].salt = salt;
    });
    return { ok: true };
  }

  async changeEmail(newEmail: string, password: string): Promise<{ ok: boolean; error?: string }> {
    await this.init();
    const user = this.user(this.meId());
    if (!(await verifyPassword(password, user.salt, user.passHash))) return { ok: false, error: "bad_password" };
    const email = newEmail.trim().toLowerCase();
    if (validateEmail(email)) return { ok: false, error: "invalid_email" };
    if (emailTaken(this.db, email, user.id)) return { ok: false, error: "email_taken" };
    await this.commit((draft) => {
      draft.users[user.id].email = email;
      draft.users[user.id].verified = false;
      draft.outbox.unshift({
        id: uid("m"), to: email, subject: "Confirm your new email",
        body: "Verify this address to keep full access.", link: `app://verify/${user.id}`,
        at: new Date().toISOString(), read: false,
      });
    });
    return { ok: true };
  }

  async outbox(): Promise<MailItem[]> {
    await this.init();
    await this.syncFromDisk();
    return clone(this.db.outbox);
  }

  async markMailRead(id: Id): Promise<void> {
    await this.commit((draft) => {
      const m = draft.outbox.find((x) => x.id === id);
      if (m) m.read = true;
    });
  }

  /* ── profiles & graph ── */

  /* Reads must not serve a stale mirror: another browser context may have
     written since our last sync. Pull disk (reader order — disk wins) before
     queries that pages render directly. */
  private async syncFromDisk(): Promise<void> {
    await withTabLock(async () => {
      const stored = await kvGet<Dataset>(ROOT_KEY);
      if (!stored) return;
      const disk = migrate(stored);
      if (sameDataset(disk, this.db)) return;
      /* Per-row stamps decide adds/deletes/edits honestly at any clock
         relation. Sessions stay whole in the mirror — scoping happens at
         query time; a filtered mirror would delete other users' sessions on
         our next persist. */
      this.db = mergeDatasets(this.db, disk);
    });
  }

  async getProfileByUsername(username: string): Promise<Profile | null> {
    await this.init();
    await this.syncFromDisk();
    const u = username.toLowerCase();
    const found = Object.values(this.db.profiles).find((p) => p.username.toLowerCase() === u);
    return found ? clone(found) : null;
  }

  async getProfileById(id: Id): Promise<Profile | null> {
    await this.init();
    await this.syncFromDisk();
    const found = this.db.profiles[id];
    return found ? clone(found) : null;
  }

  async updateProfile(patch: Partial<Pick<Profile, "displayName" | "bio" | "location" | "website" | "avatarMediaId" | "isPrivate" | "replyPolicy" | "mentionPolicy" | "onboardedAt">>): Promise<Profile> {
    const id = this.meId();
    await this.commit((draft) => {
      Object.assign(draft.profiles[id], patch);
    });
    return clone(this.profile(id));
  }

  async checkUsername(username: string): Promise<{ available: boolean }> {
    await this.init();
    await this.syncFromDisk();
    const clean = username.trim().toLowerCase();
    return { available: !validateUsername(clean) && !usernameTaken(this.db, clean, this.currentUserId ?? undefined) };
  }

  async uploadMedia(blob: Blob): Promise<Id> {
    await this.init();
    return processAndStore(blob as File);
  }

  async getMediaUrl(mediaId: Id): Promise<string> {
    return getMediaUrl(mediaId);
  }

  async listFollowers(userId: Id): Promise<Profile[]> {
    await this.init();
    await this.syncFromDisk();
    return clone(this.profile(userId).followerIds.map((id) => this.db.profiles[id]).filter(Boolean));
  }

  async listFollowing(userId: Id): Promise<Profile[]> {
    await this.init();
    await this.syncFromDisk();
    return clone(this.profile(userId).followingIds.map((id) => this.db.profiles[id]).filter(Boolean));
  }

  async toggleFollow(userId: Id): Promise<Profile> {
    const meId = this.verifiedMeId();
    const target = await this.profileFresh(userId);
    if (target.isPrivate && !isFollowing(this.db, meId, userId)) {
      await this.sendFollowRequest(userId);
      return clone(target);
    }
    await this.commit((draft) => {
      toggleFollowEdge(draft, meId, userId);
    });
    return clone(this.profile(userId));
  }

  async sendFollowRequest(userId: Id): Promise<void> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      const k = edge(meId, userId);
      if (draft.followRequests[k]?.status === "pending") return;
      draft.followRequests[k] = { key: k, fromId: meId, toId: userId, status: "pending", at: new Date().toISOString() };
      pushNotification(draft, "follow_request", meId, userId);
    });
  }

  async cancelFollowRequest(userId: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      delete draft.followRequests[edge(meId, userId)];
    });
  }

  async respondFollowRequest(fromId: Id, accept: boolean): Promise<void> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      const k = edge(fromId, meId);
      const req = draft.followRequests[k];
      if (!req || req.status !== "pending") return;
      if (accept) {
        req.status = "approved";
        draft.follows[k] = true;
        pushNotification(draft, "follow", fromId, meId);
        if (!draft.profiles[meId].followerIds.includes(fromId)) draft.profiles[meId].followerIds.push(fromId);
        if (!draft.profiles[fromId].followingIds.includes(meId)) draft.profiles[fromId].followingIds.push(meId);
        pushNotification(draft, "follow_request_accepted", meId, fromId);
      } else {
        delete draft.followRequests[k];
      }
    });
  }

  async listIncomingRequests(): Promise<FollowRequest[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    return clone(Object.values(this.db.followRequests).filter((r) => r.toId === meId && r.status === "pending"));
  }

  async listOutgoingRequests(): Promise<FollowRequest[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    return clone(Object.values(this.db.followRequests).filter((r) => r.fromId === meId && r.status === "pending"));
  }

  async block(userId: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      draft.blocks[edge(meId, userId)] = true;
      // Blocking severs follow edges both directions.
      for (const [a, b] of [[meId, userId], [userId, meId]] as const) {
        const k = edge(a, b);
        delete draft.follows[k];
        delete draft.followRequests[k];
        draft.profiles[a].followingIds = draft.profiles[a].followingIds.filter((x) => x !== b);
        draft.profiles[b].followerIds = draft.profiles[b].followerIds.filter((x) => x !== a);
      }
    });
  }

  async unblock(userId: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      delete draft.blocks[edge(meId, userId)];
    });
  }

  async mute(userId: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      draft.mutes[edge(meId, userId)] = true;
    });
  }

  async unmute(userId: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      delete draft.mutes[edge(meId, userId)];
    });
  }

  async listBlocked(): Promise<Profile[]> {
    await this.init();
    const meId = this.meId();
    return clone(
      Object.keys(this.db.blocks)
        .filter((k) => k.startsWith(`${meId}:`))
        .map((k) => this.db.profiles[k.split(":")[1]])
        .filter(Boolean),
    );
  }

  async listMuted(): Promise<Profile[]> {
    await this.init();
    const meId = this.meId();
    return clone(
      Object.keys(this.db.mutes)
        .filter((k) => k.startsWith(`${meId}:`))
        .map((k) => this.db.profiles[k.split(":")[1]])
        .filter(Boolean),
    );
  }

  async report(input: { targetType: ReportTargetType; targetId: Id; reason: ReportReason; details?: string }): Promise<void> {
    const reporterId = this.verifiedMeId();
    await this.commit((draft) => {
      draft.reports.unshift({ id: uid("r"), reporterId, status: "open", at: new Date().toISOString(), ...input });
    });
  }

  /* ── content ── */

  /* `limit` is capped at 100: callers asking for "everything" (500) get pages
     walked via nextCursor instead of one giant render. */
  private static readonly FEED_MAX_PAGE = 100;

  async listFeed(tab: FeedTab, cursor?: string, limit = 20): Promise<Page<Post>> {
    await this.init();
    await this.syncFromDisk();
    const pool = selectFeed(this.db, this.currentUserId, { tab });
    const size = Math.max(1, Math.min(limit, LocalDataSource.FEED_MAX_PAGE));
    const start = cursor ? pool.findIndex((p) => p.id === cursor) + 1 : 0;
    const items = pool.slice(start, start + size);
    const next = start + items.length < pool.length ? items[items.length - 1].id : undefined;
    return { items: clone(items), nextCursor: next };
  }

  async getPost(postId: Id): Promise<Post | null> {
    await this.init();
    await this.syncFromDisk();
    const p = this.db.posts[postId];
    if (!p || !eligiblePosts(this.db, this.currentUserId).some((x) => x.id === postId)) return null;
    return clone(p);
  }

  async createPost(input: NewPostInput): Promise<Post> {
    const authorId = this.verifiedMeId();
    const text = input.text.trim();
    if (!text && (input.mediaIds ?? []).length === 0) throw new Error("empty_post");
    if ((input.mediaIds ?? []).length > 4) throw new Error("too_many_images");
    const post: Post = {
      id: uid("p"),
      authorId,
      text,
      imageUrl: input.imageUrl,
      mediaIds: input.mediaIds ?? [],
      createdAt: new Date().toISOString(),
    communityId: input.communityId,
      visibility: input.visibility ?? (this.profile(authorId).isPrivate ? "followers" : "public"),
      likeUserIds: [],
      commentIds: [],
      inReplyToId: input.inReplyToId,
    };
    if (input.communityId && !this.db.communityMembers[edge(authorId, input.communityId)]) {
      throw new Error("not_a_member");
    }
    await this.commit((draft) => {
      draft.posts[post.id] = post;
      for (const handle of mentionsFromText(text)) {
        const mentioned = Object.values(draft.users).find((u) => u.username.toLowerCase() === handle.toLowerCase());
        if (!mentioned) continue;
        if (this.mentionAllowed(draft, mentioned.id, authorId)) {
          pushNotification(draft, "mention", authorId, mentioned.id, post.id);
        }
      }
    });
    return clone(post);
  }

  async editPost(postId: Id, text: string): Promise<Post> {
    const meId = this.verifiedMeId();
    if (!text.trim()) throw new Error("empty_post");
    await this.commit((draft) => {
      const p = draft.posts[postId];
      if (!p || p.authorId !== meId) throw new Error("forbidden");
      p.text = text.trim();
      p.editedAt = new Date().toISOString();
    });
    return clone(this.db.posts[postId]);
  }

  async deletePost(postId: Id): Promise<void> {
    const meId = this.verifiedMeId();
    let mediaIds: Id[] = [];
    await this.commit((draft) => {
      const p = draft.posts[postId];
      if (!p || (p.authorId !== meId && draft.users[meId].role !== "admin")) throw new Error("forbidden");
      p.deletedAt = new Date().toISOString();
      mediaIds = [...p.mediaIds];
    });
    for (const id of mediaIds) await mediaDelete(id).catch(() => undefined);
  }

  async repost(postId: Id, quoteText?: string): Promise<Post> {
    const meId = this.verifiedMeId();
    const original = this.db.posts[postId];
    if (!original || original.deletedAt) throw new Error("not_found");
    if (!eligiblePosts(this.db, meId).some((p) => p.id === postId)) throw new Error("forbidden");
    const existing = Object.values(this.db.posts).find((p) => p.authorId === meId && p.repostOfId === postId && !p.deletedAt);
    if (existing && !quoteText) return clone(existing);
    const rp: Post = {
      id: uid("p"), authorId: meId, text: quoteText?.trim() ?? "", mediaIds: [],
      likeUserIds: [], commentIds: [],
      createdAt: new Date().toISOString(),
      /* A repost mirrors its original's reach: reposting from a private feed
         must not leak the post as public. */
      visibility: this.db.posts[postId]?.visibility ?? (this.profile(meId).isPrivate ? "followers" : "public"),
      repostOfId: postId, quotedPostId: quoteText ? postId : undefined,
    };
    await this.commit((draft) => {
      draft.posts[rp.id] = rp;
      pushNotification(draft, "repost", meId, original.authorId, postId);
    });
    return clone(rp);
  }

  async hasRepostOf(postId: Id, userId?: Id): Promise<Id | null> {
    await this.init();
    const meId = userId ?? this.currentUserId;
    if (!meId) return null;
    const hit = Object.values(this.db.posts).find(
      (p) => p.authorId === meId && p.repostOfId === postId && !p.deletedAt,
    );
    return hit?.id ?? null;
  }

  async undoRepost(repostId: Id): Promise<void> {
    const meId = this.verifiedMeId();
    let mediaIds: Id[] = [];
    await this.commit((draft) => {
      const p = draft.posts[repostId];
      if (!p || p.authorId !== meId) throw new Error("forbidden");
      p.deletedAt = new Date().toISOString();
      mediaIds = [...p.mediaIds];
    });
    for (const id of mediaIds) await mediaDelete(id).catch(() => undefined);
  }

  async toggleLike(postId: Id): Promise<Post> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      const p = draft.posts[postId];
      if (!p || p.deletedAt) throw new Error("not_found");
      const k = edge(postId, meId);
      if (draft.likes[k]) {
        delete draft.likes[k];
        p.likeUserIds = p.likeUserIds.filter((x) => x !== meId);
      } else {
        draft.likes[k] = true;
        p.likeUserIds.push(meId);
        pushNotification(draft, "like", meId, p.authorId, postId);
      }
    });
    return clone(this.db.posts[postId]);
  }

  async listComments(postId: Id): Promise<Comment[]> {
    await this.init();
    await this.syncFromDisk();
    return clone(
      Object.values(this.db.comments)
        .filter((c) => c.postId === postId && !c.deletedAt)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    );
  }

  async addComment(postId: Id, text: string, parentId?: Id): Promise<Comment> {
    const authorId = this.verifiedMeId();
    const trimmed = text.trim();
    let created!: Comment;
    await this.commit((draft) => {
      const p = draft.posts[postId];
      if (!p || p.deletedAt) throw new Error("not_found");
      const author = draft.profiles[p.authorId];
      const policy = author.replyPolicy;
      if (policy === "mentioned" && !mentionsFromText(trimmed).some((h) => h === author.username.toLowerCase())) {
        throw new Error("reply_not_allowed");
      }
      if (policy === "followers" && authorId !== p.authorId && !isFollowing(draft, authorId, p.authorId)) {
        throw new Error("reply_not_allowed");
      }
      created = { id: uid("c"), postId, authorId, text: trimmed, createdAt: new Date().toISOString(), parentId };
      draft.comments[created.id] = created;
      p.commentIds.push(created.id);
      if (parentId) {
        const parent = draft.comments[parentId];
        if (parent) pushNotification(draft, "reply", authorId, parent.authorId, postId);
      } else {
        pushNotification(draft, "comment", authorId, p.authorId, postId);
      for (const handle of mentionsFromText(trimmed)) {
        const mentioned = Object.values(draft.users).find((u) => u.username.toLowerCase() === handle.toLowerCase());
        if (mentioned && mentioned.id !== authorId && this.mentionAllowed(draft, mentioned.id, authorId)) {
          pushNotification(draft, "mention", authorId, mentioned.id, postId);
        }
      }
      }
    });
    return clone(created);
  }

  async toggleCommentLike(commentId: Id): Promise<Comment> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      const c = draft.comments[commentId];
      if (!c || c.deletedAt) throw new Error("not_found");
      c.likeUserIds ??= [];
      const had = c.likeUserIds.includes(meId);
      c.likeUserIds = had ? c.likeUserIds.filter((x) => x !== meId) : [...c.likeUserIds, meId];
      if (!had && c.authorId !== meId) pushNotification(draft, "like", meId, c.authorId, c.postId);
    });
    return clone(this.db.comments[commentId]);
  }

  async editComment(commentId: Id, text: string): Promise<Comment> {
    const meId = this.verifiedMeId();
    const trimmed = text.trim();
    if (!trimmed) throw new Error("empty_comment");
    await this.commit((draft) => {
      const c = draft.comments[commentId];
      if (!c || c.deletedAt) throw new Error("not_found");
      if (c.authorId !== meId) throw new Error("forbidden");
      c.text = trimmed.slice(0, 500);
      c.editedAt = new Date().toISOString();
    });
    return clone(this.db.comments[commentId]);
  }

  async deleteComment(commentId: Id): Promise<void> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      const c = draft.comments[commentId];
      if (!c || (c.authorId !== meId && draft.users[meId].role !== "admin")) throw new Error("forbidden");
      c.deletedAt = new Date().toISOString();
    });
  }

  async toggleBookmark(postId: Id): Promise<boolean> {
    const meId = this.verifiedMeId();
    let on = false;
    await this.commit((draft) => {
      const k = edge(meId, postId);
      if (draft.bookmarks[k]) delete draft.bookmarks[k];
      else {
        draft.bookmarks[k] = true;
        on = true;
      }
    });
    return on;
  }

  async listBookmarks(): Promise<Post[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    return clone(
      Object.values(this.db.posts)
        .filter((p) => !p.deletedAt && this.db.bookmarks[edge(meId, p.id)])
        .sort(byNewest),
    );
  }

  async getProfilePosts(username: string): Promise<Post[]> {
    await this.init();
    const profile = await this.getProfileByUsername(username);
    if (!profile) return [];
    return clone(
      eligiblePosts(this.db, this.currentUserId)
        .filter((p) => p.authorId === profile.id && !p.repostOfId && !p.inReplyToId)
        .sort(byNewest),
    );
  }

  async getProfileReplies(username: string): Promise<Post[]> {
    await this.init();
    const profile = await this.getProfileByUsername(username);
    if (!profile) return [];
    return clone(eligiblePosts(this.db, this.currentUserId).filter((p) => p.authorId === profile.id && p.inReplyToId).sort(byNewest));
  }

  async getProfileReposts(username: string): Promise<Post[]> {
    await this.init();
    const profile = await this.getProfileByUsername(username);
    if (!profile) return [];
    return clone(eligiblePosts(this.db, this.currentUserId).filter((p) => p.authorId === profile.id && p.repostOfId).sort(byNewest));
  }

  async getProfileLikes(username: string): Promise<Post[]> {
    await this.init();
    const profile = await this.getProfileByUsername(username);
    if (!profile) return [];
    if (this.currentUserId !== profile.id) return []; // likes are owner-private
    return clone(Object.values(this.db.posts).filter((p) => p.likeUserIds.includes(profile.id)).sort(byNewest));
  }

  /* ── discovery ── */

  async search(q: string): Promise<SearchResults> {
    await this.init();
    await this.syncFromDisk();
    const term = q.trim().toLowerCase();
    if (!term) return { people: [], posts: [], hashtags: [] };
    const people = Object.values(this.db.profiles).filter(
      (p) => p.username.toLowerCase().includes(term.replace(/^@/, "")) || p.displayName.toLowerCase().includes(term),
    );
    const posts = eligiblePosts(this.db, this.currentUserId).filter((p) => p.text.toLowerCase().includes(term)).sort(byNewest).slice(0, 50);
    const counts = new Map<string, number>();
    for (const p of eligiblePosts(this.db, this.currentUserId)) {
      for (const tag of extractHashtags(p.text)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    const hashtags = [...counts.entries()]
      .filter(([tag]) => tag.includes(term.replace(/^#/, "")))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([tag, count]) => ({ tag, count }));
    return { people: clone(people.slice(0, 20)), posts: clone(posts), hashtags };
  }

  async trendingHashtags(limit = 10): Promise<{ tag: string; count: number }[]> {
    await this.init();
    await this.syncFromDisk();
    const counts = new Map<string, number>();
    for (const p of eligiblePosts(this.db, this.currentUserId)) {
      for (const tag of extractHashtags(p.text)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([tag, count]) => ({ tag, count }));
  }

  async listSuggestions(): Promise<Profile[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.currentUserId;
    if (!meId) return [];
    const following = new Set(this.profile(meId).followingIds);
    const requested = new Set(
      Object.values(this.db.followRequests).map((r) => r.toId),
    );
    return clone(
      Object.values(this.db.profiles)
        .filter((p) => p.id !== meId && !following.has(p.id) && !isBlockedEitherWay(this.db, meId, p.id))
        /* Rules: people you already asked to follow sink below strangers;
           private accounts sink behind public ones (the handshake is work);
           within that, follower count decides. */
        .sort((a, b) => {
          const askedA = requested.has(a.id) ? 1 : 0;
          const askedB = requested.has(b.id) ? 1 : 0;
          if (askedA !== askedB) return askedA - askedB;
          const privA = a.isPrivate ? 1 : 0;
          const privB = b.isPrivate ? 1 : 0;
          if (privA !== privB) return privA - privB;
          return b.followerIds.length - a.followerIds.length;
        }),
    );
  }

  /* ── V1.1: chats, communities, reels ──
     Conversations are local-only DMs between two accounts in THIS browser's
     store — the seam is deliberately shaped like a future socket/API surface
     (apps/realtime's hub can serve the same contract unchanged). */

  listConversations(): Promise<{ peerId: Id; lastText: string; lastAt: string; unread: number }[]> {
    return this.readConversations();
  }

  private async readConversations(): Promise<{ peerId: Id; lastText: string; lastAt: string; unread: number }[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    const byPeer = new Map<Id, { peerId: Id; lastText: string; lastAt: string; unread: number }>();
    for (const m of this.db.chatMessages) {
      const peer = m.senderId === meId ? m.thread.split(":").find((x) => x !== meId) : m.senderId;
      if (!peer || !this.db.profiles[peer]) continue;
      const cur = byPeer.get(peer);
      const unread = m.senderId !== meId && !m.readBy.includes(meId) ? 1 : 0;
      if (!cur || Date.parse(m.at) > Date.parse(cur.lastAt)) {
        byPeer.set(peer, { peerId: peer, lastText: m.text, lastAt: m.at, unread: (cur?.unread ?? 0) + unread });
      } else {
        cur.unread += unread;
      }
    }
    return [...byPeer.values()].sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt));
  }

  async listMessages(peerId: Id): Promise<ChatMessage[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    const k = threadKey(meId, peerId);
    return clone(this.db.chatMessages.filter((m) => m.thread === k).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)));
  }

  async sendMessage(peerId: Id, text: string): Promise<ChatMessage> {
    const meId = this.verifiedMeId();
    const trimmed = text.trim();
    if (!trimmed) throw new Error("empty_message");
    if (!this.db.users[peerId]) throw new Error("no_such_user");
    const msg: ChatMessage = {
      id: uid("cm"),
      thread: threadKey(meId, peerId),
      senderId: meId,
      text: trimmed.slice(0, 500),
      at: new Date().toISOString(),
      readBy: [meId],
    };
    await this.commit((draft) => {
      draft.chatMessages.push(msg);
      if (draft.chatMessages.length > 2000) draft.chatMessages.splice(0, draft.chatMessages.length - 2000);
    });
    return clone(msg);
  }

  async markThreadRead(peerId: Id): Promise<void> {
    const meId = this.meId();
    const k = threadKey(meId, peerId);
    await this.commit((draft) => {
      for (const m of draft.chatMessages) {
        if (m.thread === k && m.senderId !== meId && !m.readBy.includes(meId)) m.readBy.push(meId);
      }
    });
  }

  async listCommunities(): Promise<(Community & { memberCount: number; joined: boolean })[]> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.currentUserId;
    return clone(
      Object.values(this.db.communities)
        .map((c) => ({
          ...c,
          memberCount: Object.keys(this.db.communityMembers).filter((k) => k.endsWith(`:${c.id}`)).length,
          joined: meId ? this.db.communityMembers[edge(meId, c.id)] === true : false,
        }))
        .sort((a, b) => b.memberCount - a.memberCount),
    );
  }

  async createCommunity(input: { name: string; about: string }): Promise<Community> {
    const meId = this.verifiedMeId();
    const name = input.name.trim();
    if (!name || name.length > 48) throw new Error("invalid_community_name");
    const c: Community = { id: uid("cmty"), name, about: input.about.trim().slice(0, 160), ownerId: meId, createdAt: new Date().toISOString() };
    await this.commit((draft) => {
      draft.communities[c.id] = c;
      draft.communityMembers[edge(meId, c.id)] = true;
    });
    return clone(c);
  }

  async joinCommunity(id: Id): Promise<void> {
    const meId = this.verifiedMeId();
    await this.commit((draft) => {
      if (!draft.communities[id]) throw new Error("not_found");
      draft.communityMembers[edge(meId, id)] = true;
    });
  }

  async leaveCommunity(id: Id): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      delete draft.communityMembers[edge(meId, id)];
      /* Ownerless communities are removed outright — nothing to show. */
      if (draft.communities[id]?.ownerId === meId) {
        const members = Object.keys(draft.communityMembers).some((k) => k.endsWith(`:${id}`));
        if (!members) delete draft.communities[id];
      }
    });
  }

  async listCommunityPosts(id: Id): Promise<Post[]> {
    await this.init();
    await this.syncFromDisk();
    const direct = selectFeed(this.db, this.currentUserId, { communityId: id });
    /* A bare repost of a community post carries membership implicitly — it is
       already folded onto its original by selectFeed. Quote-reposts authored
       into the community are `direct`; nothing else leaks in. */
    return clone(direct);
  }

  async listReels(cursor?: string, limit = 10): Promise<Page<Post>> {
    await this.init();
    await this.syncFromDisk();
    const pool = selectFeed(this.db, this.currentUserId, { hasMedia: true });
    const start = cursor ? pool.findIndex((p) => p.id === cursor) + 1 : 0;
    const items = pool.slice(start, start + limit);
    const next = start + items.length < pool.length ? items[items.length - 1].id : undefined;
    return { items: clone(items), nextCursor: next };
  }

  /* ── notifications & prefs ── */

  async listNotifications(cursor?: string, limit = 30): Promise<Page<AppNotification>> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.meId();
    const mine = this.db.notifications.filter((n) => n.targetId === meId);
    const start = cursor ? mine.findIndex((n) => n.id === cursor) + 1 : 0;
    const items = mine.slice(start, start + limit);
    return { items: clone(items), nextCursor: items.length === limit ? items[items.length - 1].id : undefined };
  }

  async unreadCount(): Promise<number> {
    await this.init();
    await this.syncFromDisk();
    const meId = this.currentUserId;
    if (!meId) return 0;
    return this.db.notifications.filter((n) => n.targetId === meId && !n.read).length;
  }

  async markNotificationRead(id: Id): Promise<void> {
    await this.commit((draft) => {
      const n = draft.notifications.find((x) => x.id === id);
      if (n) n.read = true;
    });
  }

  async markAllNotificationsRead(): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      for (const n of draft.notifications) if (n.targetId === meId) n.read = true;
    });
  }

  async getPrefs(): Promise<Prefs> {
    await this.init();
    await this.syncFromDisk();
    return { ...ensurePrefs(this.db, this.meId()) };
  }

  async setPrefs(patch: Partial<Prefs>): Promise<Prefs> {
    const meId = this.meId();
    await this.commit((draft) => {
      Object.assign(ensurePrefs(draft, meId), patch);
    });
    return { ...this.db.prefs[meId] };
  }

  /* ── account lifecycle ── */

  async deactivateAccount(): Promise<void> {
    const meId = this.meId();
    await this.commit((draft) => {
      draft.users[meId].deactivatedAt = new Date().toISOString();
    });
    await this.logout();
  }

  async reactivateAccount(): Promise<void> {
    // Re-activation happens through login: clearing the flag requires the password.
    throw new Error("use_login_then_clear");
  }

  async deleteAccount(password: string): Promise<void> {
    const meId = this.meId();
    const user = this.user(meId);
    if (!(await verifyPassword(password, user.salt, user.passHash))) throw new Error("bad_password");
    let orphaned: Id[] = [];
    await this.commit((draft) => {
      orphaned = wipeUser(draft, meId);
    });
    for (const mid of orphaned) await mediaDelete(mid).catch(() => undefined);
    await this.logout();
  }

  async exportData(): Promise<string> {
    await this.init();
    const meId = this.meId();
    const db = this.db;
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        user: db.users[meId] && { ...db.users[meId], passHash: undefined, salt: undefined },
        profile: db.profiles[meId],
        posts: Object.values(db.posts).filter((p) => p.authorId === meId),
        comments: Object.values(db.comments).filter((c) => c.authorId === meId),
        likes: Object.keys(db.likes).filter((k) => k.endsWith(`:${meId}`)),
        follows: Object.keys(db.follows).filter((k) => k.startsWith(`${meId}:`)),
        bookmarks: Object.keys(db.bookmarks).filter((k) => k.startsWith(`${meId}:`)),
        notifications: db.notifications.filter((n) => n.targetId === meId),
      },
      null,
      2,
    );
  }

  /* ── admin (local moderation) ── */

  async adminStats() {
    await this.init();
    const users = Object.values(this.db.users);
    return {
      totalUsers: users.length,
      activeUsers: users.filter((u) => !u.suspendedAt && !u.deactivatedAt).length,
      postsCreated: Object.values(this.db.posts).filter((p) => !p.deletedAt).length,
      pendingReports: this.db.reports.filter((r) => r.status === "open").length,
      suspendedAccounts: users.filter((u) => u.suspendedAt).length,
    };
  }

  async adminListUsers() {
    await this.init();
    return clone(
      Object.values(this.db.profiles).map((p) => ({
        ...p,
        email: this.db.users[p.id]?.email ?? "",
        verified: this.db.users[p.id]?.verified ?? false,
        demo: this.db.users[p.id]?.demo ?? false,
        suspendedAt: this.db.users[p.id]?.suspendedAt,
      })),
    );
  }

  async adminSuspendUser(userId: Id): Promise<void> {
    const actor = this.meId();
    await this.commit((draft) => {
      draft.users[userId].suspendedAt = new Date().toISOString();
      audit(draft, actor, "suspend_user", userId);
    });
  }

  async adminRestoreUser(userId: Id): Promise<void> {
    const actor = this.meId();
    await this.commit((draft) => {
      delete draft.users[userId].suspendedAt;
      audit(draft, actor, "restore_user", userId);
    });
  }

  async adminRemovePost(postId: Id, reason: string): Promise<void> {
    const actor = this.meId();
    await this.commit((draft) => {
      const p = draft.posts[postId];
      if (p) p.deletedAt = new Date().toISOString();
      audit(draft, actor, "remove_post", `${postId}: ${reason}`);
    });
  }

  async adminListReports(): Promise<Report[]> {
    await this.init();
    return clone(this.db.reports);
  }

  async adminResolveReport(reportId: Id, action: "actioned" | "dismissed"): Promise<void> {
    const actor = this.meId();
    await this.commit((draft) => {
      const r = draft.reports.find((x) => x.id === reportId);
      if (r) r.status = action;
      audit(draft, actor, `report_${action}`, reportId);
    });
  }

  async adminAuditLog(): Promise<AuditEntry[]> {
    await this.init();
    return clone(this.db.auditLog);
  }
}

function audit(draft: Dataset, actorId: Id, action: string, detail: string): void {
  draft.auditLog.unshift({ id: uid("a"), actorId, action, detail, at: new Date().toISOString() });
}

/* Returns the media ids that went away with the account so deleteAccount can
   drop the blobs too — an orphaned Blob is bytes nobody can ever reach. */
function wipeUser(draft: Dataset, id: Id): Id[] {
  const orphanedMedia: Id[] = [];
  delete draft.users[id];
  delete draft.profiles[id];
  for (const key of Object.keys(draft.posts)) {
    const p = draft.posts[key];
    if (p.authorId === id) {
      orphanedMedia.push(...p.mediaIds);
      /* Hard delete + tombstone: a deleted account's words must not survive in
         any mirror as a soft-deleted row. */
      delete draft.posts[key];
      continue;
    }
    p.likeUserIds = p.likeUserIds.filter((x) => x !== id);
    p.commentIds = p.commentIds.filter((cid) => !draft.comments[cid] || draft.comments[cid].authorId !== id);
  }
  for (const cid of Object.keys(draft.comments)) {
    const c = draft.comments[cid];
    if (c.authorId === id) delete draft.comments[cid];
  }
  for (const k of Object.keys(draft.follows)) if (k.includes(id)) delete draft.follows[k as keyof typeof draft.follows];
  for (const k of Object.keys(draft.likes)) if (k.endsWith(`:${id}`)) delete draft.likes[k as keyof typeof draft.likes];
  for (const k of Object.keys(draft.bookmarks)) if (k.startsWith(`${id}:`)) delete draft.bookmarks[k as keyof typeof draft.bookmarks];
  for (const k of Object.keys(draft.blocks)) if (k.includes(id)) delete draft.blocks[k as keyof typeof draft.blocks];
  for (const k of Object.keys(draft.mutes)) if (k.includes(id)) delete draft.mutes[k as keyof typeof draft.mutes];
  for (const k of Object.keys(draft.followRequests)) if (k.includes(id)) delete draft.followRequests[k as keyof typeof draft.followRequests];
  draft.notifications = draft.notifications.filter((n) => n.actorId !== id && n.targetId !== id);
  draft.sessions = draft.sessions.filter((s) => s.userId !== id);
  delete draft.prefs[id];
  return orphanedMedia;
}

function isQuotaError(e: unknown): boolean {
  return (
    typeof DOMException !== "undefined" &&
    e instanceof DOMException &&
    (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

/* Tiny pub/sub so DataProvider and pages re-render when any tab's mutation
   lands. Kept module-level because the data source is a singleton. */const subscribers = new Set<() => void>();
function notifySubscribers(): void {
  for (const cb of subscribers) cb();
}
