"use client";

import Link from "next/link";
import { CalendarBlank, LinkSimple, MapPin } from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar";
import { ProfileLinksMore } from "@/components/profile-links-more";
import type { Profile } from "@/lib/data/types";
import { absoluteDate, linkHref, linkLabel, splitProfileLinks } from "@/lib/format";

export function ProfileHeader({
  profile,
  isMe,
  followSlot,
  postsCount,
}: {
  profile: Profile;
  isMe?: boolean;
  followSlot?: React.ReactNode;
  postsCount?: number;
}) {
  const links = splitProfileLinks(profile.website);
  const first = links[0];

  return (
    <header className="s-profile-head">
      <div className="s-profile-top">
        <Avatar src={profile.avatarUrl} alt="" size={80} mediaId={profile.avatarMediaId} />
        {!isMe ? followSlot : null}
      </div>
      <h1 className="s-profile-name">{profile.displayName}</h1>
      <p className="s-profile-handle">@{profile.username}</p>
      {profile.isPrivate && <p className="mt-1 text-footnote text-text-4">Private account</p>}
      {profile.bio && <p className="s-profile-bio">{profile.bio}</p>}

      <div className="s-profile-meta">
        {profile.location && (
          <Link href={`/map?loc=${encodeURIComponent(profile.location)}`} className="inline-flex items-center gap-1">
            <MapPin size={15} /> {profile.location}
          </Link>
        )}
        {first && (
          <>
            <a href={linkHref(first)} target="_blank" rel="noopener me" className="inline-flex items-center gap-1">
              <LinkSimple size={15} /> {linkLabel(first)}
            </a>
            {links.length > 1 && <ProfileLinksMore links={links.slice(1)} />}
          </>
        )}
        {profile.joinedAt && (
          <span className="inline-flex items-center gap-1">
            <CalendarBlank size={15} /> Joined {absoluteDate(profile.joinedAt, { month: "long", year: "numeric" })}
          </span>
        )}
      </div>

      <div className="s-profile-stats">
        <span>
          <b>{typeof postsCount === "number" ? postsCount : "—"}</b> Posts
        </span>
        <Link href={`/u/${profile.username}/follows?tab=following`}>
          <b>{profile.followingIds.length}</b> Following
        </Link>
        <Link href={`/u/${profile.username}/follows`}>
          <b>{profile.followerIds.length}</b> {profile.followerIds.length === 1 ? "Follower" : "Followers"}
        </Link>
      </div>
    </header>
  );
}
