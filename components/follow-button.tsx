"use client";

import { useState } from "react";
import { useStore } from "@/lib/data/data-provider";

export function FollowButton({
  user,
  targetId,
  small,
}: {
  user?: { id?: string; username?: string; handle?: string };
  targetId?: string;
  small?: boolean;
}) {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const id = targetId ?? user?.id;
  const resolvedId =
    id ??
    Object.values(store.profilesById ?? {}).find(
      (p) => p.username.toLowerCase() === (user?.username ?? user?.handle?.replace(/^@/, "") ?? "").toLowerCase(),
    )?.id;
  const isFollowing = !!resolvedId && !!store.me && store.me.followingIds.includes(resolvedId);

  return (
    <button
      type="button"
      disabled={busy || !resolvedId}
      onClick={async () => {
        if (!resolvedId || busy) return;
        setBusy(true);
        try {
          await store.toggleFollow(resolvedId);
        } finally {
          setBusy(false);
        }
      }}
      className={`s-follow-btn${isFollowing ? " is-following" : ""}${small ? " is-small" : ""}`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}

export function PersonRow({ user, targetId }: { user?: any; targetId?: string }) {
  return (
    <div className="s-row">
      <img src={user?.avatarUrl || "/default-avatar.svg"} alt="" className="s-avatar-md" />
      <div className="s-row-main">
        <span className="s-row-title">{user?.displayName ?? "User"}</span>
        <span className="s-row-sub">@{user?.username ?? "user"}</span>
      </div>
      <FollowButton user={user} targetId={targetId} small />
    </div>
  );
}
