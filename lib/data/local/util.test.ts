import { describe, expect, it } from "vitest";
import { buildSeedDataset } from "./schema";
import type { Dataset } from "./schema";
import { canViewerSeePost, edge, extractHashtags, isFollowing, mentionsFromText, validateEmail, validatePassword, validateUsername } from "./util";

function base(): Dataset {
  const db = buildSeedDataset();
  for (const id of Object.keys(db.posts)) delete db.posts[id];
  return db;
}

const mk = (db: Dataset, id: string, authorId: string, extra: Partial<Dataset["posts"][string]> = {}) => {
  db.posts[id] = {
    id, authorId, text: "t", mediaIds: [], createdAt: "2026-01-01T00:00:00.000Z",
    visibility: "public", likeUserIds: [], commentIds: [], ...extra,
  };
};

describe("canViewerSeePost", () => {
  it("author always sees their own, private or not", () => {
    const db = base();
    db.profiles.u_nova.isPrivate = true;
    mk(db, "p_a", "u_nova", { visibility: "followers" });
    expect(canViewerSeePost(db, db.posts.p_a, "u_nova")).toBe(true);
  });

  it("signed-out visitors lose private/followers posts and keep public", () => {
    const db = base();
    mk(db, "p_pub", "u_nova");
    mk(db, "p_fol", "u_nova", { visibility: "followers" });
    expect(canViewerSeePost(db, db.posts.p_pub, null)).toBe(true);
    expect(canViewerSeePost(db, db.posts.p_fol, null)).toBe(false);
  });

  it("blocked either way hides everything", () => {
    const db = base();
    mk(db, "p_x", "u_nova");
    db.blocks[edge("u_milo", "u_nova")] = true;
    expect(canViewerSeePost(db, db.posts.p_x, "u_milo")).toBe(false);
    // reverse direction too
    delete db.blocks[edge("u_milo", "u_nova")];
    db.blocks[edge("u_nova", "u_milo")] = true;
    expect(canViewerSeePost(db, db.posts.p_x, "u_milo")).toBe(false);
  });

  it("suspended authors vanish", () => {
    const db = base();
    mk(db, "p_s", "u_nova");
    db.users.u_nova.suspendedAt = new Date().toISOString();
    expect(canViewerSeePost(db, db.posts.p_s, "u_milo")).toBe(false);
  });

  it("private needs follow edge OR approved request — pending does not count", () => {
    const db = base();
    db.profiles.u_ren.isPrivate = true;
    mk(db, "p_p", "u_ren", { visibility: "followers" });
    delete db.follows[edge("u_theo", "u_ren")];
    const key = edge("u_theo", "u_ren");
    db.followRequests[key] = { key, fromId: "u_theo", toId: "u_ren", status: "pending", at: "" };
    expect(canViewerSeePost(db, db.posts.p_p, "u_theo")).toBe(false);
    db.followRequests[key].status = "approved";
    expect(canViewerSeePost(db, db.posts.p_p, "u_theo")).toBe(true);
  });

  it("isFollowing reads the edge set", () => {
    const db = base();
    /* Seed edge is `${"u_nova"}:${ROOT_USER_ID}` — nova followed you, not the
       reverse. Assert both directions explicitly. */
    expect(isFollowing(db, "u_nova", "u_you")).toBe(true);
    expect(isFollowing(db, "u_you", "u_nova")).toBe(false);
  });
});

describe("text grammars", () => {
  it("extractHashtags handles Unicode letters and dedupes case-insensitively", () => {
    expect(extractHashtags("hello #Kathmandu #kathmandu #काठमाडौं #x1")).toEqual(["kathmandu", "काठमाडौं", "x1"]);
    expect(extractHashtags("no tags here")).toEqual([]);
  });

  it("mentionsFromText lowercases handles and ignores bare @", () => {
    expect(mentionsFromText("cc @Nova and @milo_9 @bad!")).toEqual(["nova", "milo_9", "bad"]);
    expect(mentionsFromText("@ alone")).toEqual([]);
  });
});

describe("validators", () => {
  it("username rules: length + charset", () => {
    expect(validateUsername("ok_user1")).toBe(null);
    expect(validateUsername("ab")).toContain("3–20");
    expect(validateUsername("Bad Name!")).toContain("3–20");
  });

  it("email rules", () => {
    expect(validateEmail("a@b.co")).toBe(null);
    expect(validateEmail("a@b")).not.toBe(null);
    expect(validateEmail("nope")).not.toBe(null);
  });

  it("password rules", () => {
    expect(validatePassword("passw0rd123")).toBe(null);
    expect(validatePassword("short1")).toContain("8");
    expect(validatePassword("allletters")).toContain("number");
  });
});
