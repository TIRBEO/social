"use client";

import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ProfileLinksMore } from "@/components/profile-links-more";
import type { Profile } from "@/lib/data/types";
import { absoluteDate, linkHref, linkLabel, splitProfileLinks } from "@/lib/format";

/* The profile card: name, @handle, bio, counts — Threads' header block. */

export function ProfileHeader({
  profile,
  isMe,
  followSlot,
  postsCount,
}: {
  profile: Profile;
  isMe?: boolean;
  /** Follow control rendered by the page — keeps this component cycle-free. */
  followSlot?: React.ReactNode;
  postsCount?: number;
}) {
  return (
    <header className="th-profile-head">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={profile.avatarUrl} alt="" size={76} mediaId={profile.avatarMediaId} />
          <div className="min-w-0">
            <h1 className="th-profile-name truncate">{profile.displayName}</h1>
            <p className="th-profile-handle truncate">@{profile.username}</p>
            {profile.isPrivate && <p className="text-footnote text-text-4">Private account</p>}
          </div>
        </div>
        {!isMe && followSlot}
      </div>
      {profile.bio && <p className="th-profile-bio">{profile.bio}</p>}
      <div className="th-profile-stats">
        <span>
          <b>{typeof postsCount === "number" ? postsCount : "-"}</b> Posts
        </span>
        <span>
          <b>{profile.followingIds.length}</b> Following
        </span>
        <span>
          <b>{profile.followerIds.length}</b>{" "}
          {profile.followerIds.length === 1 ? "Follower" : "Followers"}
        </span>
      </div>
      {(profile.location || profile.website) && (
        <div className="th-profile-meta">
          {profile.location && (
            <Link href="#location-map" className="th-profile-meta-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 21s-7-7.5-7-12a7 7 0 1 1 14 0c0 4.5-7 12-7 12z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
              {profile.location}
            </Link>
          )}
          {(() => {
            const links = splitProfileLinks(profile.website);
            const first = links[0];
            if (!first) return null;
            return (
              <>
                <a href={linkHref(first)} target="_blank" rel="noopener me" className="th-profile-meta-item th-profile-meta-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  {linkLabel(first)}
                </a>
                {links.length > 1 && <ProfileLinksMore links={links.slice(1)} />}
              </>
            );
          })()}
        </div>
      )}
      {profile.joinedAt && (
        <div className="th-profile-meta">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          Joined {absoluteDate(profile.joinedAt, { month: "long", year: "numeric" })}
        </div>
      )}
      <Link href={`/u/${profile.username}/follows`} className="text-link mt-2 inline-block text-sm">
        View followers &amp; following
      </Link>
    </header>
  );
}
