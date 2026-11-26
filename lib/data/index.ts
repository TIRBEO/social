import type { DataSource } from "./source";
import { LocalDataSource } from "./local/local-source";
import { MockDataSource } from "./mock/mock-source";

/* The seam: pages only ever see the DataSource interface. NEXT_PUBLIC_DATA_SOURCE
   keeps the pure in-memory demo reachable; the default is the persisted
   browser-local store (IndexedDB). A future ApiDataSource registers here too. */

let instance: DataSource | null = null;

export function getDataSource(): DataSource {
  if (instance) return instance;
  const created: DataSource =
    process.env.NEXT_PUBLIC_DATA_SOURCE === "mock" ? new MockDataSource() : new LocalDataSource();
  instance = created;
  return created;
}

/* The email-verification flag is per-user session state, not part of the
   DataSource contract — only the persisted store models an unverified
   account, so anything else counts as verified. */
export function isCurrentUserVerified(): boolean {
  if (instance instanceof LocalDataSource) return instance.isCurrentUserVerified();
  return true;
}

/* Test/dev bridge: move whole datasets between storage partitions (two browser
   contexts cannot share IndexedDB). A real server sync replaces this path. */
export async function rawDatasetSnapshot(): Promise<string | null> {
  if (instance instanceof LocalDataSource) return instance.rawDataset();
  return null;
}

export async function adoptRawDataset(json: string): Promise<void> {
  if (instance instanceof LocalDataSource) await instance.importDatasetPreservingSelf(json);
}

/* TEST MODE ONLY: multi-tab probes drive several tab-worlds from one page.
   Identity is handed over explicitly; production UI never calls this. */
export function setActingUserForTests(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem("tirbeo.social.shared") !== "1") return;
  } catch {
    return;
  }
  if (instance instanceof LocalDataSource) instance.setActingUserForTests(userId);
}

if (typeof window !== "undefined") {
  const w = window as unknown as { __setActingUser?: (id: string) => void };
  try {
    if (window.localStorage.getItem("tirbeo.social.shared") === "1") w.__setActingUser = setActingUserForTests;
  } catch {
    /* storage blocked — hook stays off */
  }
}

export function isCurrentUserAdmin(): boolean {
  if (instance instanceof LocalDataSource) return instance.isAdminUser();
  return false;
}

/* Pull the acting user's authoritative row from disk before reading the flag,
   so a banner in one browser context clears when another context verifies. */
export async function refreshCurrentUserFlag(): Promise<void> {
  if (instance instanceof LocalDataSource) await instance.refreshCurrentUserFlag();
}


