import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FOLLOW_STORAGE_KEY,
  nextFollowState,
  readFollowMap,
  stateFor,
  withState,
  writeFollowMap,
} from "./follow-state";

/* Node has no localStorage; a tiny in-memory one is enough for the store round-trip. */
function makeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", makeStorage());
});

describe("nextFollowState", () => {
  it("follows a public account straight away", () => {
    expect(nextFollowState("none", false)).toBe("following");
  });

  it("asks a private account instead", () => {
    expect(nextFollowState("none", true)).toBe("requested");
  });

  it("never sends a second request — one click is one request", () => {
    expect(nextFollowState("requested", true)).toBe("requested");
    expect(nextFollowState("requested", false)).toBe("requested");
  });

  it("does not re-follow an account that is already followed", () => {
    expect(nextFollowState("following", true)).toBe("following");
    expect(nextFollowState("following", false)).toBe("following");
  });
});

describe("follow map", () => {
  it("defaults to none", () => {
    expect(stateFor({}, "@nobody")).toBe("none");
  });

  it("drops the entry when a follow is cleared", () => {
    const followed = withState({}, "@a", "following");
    expect(stateFor(followed, "@a")).toBe("following");
    const cleared = withState(followed, "@a", "none");
    expect(stateFor(cleared, "@a")).toBe("none");
    expect(Object.keys(cleared)).toHaveLength(0);
  });

  it("survives a reload", () => {
    writeFollowMap({ "@a": "following", "@b": "requested" });
    expect(readFollowMap()).toEqual({ "@a": "following", "@b": "requested" });
  });

  it("ignores unknown or corrupt stored values", () => {
    localStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify({ "@a": "following", "@b": "banana", "@c": 3 }));
    expect(readFollowMap()).toEqual({ "@a": "following" });

    localStorage.setItem(FOLLOW_STORAGE_KEY, "{not json");
    expect(readFollowMap()).toEqual({});
  });

  it("does not throw when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readFollowMap()).toEqual({});
    expect(() => writeFollowMap({ "@a": "following" })).not.toThrow();
  });
});
