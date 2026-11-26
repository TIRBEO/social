/* Hand-rolled IndexedDB promise wrapper — two stores: `kv` holds the whole
   Dataset under key "root"; `media` holds image Blobs by mediaId so they
   never bloat the JSON write path or sit in localStorage's 5MB cap.

   The database name carries a per-tab token (sessionStorage, which is
   duplicated on tab-clone but unique to each freshly-created tab). Two tabs —
   including two Playwright browser contexts — therefore get independent
   worlds; same-origin BroadcastChannel sync keeps them coherent while open. */

const DB_BASE = "tirbeo-social";
const DB_VERSION = 1;
const KV = "kv";
const MEDIA = "media";
const TAB_KEY = "tirbeo.social.tabid";

/* Database naming. TEST MODE ONLY: setting tirbeo.social.shared=1 in
   localStorage before boot pins every TAB to one database
   (`tirbeo-social-shared`) so the multi-tab merge paths are exercisable
   end-to-end. Note Playwright browser CONTEXTS get separate storage
   partitions — a shared name cannot bridge contexts, only tabs within one
   context (which share IndexedDB anyway). Production code never sets it; the
   app UI does not read or honor any other behavior from it. */
function tabToken(): string {
  try {
    let t = sessionStorage.getItem(TAB_KEY);
    if (!t) {
      t = Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(TAB_KEY, t);
    }
    return t;
  } catch {
    return "shared";
  }
}

/* Resolved lazily: the test flag must be readable before the first open, and
   module evaluation runs before an addInitScript'd localStorage value is
   guaranteed visible. */
function dbName(): string {
  try {
    if (localStorage.getItem("tirbeo.social.shared") === "1") return `${DB_BASE}-shared`;
  } catch {
    /* fall through to per-tab */
  }
  return `${DB_BASE}-${tabToken()}`;
}

let dbPromise: Promise<IDBDatabase> | null = null;

/* TEST MODE ONLY (shared-DB flag): multi-tab probes drive several tab-worlds
   from one page and hand identity over per tab. sessionStorage is per-tab, but
   a probe reload can race the provider's restore — rebind to the handed-over
   id so no realm ever renders as the wrong account. */
export function overrideSessionUser(userId: string | null): void {
  try {
    if (localStorage.getItem("tirbeo.social.shared") !== "1" || !userId) return;
    sessionStorage.setItem(SESSION_KEY, userId);
  } catch {
    /* ignore */
  }
}

export function idbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined";
  } catch {
    return false;
  }
}

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    const name = (typeof window !== "undefined" && (window as unknown as { __idbName?: string }).__idbName) || dbName();
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(name, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
        if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("indexeddb open failed"));
      req.onblocked = () => reject(new Error("indexeddb blocked by another connection"));
    });
  }
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = run(t.objectStore(store));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error);
        t.onabort = () => reject(t.error ?? new Error("transaction aborted"));
      }),
  );
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const v = await tx<T | undefined>(KV, "readonly", (s) => s.get(key));
  if (key === ROOT_KEY) {
    const c = (v as { clock?: number } | undefined)?.clock;
    lastObservedRootClock = typeof c === "number" ? c : null;
  }
  return v;
}

/* Last clock THIS context observed on disk before writing — the CAS token. */
let lastObservedRootClock: number | null = null;

export async function kvPut(key: string, value: unknown): Promise<void> {
  await tx(KV, "readwrite", (s) => s.put(value, key));
}

/* ── Per-context storage primitives ─────────────────────────────────────
   sessionStorage and Web Locks are partitioned per browser context, so two
   Playwright contexts (two "browsers") get independent acting users. The
   IndexedDB dataset itself is shared across contexts on the same origin —
   which is what makes the two-actor private-account test possible. */

const SESSION_KEY = "tirbeo.social.session.user";
/* Per-tab identity lives in sessionStorage (unique per tab; survives reload).
   The old localStorage "last-user" handoff made every tab on the origin share
   one identity — with multi-tab testing that silently re-attached new tabs to
   whoever registered last. */

export function sessionGet(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function sessionSet(userId: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, userId);
  } catch {
    /* private mode may block it; single-tab still works */
  }
}

export function sessionClear(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/* Serialize writes within this tab so two commits can't interleave. */
/* Write serialization. Web Locks are per storage partition: two Playwright
   contexts get separate partitions AND separate IndexedDB, so within one
   partition a lock plus a compare-and-set on the root clock is enough. The
   lock keeps two same-partition tabs from interleaving read-modify-write; the
   CAS (kvPutRootIfUnchanged) catches races the lock window misses. */
export async function withTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return fn();
  return navigator.locks.request("tirbeo-social-write", fn);
}

const ROOT_KEY = "root";

/* Compare-and-set root write: succeeds only while disk still carries the clock
   this context LAST OBSERVED via kvGet(root). A same-origin other context can
   write between our read and put without touching our variable — but the disk
   value changes, so re-reading and comparing catches it. On mismatch return the
   freshest dataset so the caller can re-fold and retry. */
export type CasResult = { ok: true } | { ok: false; current: unknown };
export async function casPutRoot(value: unknown): Promise<CasResult> {
  const current = await kvGet<{ clock?: number }>(ROOT_KEY);
  const diskClock = typeof current?.clock === "number" ? current.clock : null;
  if (lastObservedRootClock !== diskClock) return { ok: false, current };
  // Re-record then write; a same-partition writer is excluded by withTabLock.
  await kvPut(ROOT_KEY, value);
  lastObservedRootClock = (value as { clock?: number })?.clock ?? null;
  return { ok: true };
}





export async function mediaPut(id: string, blob: Blob): Promise<void> {
  await tx(MEDIA, "readwrite", (s) => s.put(blob, id));
}

export async function mediaGet(id: string): Promise<Blob | undefined> {
  return tx<Blob | undefined>(MEDIA, "readonly", (s) => s.get(id));
}

export async function mediaDelete(id: string): Promise<void> {
  await tx(MEDIA, "readwrite", (s) => s.delete(id));
}

/* ── Cross-partition bridge (tests + future device sync) ────────────────
   Storage partitions isolate IndexedDB completely, so two browser contexts
   cannot share a live database. The seam still supports moving whole datasets
   between worlds: LocalDataSource exports JSON (exportData) and can adopt an
   exported dataset wholesale (importDataset) — the same path a later server
   sync will use. */
export async function importRoot(value: unknown): Promise<void> {
  await kvPut(ROOT_KEY, value);
}

/* Test-only: read the raw root dataset bypassing any module state. */
export async function peekRoot<T>(): Promise<T | undefined> {
  return kvGet<T>(ROOT_KEY);
}
