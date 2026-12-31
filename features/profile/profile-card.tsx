"use client";

import Link from "next/link";
import { useStore } from "@/lib/data/data-provider";
import { Avatar } from "@/components/avatar";

export function ProfileCard() {
  const { me } = useStore();
  if (!me) return null;
  return (
    <section className="s-rail-card">
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Avatar src={me.avatarUrl} alt="" size={48} mediaId={me.avatarMediaId} />
          <div className="min-w-0">
            <p className="truncate text-small font-semibold">{me.displayName}</p>
            <p className="truncate text-footnote text-text-4">@{me.username}</p>
          </div>
        </div>
        {me.bio && <p className="mt-3 text-footnote leading-relaxed text-text-2">{me.bio}</p>}
        <div className="mt-3 flex gap-4 text-footnote text-text-3">
          <span>
            <b className="text-fg">{me.followingIds.length}</b> Following
          </span>
          <span>
            <b className="text-fg">{me.followerIds.length}</b> Followers
          </span>
        </div>
        <Link
          href="/settings/profile"
          className="mt-3 flex h-9 w-full items-center justify-center rounded-full bg-fill text-footnote font-semibold text-fg hover:bg-fill-hover"
        >
          Edit profile
        </Link>
      </div>
    </section>
  );
}
