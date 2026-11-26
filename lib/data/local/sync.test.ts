import { describe, expect, it } from "vitest";
import type { Dataset } from "./schema";
import { buildSeedDataset, migrate, SCHEMA_VERSION } from "./schema";
import { mergeDatasets, recordTombstones, sameDataset, stampAllRows, stampTouched } from "./sync";
import { clone } from "./reducers";

/* Mirrors the two-tab scenarios the browser suite covers, but as pure data:
   concurrent adds survive, tombstoned deletes stick, folds converge. */

describe("schema migrations", () => {
  it("v1 rev becomes v2 clock, then v3 gains tombstones", () => {
    const legacy = { ...buildSeedDataset(), version: 1 } as unknown as Dataset & { rev?: number };
    (legacy as unknown as { rev: number }).rev = 7;
    delete (legacy as unknown as { clock?: number }).clock;
    const up = migrate(legacy);
    expect(up.version).toBe(SCHEMA_VERSION);
    expect(up.clock).toBe(7);
    expect(Array.isArray(up.tombstones)).toBe(true);
  });

  it("v2 gains tombstones without losing rows", () => {
    const db = buildSeedDataset();
    const v2 = { ...db, version: 2 } as Dataset;
    delete (v2 as unknown as { tombstones?: unknown }).tombstones;
    const up = migrate(v2);
    expect(up.version).toBe(SCHEMA_VERSION);
    expect(Object.keys(up.users)).toEqual(Object.keys(db.users));
  });

  it("current datasets pass through untouched", () => {
    const db = buildSeedDataset();
    expect(migrate(db)).toBe(db);
  });
});

describe("merge convergence", () => {
  function world(): [Dataset, Dataset] {
    const a = buildSeedDataset();
    stampAllRows(a, 0);
    const b = clone(a);
    return [a, b];
  }

  it("concurrent registrations both survive the fold", () => {
    const [a, b] = world();
    a.users.u_alice = { id: "u_alice", email: "a@x.y", username: "alice", passHash: "", salt: "s", verified: true, role: "user", demo: false };
    stampTouched(b, a, "w_a");
    b.users.u_bob = { id: "u_bob", email: "b@x.y", username: "bob", passHash: "", salt: "s", verified: true, role: "user", demo: false };
    stampTouched(a, b, "w_b");
    const merged = mergeDatasets(a, b);
    expect(merged.users.u_alice).toBeTruthy();
    expect(merged.users.u_bob).toBeTruthy();
  });

  it("changed rows resolve by row stamp, not dataset clock", () => {
    const [a, b] = world();
    // both saw the same base; A edits alice at its clock 5, B at its clock 9
    a.clock = 5;
    b.clock = 9;
    a.profiles.u_nova = { ...a.profiles.u_nova, bio: "from-A", v: "w_a@5" } as Dataset["profiles"][string];
    b.profiles.u_nova = { ...b.profiles.u_nova, bio: "from-B", v: "w_b@9" } as Dataset["profiles"][string];
    const merged = mergeDatasets(a, b);
    expect(merged.profiles.u_nova.bio).toBe("from-B");
  });

  it("hard deletes stick via tombstone even against a stale mirror", () => {
    const [a, b] = world();
    // B deletes a follow edge that A still holds
    const key = Object.keys(b.follows)[0] as keyof Dataset["follows"];
    a.clock = 4;
    b.clock = 5;
    delete (b.follows as Record<string, unknown>)[key];
    recordTombstones(a, b, "w_b");
    const merged = mergeDatasets(a, b);
    expect((merged.follows as Record<string, unknown>)[key]).toBeFalsy();
    expect(merged.tombstones.some((t) => t.store === "follows" && t.key === key)).toBe(true);
    // folding again stays deleted (no resurrection)
    const again = mergeDatasets(a, merged);
    expect((again.follows as Record<string, unknown>)[key]).toBeFalsy();
  });

  it("absence alone never deletes: an unsynced mirror keeps one-sided rows", () => {
    const [a, b] = world();
    // A has a post B has never seen and no tombstone exists for it
    a.posts.p_only = { ...buildSeedDataset().posts.p_1, id: "p_only", v: "seed@0" } as Dataset["posts"][string];
    const merged = mergeDatasets(a, b);
    expect(merged.posts.p_only).toBeTruthy();
  });

  it("repost undo converges both mirrors to the same live set", () => {
    const [a, b] = world();
    a.clock = 6;
    b.clock = 6;
    // A creates a repost row
    a.posts.p_rp = { ...buildSeedDataset().posts.p_1, id: "p_rp", authorId: "u_milo", repostOfId: "p_1" };
    stampTouched(b, a, "w_a");
    const first = mergeDatasets(b, a);
    expect(first.posts.p_rp).toBeTruthy();
    // B undoes it (soft delete): row survives with deletedAt — presence is fine
    first.posts.p_rp = { ...first.posts.p_rp, deletedAt: new Date().toISOString(), v: "w_b@7" } as Dataset["posts"][string];
    const back = mergeDatasets(a, first);
    expect(back.posts.p_rp?.deletedAt).toBeTruthy();
  });
});

describe("identity and idempotence", () => {
  it("merging a snapshot with itself changes nothing", () => {
    const db = buildSeedDataset();
    stampAllRows(db, 0);
    const out = mergeDatasets(db, structuredClone(db));
    expect(sameDataset(out, db)).toBe(true);
  });

  it("repeated folds converge: merging the result again is stable", () => {
    const [a, b] = (() => {
      const x = buildSeedDataset();
      stampAllRows(x, 0);
      const y = clone(x);
      return [x, y];
    })();
    a.clock = 3;
    b.clock = 4;
    b.users.u_new = { id: "u_new", email: "n@x.y", username: "newbie", passHash: "", salt: "s", verified: true, role: "user", demo: false };
    const once = mergeDatasets(a, b);
    const twice = mergeDatasets(once, structuredClone(once));
    expect(sameDataset(twice, once)).toBe(true);
  });
});
