import { describe, expect, it } from "vitest";
import { buildSeedDataset } from "./schema";
import { pushNotification, registerUserSync, threadKey, toggleFollowEdge } from "./reducers";
import { edge } from "./util";

describe("threadKey", () => {
  it("is order-independent", () => {
    expect(threadKey("u_b", "u_a")).toBe(threadKey("u_a", "u_b"));
    expect(threadKey("u_a", "u_b")).toBe("u_a:u_b");
  });
});

describe("toggleFollowEdge", () => {
  it("adds then removes symmetrically, in place", () => {
    const db = buildSeedDataset();
    toggleFollowEdge(db, "u_you", "u_nova"); // seed already follows nova? remove first
    const had = db.follows[edge("u_you", "u_nova")];
    toggleFollowEdge(db, "u_you", "u_theo");
    expect(db.follows[edge("u_you", "u_theo")]).toBe(true);
    toggleFollowEdge(db, "u_you", "u_theo");
    expect(db.follows[edge("u_you", "u_theo")]).toBeFalsy();
    void had;
  });
});

describe("pushNotification", () => {
  it("never notifies yourself", () => {
    const db = buildSeedDataset();
    pushNotification(db, "like", "u_nova", "u_nova");
    expect(db.notifications).toHaveLength(0);
  });

  it("honors the prefs matrix", () => {
    const db = buildSeedDataset();
    // Seed ships no prefs rows; ensurePrefs inside pushNotification creates one.
    delete db.prefs.u_nova;
    pushNotification(db, "like", "u_milo", "u_nova", "p_1");
    expect(db.notifications.some((n) => n.kind === "like" && n.targetId === "u_nova")).toBe(true);
    db.prefs.u_nova = { ...db.prefs.u_nova, notifyComments: false };
    pushNotification(db, "comment", "u_milo", "u_nova", "p_1");
    expect(db.notifications.some((n) => n.kind === "comment" && n.targetId === "u_nova")).toBe(false);
  });

  it("collapses repeat unread actor+kind+target into one refreshed row", () => {
    const db = buildSeedDataset();
    pushNotification(db, "like", "u_milo", "u_nova", "p_1");
    pushNotification(db, "like", "u_milo", "u_nova", "p_1");
    const hits = db.notifications.filter((n) => n.kind === "like" && n.actorId === "u_milo");
    expect(hits).toHaveLength(1);
  });
});

describe("registerUserSync", () => {
  const input = { email: "New@User.App", username: "new_user", displayName: "  New User  " };

  it("validates email/username and uniqueness in order", () => {
    const db = buildSeedDataset();
    expect(() => registerUserSync({ ...db }, { ...input, username: "NO!" }, "h", "s")).toThrow("invalid_username");
    expect(() => registerUserSync({ ...db }, { ...input, email: "not-an-email" }, "h", "s")).toThrow("invalid_email");
    expect(() => registerUserSync({ ...db }, { ...input, username: "nova" }, "h", "s")).toThrow("username_taken");
    expect(() => registerUserSync({ ...db }, { ...input, email: "nova@tirbeo.app" }, "h", "s")).toThrow("email_taken");
  });

  it("normalizes identity, files the verify mail, and preserves other rows", () => {
    const db = buildSeedDataset();
    const beforeUsers = Object.keys(db.users).length;
    const { userId } = registerUserSync(db, input, "hash", "salt");
    const u = db.users[userId];
    expect(u.email).toBe("new@user.app");
    expect(u.username).toBe("new_user");
    /* Node has no localStorage: testMode=false, keepGated=false -> auto-verified.
       The browser gate path is covered by the Playwright suites. */
    expect(u.verified).toBe(true);
    expect(db.profiles[userId].displayName).toBe("New User");
    expect(db.outbox.some((m) => m.link === `app://verify/${userId}`)).toBe(true);
    expect(Object.keys(db.users)).toHaveLength(beforeUsers + 1);
  });
});
