/**
 * Follow relationships shown on the suggestion rail and in the profile hover
 * card. Only the *target's* privacy decides whether following needs approval:
 * a public account is followed immediately, a private one needs a request.
 * That also means two private accounts still exchange a single request — the
 * direction (who asks whom) never doubles up.
 */
export type FollowState = "none" | "requested" | "following";

export const FOLLOW_STORAGE_KEY = "tirbeo.social.rail.follows";

/** What one click on the follow control does. */
export function nextFollowState(current: FollowState, targetIsPrivate: boolean): FollowState {
  if (current !== "none") return current;
  return targetIsPrivate ? "requested" : "following";
}

/** Cancelling a pending request or unfollowing both return to "none". */
export function clearFollowState(): FollowState {
  return "none";
}

export type FollowMap = Record<string, FollowState>;

export function readFollowMap(): FollowMap {
  try {
    const raw = localStorage.getItem(FOLLOW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const out: FollowMap = {};
    for (const [handle, state] of Object.entries(parsed as Record<string, unknown>)) {
      if (state === "requested" || state === "following") out[handle] = state;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeFollowMap(map: FollowMap): void {
  try {
    localStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage may be blocked; state simply does not survive the reload */
  }
}

export function stateFor(map: FollowMap, handle: string): FollowState {
  return map[handle] ?? "none";
}

export function withState(map: FollowMap, handle: string, state: FollowState): FollowMap {
  const next = { ...map };
  if (state === "none") delete next[handle];
  else next[handle] = state;
  return next;
}
