"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { resolveAvatar } from "@/components/avatar";
import { Users } from "@tirbeo/design-tokens";
import { ProfileHoverCard } from "@/components/profile-hover-card";
import { ProfileHoverName } from "@/components/profile-hover-name";
import { ProfileLinksMore } from "@/components/profile-links-more";
import { useStore } from "@/lib/data/data-provider";
import type { Profile } from "@/lib/data/types";
import { linkHref, linkLabel, splitProfileLinks } from "@/lib/format";

export function FollowButton({ user, targetId, small }: { user?: any; targetId?: string; small?: boolean }) {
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
      disabled={busy}
      onClick={async () => {
        if (!resolvedId) return;
        setBusy(true);
        try {
          await store.toggleFollow(resolvedId);
        } finally {
          setBusy(false);
        }
      }}
      className={`x-follow-btn${isFollowing ? " is-following" : ""}${small ? " x-follow-btn--sm" : ""}`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}

export function PersonRow({ user, targetId }: { user?: any; targetId?: string }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src={resolveAvatar(user?.avatarUrl)}
        alt=""
        className="x-avatar"
        style={{ width: 40, height: 40 }}
        onError={(e) => { e.currentTarget.src = "/default-avatar.svg"; }}
      />
      <div className="flex-1 min-w-0">
        <div className="x-user-name">{user?.name ?? "User"}</div>
        <div className="x-user-handle">{user?.handle ?? "@user"}</div>
      </div>
      <FollowButton user={user} targetId={targetId} small />
    </div>
  );
}
