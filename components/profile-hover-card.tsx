"use client";

import { useStore } from "@/lib/data/data-provider";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/avatar";
import type { Profile } from "@/lib/data/types";
import type { CSSProperties } from "react";
import { absoluteDate } from "@/lib/format";

const compact = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return `${n}`;
};

export function ProfileHoverCard({
  profile,
  verified,
  org,
  staff,
  owner,
  founder,
  postsCount,
  followerCount,
  followingCount,
  onOpenProfile,
  onMessage,
  onMouseEnter,
  onMouseLeave,
  style,
}: {
  profile: Profile;
  verified?: boolean;
  org?: "x" | "gov";
  staff?: boolean;
  owner?: boolean;
  founder?: boolean;
  postsCount?: number;
  followerCount?: number;
  followingCount?: number;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  onMessage?: (username: string) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  style?: CSSProperties;
}) {
  const { me, profilesById, toggleFollow } = useStore();
  const [pending, setPending] = useState(false);
  const layerRef = useRef<HTMLDivElement | null>(null);

  /* The placement estimate cannot know the final card height, so once it is
     rendered, nudge it back inside the viewport. Committing this before paint
     keeps the card from flashing off-screen. */
  useLayoutEffect(() => {
    const el = layerRef.current;
    if (!el) return;
    el.style.transform = "";
    const rect = el.getBoundingClientRect();
    const pad = 12;
    let dx = 0;
    let dy = 0;
    if (rect.right > window.innerWidth - pad) dx = window.innerWidth - pad - rect.right;
    if (rect.left + dx < pad) dx = pad - rect.left;
    if (rect.bottom > window.innerHeight - pad) dy = window.innerHeight - pad - rect.bottom;
    if (rect.top + dy < pad) dy = pad - rect.top;
    if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`;
  }, [style]);

  /* Suggestion rows build lightweight profiles whose id is the handle, not the
     real user id. Resolve the store profile so Follow actually persists. */
  const realProfile =
    profilesById[profile.id] ??
    Object.values(profilesById).find(
      (p) => p.username.toLowerCase() === profile.username.toLowerCase(),
    );
  const targetId = realProfile?.id ?? profile.id;
  /* Nothing in the store to follow yet: still let the button respond. */
  const [localFollowing, setLocalFollowing] = useState(false);
  const isFollowing = realProfile
    ? !!me && me.followingIds.includes(targetId)
    : localFollowing;
  const followerIds = profile.followerIds ?? [];
  const followingIds = profile.followingIds ?? [];
  const mutualIds = me ? followerIds.filter((id) => me.followingIds.includes(id)) : [];
  const mutuals = mutualIds.map((id) => profilesById[id]).filter((p): p is Profile => !!p);

  const displayName = profile.displayName;
  const handle = `@${profile.username}`;
  const followers = followerCount ?? followerIds.length;
  const following = followingCount ?? followingIds.length;

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return createPortal(
    /* The positioning wrapper is deliberately unzoomed: `zoom` on .phc-card
       would otherwise scale the fixed top/left offsets and detach the panel
       from the hovered name. */
    <div
      ref={layerRef}
      className="phc-layer"
      style={style}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        className="phc-card"
        role="dialog"
        aria-label={`Profile preview for ${displayName}`}
        onClick={stop}
      >
      <div className="phc-head">
        <button
          type="button"
          className="phc-avatar-btn"
          aria-label={`Open profile of ${displayName}`}
          onClick={() => onOpenProfile(profile.username)}
        >
          <Avatar src={profile.avatarUrl} alt="" size={48} mediaId={profile.avatarMediaId} />
        </button>
        <div className="phc-id">
          <div className="phc-name">
            <button
              type="button"
              className="phc-display-name"
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }}
              onClick={() => onOpenProfile(profile.username)}
            >
              {displayName}
            </button>
            {owner ? (
              <svg className="x-verify-icon" viewBox="0 0 24 24" width={18} height={18} aria-label="Owner" role="img">
                <path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
              </svg>
            ) : staff ? (
              <svg className="x-verify-icon" viewBox="0 0 24 24" width={18} height={18} aria-label="Staff" role="img">
                <path fill="#e0245e" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
              </svg>
            ) : founder ? (
              <svg className="x-verify-icon" viewBox="0 0 24 24" width={18} height={18} aria-label="Founder" role="img">
                <path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
              </svg>
            ) : verified ? (
              <svg className="x-verify-icon" viewBox="0 0 24 24" width={18} height={18} aria-label="Verified" role="img">
                <path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
              </svg>
            ) : null}
            {org === "x" && (
              <span className="x-badge-x" aria-label="X">
                𝕏
              </span>
            )}
            {org === "gov" && (
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/2/23/Emblem_of_Nepal.svg"
                alt="Nepal Gov"
                className="x-org-icon"
              />
            )}
          </div>
          <div className="phc-handle">{handle}</div>
        </div>
      </div>

      {profile.bio && <p className="phc-bio">{profile.bio}</p>}

      <div className="phc-stats">
        <span className="phc-stat">
          <b>{compact(following)}</b> Following
        </span>
        <span className="phc-dot" aria-hidden="true" />
        <span className="phc-stat">
          <b>{compact(followers)}</b> Followers
        </span>
        {typeof postsCount === "number" && (
          <>
            <span className="phc-dot" aria-hidden="true" />
            <span className="phc-stat">
              <b>{compact(postsCount)}</b> Posts
            </span>
          </>
        )}
      </div>

      {(profile.location || profile.website) && (
        <div className="phc-meta">
          {profile.location && (
            <span className="phc-meta-item" style={{ color: "#71767b" }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {profile.location}
            </span>
          )}
          {profile.website && (
            <a
              href={/^https?:\/\//.test(profile.website) ? profile.website : `https://${profile.website}`}
              target="_blank"
              rel="noopener me"
              className="phc-meta-item"
              style={{ color: "#1d9bf0" }}
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2" />
                <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2" />
              </svg>
              {profile.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
        </div>
      )}
      {profile.joinedAt && (
        <div className="phc-meta" style={{ marginTop: 8 }}>
          <span className="phc-meta-item" style={{ color: "#71767b" }}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            Joined {absoluteDate(profile.joinedAt, { month: "long", year: "numeric" })}
          </span>
        </div>
      )}

      {mutuals.length > 0 && (
        <div className="phc-mutual">
          <div className="phc-mutual-avatars">
            {mutuals.slice(0, 3).map((m) => (
              <img key={m.id} src={m.avatarUrl} alt="" className="phc-mutual-avatar" />
            ))}
          </div>
          <span>
            Followed by {mutuals.length} {mutuals.length === 1 ? "person" : "people"} you follow
          </span>
        </div>
      )}

      <div className="phc-actions">
        <button
          type="button"
          className={`phc-follow${isFollowing ? " is-following" : ""}${pending ? " is-pending" : ""}`}
          aria-label={isFollowing ? `Unfollow ${displayName}` : `Follow ${displayName}`}
          disabled={pending}
          onMouseDown={(e) => e.stopPropagation()}
           onClick={async (e) => {
             e.stopPropagation();
             e.preventDefault();
             onMouseEnter?.();
             setPending(true);
            try {
              if (realProfile) await toggleFollow(targetId);
              else setLocalFollowing((v) => !v);
            } catch {
              if (!realProfile) setLocalFollowing((v) => !v);
            } finally {
              setPending(false);
            }
          }}
        >
          {isFollowing ? "Following" : pending ? "Following" : "Follow"}
        </button>
        {onMessage && (
          <button
            type="button"
            className="phc-message"
            aria-label={`Message ${displayName}`}
            onClick={() => onMessage(profile.username)}
          >
            Message
          </button>
        )}
      </div>
    </div>
    </div>,
    document.body,
  );
}
