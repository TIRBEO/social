/* Cross-context coherence. Every browser context sharing this IndexedDB keeps
   its own mirror of one Dataset. Writes are serialized by a Web Lock and carry
   a Lamport clock: commit sets clock = max(mine, disk) + 1 and stamps every
   row it touched with that clock. Merges then resolve PER ROW — newer stamp
   wins, equal stamps tie-break to disk (the other context's write), and a row
   missing from one side is treated as deleted by the fresher writer. This
   makes two independent registrations additive, an undo-repost visible in both
   mirrors, and a verify flip land without whole-dataset picks. */

import type { Dataset } from "./schema";

const CHANNEL = "tirbeo.social.sync";
const FALLBACK_KEY = "tirbeo.social.rev";

export function announceRev(rev: number): void {
  try {
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage({ rev });
    ch.close();
  } catch {
    /* no BroadcastChannel — fall through to storage event */
  }
  try {
    localStorage.setItem(FALLBACK_KEY, String(rev));
  } catch {
    /* private mode may block both channels; single-tab still works */
  }
}

export function onRemoteChange(cb: () => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e) => {
      if (typeof e.data?.rev === "number") cb();
    };
  } catch {
    ch = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === FALLBACK_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    ch?.close();
    window.removeEventListener("storage", onStorage);
  };
}

/* TEST SEAM ONLY (shared-DB flag): the multi-tab probe drives several tab
   worlds from one page and hands identity over explicitly. sessionStorage is
   per-tab, so without a guard the OTHER tabs' reloads would restore whichever
   login was written last and silently act as that user — which looks exactly
   like "my post vanished" when the feed filters by viewer. Outside test mode
   this always returns false and nothing changes. */
export function inTestMode(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem("tirbeo.social.shared") === "1";
  } catch {
    return false;
  }
}

type Rec = Record<string, unknown>;
/* Row stamps are "origin@clock": the writing context's id and its Lamport
   clock at that write. Comparing stamps causally beats comparing raw dataset
   clocks, which drift every fold. */
type Stamped = { id?: string; v?: string };

function sameEntity(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function parseStamp(v: unknown): { origin: string; clock: number } | null {
  if (typeof v !== "string") return null;
  const at = v.lastIndexOf("@");
  if (at < 0) return null;
  const clock = Number(v.slice(at + 1));
  return Number.isFinite(clock) ? { origin: v.slice(0, at), clock } : null;
}

/* True when stamp `a` causally beats stamp `b`: higher clock wins; equal
   clocks from different origins tie-break to the larger origin id; same origin
   compares clock only (monotonic per writer); unstamped never beats stamped. */
function stampWins(a: string | undefined, b: string | undefined): boolean {
  const pa = parseStamp(a);
  const pb = parseStamp(b);
  if (!pa && !pb) return false;
  if (!pa) return false;
  if (!pb) return true;
  if (pa.clock !== pb.clock) return pa.clock > pb.clock;
  if (pa.origin === pb.origin) return false;
  return pa.origin > pb.origin;
}

/* Maps keyed by entity id or edge key.

   CHANGED rows resolve by ROW STAMP (`writer@clock`): the fresher causal write
   wins even when its author ran many later commits — that is what propagates a
   verify flip across contexts.

   ONE-SIDED rows follow CLOCK DIRECTION only: equal clocks UNION (two tabs
   registered independently — both users must survive); a strictly-newer side
   owns presence (its extras are adds, its gaps are deletes). Stamps must NOT
   decide presence: Lamport clocks drift on every fold, so "stamp < foreign
   clock" misreads ordinary staleness as a deletion. */
function mergeMap(disk: Rec, mine: Rec, opts: { diskClock: number; mineClock: number; diskAhead: boolean; tombstones?: Record<string, { origin: string; clock: number }> }): Rec {
  const out: Rec = {};
  for (const k of new Set([...Object.keys(disk), ...Object.keys(mine)])) {
    const d = disk[k];
    const m = mine[k];
    if (d === undefined) {
      /* Mine-only row: drop only when a tombstone exists whose clock is at
         or after the row's own stamp (the delete happened after that version
         was written). Absence from disk alone never deletes. */
      const mv = parseStamp((m as Stamped | undefined)?.v);
      const effMv = mv ? mv.clock : -1;
      const tomb = opts.tombstones?.[k];
      const dropped = !!tomb && tomb.clock >= effMv;
      if (!dropped) out[k] = m;
      continue;
    }
    if (m === undefined) {
      const dv = parseStamp((d as Stamped).v);
      const effDv = dv ? dv.clock : -1;
      const tomb = opts.tombstones?.[k];
      const dropped = !!tomb && tomb.clock >= effDv;
      if (!dropped) out[k] = d;
      continue;
    }
    if (sameEntity(d, m)) { out[k] = m; continue; }
    const dv = (d as Stamped).v;
    const mv = (m as Stamped).v;
    if (stampWins(dv, mv)) { out[k] = d; continue; }
    if (stampWins(mv, dv)) { out[k] = m; continue; }
    // Both unstamped (edges) or identical stamps: newer snapshot wins.
    out[k] = opts.diskAhead ? d : m;
  }
  return out;
}

/* Append-only arrays with per-row stamps, same presence rule as maps. */
function mergeArr(disk: Stamped[], mine: Stamped[], opts: { diskClock: number; mineClock: number; diskAhead: boolean; tombstones?: Record<string, { origin: string; clock: number }>; store?: string }): Stamped[] {
  const byId = new Map<string, Stamped>();
  for (const x of mine) if (x.id) byId.set(x.id, x);
  const mineAtLeast = opts.mineClock >= opts.diskClock;
  const diskAtLeast = opts.diskClock >= opts.mineClock;
  for (const [id, x] of [...byId]) {
    const tomb = opts.tombstones?.[id];
    const v = parseStamp(x.v);
    const eff = v ? v.clock : -1;
    if (tomb && tomb.clock >= eff) byId.delete(id);
  }
  for (const x of disk) {
    if (!x.id) continue;
    const prev = byId.get(x.id);
    if (!prev) {
      const tomb = opts.tombstones?.[x.id];
      const v = parseStamp(x.v);
      const eff = v ? v.clock : -1;
      if (!(tomb && tomb.clock >= eff)) byId.set(x.id, x);
      continue;
    }
    if (stampWins(x.v, prev.v)) byId.set(x.id, x);
    else if (!stampWins(prev.v, x.v) && opts.diskAhead) byId.set(x.id, x);
  }
  return [...byId.values()];
}

/* One honest merge for every caller: causal stamps decide adds/deletes/edits;
   dataset clocks only order unstamped leftovers. No roles. */
/* Tombstones live on `mine` only: a delete recorded here outranks any stale
   copy of the row still floating around on disk or in another mirror. The
   union keeps both sides' tombstones so deletions survive every fold. */
export function mergeDatasets(mine: Dataset, disk: Dataset): Dataset {
  const tombs: Record<string, { key: string; origin: string; clock: number }[]> = {};
  for (const t of [...disk.tombstones, ...mine.tombstones]) {
    const list = (tombs[t.store] ??= []);
    if (!list.some((x) => x.key === t.key)) list.push({ key: t.key, origin: t.origin, clock: t.clock });
  }
  const flat = new Map<string, { origin: string; clock: number }>();
  for (const [store, list] of Object.entries(tombs)) {
    for (const t of list) flat.set(`${store}:${t.key}`, t);
  }
  const base = { diskClock: disk.clock, mineClock: mine.clock, diskAhead: disk.clock > mine.clock };
  const maps = ["users", "profiles", "posts", "comments", "follows", "followRequests", "likes", "bookmarks", "blocks", "mutes", "prefs", "communities", "communityMembers"] as const;
  const arrs = ["notifications", "reports", "sessions", "auditLog", "outbox", "chatMessages"] as const;
  const merged = { ...mine, clock: Math.max(mine.clock, disk.clock) } as Dataset;
  for (const k of maps) (merged as unknown as Record<string, Rec>)[k] = mergeMap(disk[k] as Rec, mine[k] as Rec, { ...base, tombstones: prefix(flat, `${k}:`) });
  for (const k of arrs) (merged as unknown as Record<string, Stamped[]>)[k] = mergeArr(disk[k] as Stamped[], mine[k] as Stamped[], { ...base, tombstones: prefix(flat, `${k}:`) });
  merged.tombstones = dedupeTombstones([...disk.tombstones, ...mine.tombstones]);
  return resyncGraphEdges(merged);
}

function prefix(map: Map<string, { origin: string; clock: number }>, pfx: string): Record<string, { origin: string; clock: number }> {
  const out: Record<string, { origin: string; clock: number }> = {};
  for (const [full, t] of map) if (full.startsWith(pfx)) out[full.slice(pfx.length)] = t;
  return out;
}

function dedupeTombstones(list: Dataset["tombstones"]): Dataset["tombstones"] {
  const seen = new Map<string, Dataset["tombstones"][number]>();
  for (const t of list) {
    const key = `${t.store}:${t.key}`;
    const prev = seen.get(key);
    if (!prev || t.clock > prev.clock) seen.set(key, t);
  }
  return [...seen.values()];
}

/* Follow edges live twice: as `follows` keys and as followerIds/followingIds
   on the profiles. Rebuild the arrays from the merged edge set so both
   representations agree in every mirror. */
export function resyncGraphEdges(db: Dataset): Dataset {
  const following = new Map<string, string[]>();
  const followers = new Map<string, string[]>();
  for (const key of Object.keys(db.follows)) {
    const [a, b] = key.split(":");
    if (!db.profiles[a] || !db.profiles[b]) continue;
    following.set(a, [...(following.get(a) ?? []), b]);
    followers.set(b, [...(followers.get(b) ?? []), a]);
  }
  for (const id of Object.keys(db.profiles)) {
    db.profiles[id].followingIds = following.get(id) ?? [];
    db.profiles[id].followerIds = followers.get(id) ?? [];
  }
  return db;
}

/* Stamp every row the mutate() touched with the current clock: any entity
   whose object identity changed against the pre-mutation snapshot. Cheap
   reference check — reducers structuredClone, but LocalDataSource mutates
   drafts in place, so compare by content for changed values and by presence
   for added/removed ones. */
/* Rows added or changed by mutate() get stamp=`writer@clock` so merges can
   order them causally against any other context's writes. */
export function stampTouched(before: Dataset, after: Dataset, writer: string): void {
  const clock = `${writer}@${after.clock}`;
  const maps = ["users", "profiles", "posts", "comments", "followRequests", "prefs", "communities"] as const;
  for (const k of maps) {
    const b = before[k] as unknown as Rec;
    const a = after[k] as unknown as Rec;
    for (const key of Object.keys(a)) {
      if (!(key in b) || !sameEntity(b[key], a[key])) {
        const row = a[key] as Stamped;
        if (row && typeof row === "object") row.v = clock;
      }
    }
  }
  const arrs = ["notifications", "reports", "sessions", "auditLog", "outbox", "chatMessages"] as const;
  for (const k of arrs) {
    const b = before[k] as unknown as Stamped[];
    const a = after[k] as unknown as Stamped[];
    const bById = new Map(b.map((x) => [x.id, x]));
    for (const row of a) {
      const prev = bById.get(row.id);
      if (!prev || !sameEntity(prev, row)) row.v = clock;
    }
  }
}

/* Give every row a version stamp if it lacks one (seed data and pre-stamp
   datasets): seed rows carry origin "seed" at clock 0 so any real write from
   any context beats them. */
export function stampAllRows(db: Dataset, clock: number): void {
  const stamp = `seed@${clock}`;
  const maps = ["users", "profiles", "posts", "comments", "followRequests", "prefs", "communities"] as const;
  for (const k of maps) {
    for (const row of Object.values(db[k] as unknown as Rec)) {
      const r = row as Stamped;
      if (r && typeof r === "object" && r.v === undefined) r.v = stamp;
    }
  }
  const arrs = ["notifications", "reports", "sessions", "auditLog", "outbox", "chatMessages"] as const;
  for (const k of arrs) {
    for (const row of db[k] as unknown as Stamped[]) if (row.v === undefined) row.v = stamp;
  }
}

/* Content equality across every entity map (clocks ignored): the fast path for
   "disk is exactly what I already have" so equal-clock folds can be skipped. */
export function sameDataset(a: Dataset, b: Dataset): boolean {
  const maps = ["users", "profiles", "posts", "comments", "follows", "followRequests", "likes", "bookmarks", "blocks", "mutes", "prefs", "communities", "communityMembers"] as const;
  for (const k of maps) if (!sameEntity(a[k], b[k])) return false;
  const arrs = ["notifications", "reports", "sessions", "auditLog", "outbox", "chatMessages"] as const;
  for (const k of arrs) if (!sameEntity(a[k], b[k])) return false;
  return true;
}


/* Any key that vanished between `before` and `after` was hard-deleted by this
   mutation: leave a tombstone so mirrors still holding stale copies drop it,
   while every other side's concurrent adds survive untouched. */
export function recordTombstones(before: Dataset, after: Dataset, writer: string): void {
  const clock = after.clock;
  const stamp = `${writer}@${clock}`;
  const maps = ["users", "profiles", "posts", "comments", "follows", "followRequests", "likes", "bookmarks", "blocks", "mutes", "prefs", "communities", "communityMembers"] as const;
  for (const k of maps) {
    const b = before[k] as unknown as Rec;
    const a = after[k] as unknown as Rec;
    for (const key of Object.keys(b)) {
      if (!(key in a)) after.tombstones.push({ store: k, key, origin: writer, clock });
    }
  }
  const arrs = ["notifications", "reports", "sessions", "auditLog", "outbox", "chatMessages"] as const;
  for (const k of arrs) {
    const aIds = new Set((after[k] as unknown as Stamped[]).map((x) => x.id));
    for (const row of before[k] as unknown as Stamped[]) {
      if (row.id && !aIds.has(row.id)) after.tombstones.push({ store: k, key: row.id, origin: writer, clock });
    }
  }
  void stamp;
}
