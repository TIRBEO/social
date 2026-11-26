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
import { FollowButton } from "@/components/follow-button";

function parseCount(s?: string): number | undefined {
  if (!s) return undefined;
  const m = s.trim().replace(/,/g, "").match(/^([\d.]+)\s*([KMB]?)$/i);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  const mult = m[2].toUpperCase() === "K" ? 1e3 : m[2].toUpperCase() === "M" ? 1e6 : m[2].toUpperCase() === "B" ? 1e9 : 1;
  return Math.round(n * mult);
}

function SuggestFollowBtn({
  handle,
  profileId,
  name,
  avatar: avatarProp,
  verified,
  org,
  staff,
  owner,
  founder,
}: {
  handle: string;
  profileId?: string;
  name?: string;
  avatar?: string;
  verified?: boolean;
  org?: "x" | "gov" | undefined;
  staff?: boolean;
  owner?: boolean;
  founder?: boolean;
}) {
  const store = useStore();
  const [animating, setAnimating] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [localFollowing, setLocalFollowing] = useState(false);
  const avatar = avatarProp || "/default-avatar.svg";

  const resolvedId =
    profileId ??
    Object.values(store.profilesById ?? {}).find(
      (p) => p.username.toLowerCase() === handle.replace(/^@/, "").toLowerCase(),
    )?.id;

  const storeFollowing =
    !!resolvedId && !!store.me && store.me.followingIds.includes(resolvedId);

  const isFollowing = resolvedId ? storeFollowing : localFollowing;

  const handleClick = async () => {
    if (isFollowing) {
      setShowConfirm(true);
      return;
    }
    setAnimating(true);
    if (resolvedId) {
      try {
        await store.toggleFollow(resolvedId);
      } catch {
        setLocalFollowing(true);
      }
    } else {
      setLocalFollowing(true);
    }
    setTimeout(() => setAnimating(false), 300);
  };

  const confirmUnfollow = async () => {
    setShowConfirm(false);
    setAnimating(true);
    if (resolvedId) {
      try {
        await store.toggleFollow(resolvedId);
      } catch {
        setLocalFollowing(false);
      }
    } else {
      setLocalFollowing(false);
    }
    setTimeout(() => setAnimating(false), 300);
  };
  const cancelRequest = () => {
    setShowConfirm(false);
  };

  return (
    <>
      <button
        type="button"
        className={`x-follow-btn x-follow-btn--sm${isFollowing ? " is-following" : ""}${animating ? " is-animating" : ""}`}
        onClick={handleClick}
      >
        {isFollowing ? "Following" : "Follow"}
      </button>
      {showConfirm && (
        <div className="x-unfollow-overlay" onClick={() => setShowConfirm(false)}>
          <div
            className="x-unfollow-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unfollow-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="x-unfollow-head">
              <div style={{ position: "relative", display: "inline-block" }}>
                <img src={avatar} alt="" className="x-unfollow-avatar" />
                {(verified || org === "x" || org === "gov" || staff || owner || founder) && (
                  <span
                    style={{
                      position: "absolute",
                      right: 4,
                      bottom: 4,
                      width: 32,
                      height: 32,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: "50%",
                      background: "#000",
                      border: "2px solid #000",
                    }}
                    aria-hidden="true"
                  >
                    {owner ? (
                      <svg viewBox="0 0 24 24" width="22" height="22"><path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" /></svg>
                    ) : staff ? (
                      <svg viewBox="0 0 24 24" width="22" height="22"><path fill="#e0245e" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" /></svg>
                    ) : founder ? (
                      <svg viewBox="0 0 24 24" width="22" height="22"><path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" /></svg>
                    ) : verified ? (
                      <svg viewBox="0 0 24 24" width="22" height="22"><path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" /></svg>
                    ) : org === "x" ? (
                      <span style={{ color: "#fff", fontWeight: 800, fontSize: 18 }}>𝕏</span>
                    ) : org === "gov" ? (
                      <img src="https://upload.wikimedia.org/wikipedia/commons/2/23/Emblem_of_Nepal.svg" alt="" style={{ width: 22, height: 22 }} />
                    ) : null}
                  </span>
                )}
              </div>
              <h3 id="unfollow-title" className="x-unfollow-title">Unfollow {handle}?</h3>
              <p className="x-unfollow-name">{name ?? handle.replace("@", "")}</p>
              <p className="x-unfollow-meta">
                <span>Friends</span>
                <span className="x-unfollow-dot" aria-hidden="true">·</span>
                <span>Followed since Nov 2026</span>
              </p>
            </div>

            <p className="x-unfollow-body">Their posts will no longer show up in your Following timeline. You can still view their profile, unless their posts are protected.</p>

            <div className="x-unfollow-actions">              <button type="button" className="x-unfollow-btn is-cancel" onClick={cancelRequest}>
                Done
              </button>
              <button type="button" className="x-unfollow-btn x-unfollow-btn--danger" onClick={confirmUnfollow}>
                {isFollowing ? "Stop following" : "Cancel request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PeopleWorthKnowing() {
  const store = useStore();
  const recommendations = [
    { name: "Sherrilyn Ifill", handle: "@sherrilynifill", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/sherrilynifill.jpg", bio: "Civil rights lawyer & law professor. Former President & Director-Counsel of the NAACP Legal Defense & Educational Fund, Inc. Posts are my own.", following: "0", followers: "312K", location: "New York, NY", website: "naacpldf.org", joinedAt: "2010-06-01T00:00:00Z" },
    { name: "Mahabir Pun", handle: "@MahabirPun", verified: true, staff: true, owner: false, founder: true, org: "gov", avatar: "/avatars/mahabirpun.jpg", bio: "Chairperson, National Innovation Center (राष्ट्रिय आविष्कार केन्द्र)", following: "1,226", followers: "294.1K" },
    { name: "Nepal Police", handle: "@NepalPoliceHQ", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/nepalpolicehq.png" },
    { name: "Elon Musk", handle: "@elonmusk", verified: true, staff: false, owner: false, founder: false, org: "x", avatar: "/default-avatar.svg" },
    { name: "Milo Chen", handle: "@milo", verified: false, staff: false, owner: false, founder: false, avatar: "/avatars/milo.jpg" },
    { name: "Cristiano Ronaldo", handle: "@Cristiano", verified: true, staff: false, owner: false, founder: false, org: "x", avatar: "/avatars/cristiano.jpg" },
    { name: "Narendra Modi", handle: "@narendramodi", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/narendramodi.jpg" },
    { name: "Kathmandu Post", handle: "@kathmandupost", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/kathmandupost.jpg" },
    { name: "Nepal Cricket", handle: "@NepalCricket", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/nepalcricket.png" },
    { name: "Sandeep Lamichhane", handle: "@Sandeep25", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/sandeep25.jpg" },
    { name: "Gagan Thapa", handle: "@GaganThapa", verified: true, staff: false, owner: false, founder: false, avatar: "/avatars/gaganthapa.jpg" },
  ];
  const news = [
    { title: "Nvidia CEO Huang Faces New Affair Allegations Amid Board Ouster Talks", meta: "14 hours ago · News · 342.7K posts", author: "Jensen Huang", avatar: "/avatars/jensenhuang.jpg", banner: "/avatars/news-nvidia.jpg" },
    { title: "David Raya Tops Votes in 2026 FIFPRO World 11 as Ballon d’Or Winner Misses Out", meta: "3 days ago · Sports · 279K posts", author: "David Raya", avatar: "/avatars/davidraya.jpg", banner: "/avatars/news-arsenal.jpg" },
    { title: "Elizabeth Olsen Returns as Scarlet Witch in VisionQuest Finale", meta: "2 days ago · Entertainment · 1.3M posts", author: "Elizabeth Olsen", avatar: "/avatars/elizabetholsen.jpg", banner: "/avatars/news-olsen.jpg" },
  ];
  const communities = [
    { title: "c/Nepal", members: "84.2K members" },
    { title: "c/Cricket", members: "1.2M members" },
    { title: "c/NextJS", members: "96.4K members" },
    { title: "c/Pokhara", members: "12.8K members" },
  ];
  const [sectionOrder, setSectionOrder] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("tirbeo.social.sidebar.order.v5");
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return ["whoToFollow", "todaysNews", "communities"];
  });
  const [sections, setSections] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("tirbeo.social.sidebar.sections.v5");
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return { whoToFollow: true, todaysNews: true, communities: true };
  });

  useEffect(() => {
    try {
      localStorage.setItem("tirbeo.social.sidebar.order.v5", JSON.stringify(sectionOrder));
    } catch {
      /* ignore */
    }
  }, [sectionOrder]);
  useEffect(() => {
    try {
      localStorage.setItem("tirbeo.social.sidebar.sections.v5", JSON.stringify(sections));
    } catch {
      /* ignore */
    }
  }, [sections]);
  const router = useRouter();
  const [hovered, setHovered] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null);
  const openHoverTimer = useRef<number | null>(null);
  const closeHoverTimer = useRef<number | null>(null);
  const hoverAnchor = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!hovered) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".phc-card, .x-hover-card")) return;
      setHovered(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [hovered]);

  useEffect(() => {
    if (!hovered) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setHovered(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hovered]);

  /* Keep the open card glued to its row on scroll instead of closing it. */
  useEffect(() => {
    if (!hovered) return;
    const anchor = hoverAnchor.current;
    if (!anchor) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = anchor.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setHovered(null);
        return;
      }
      setHoverRect(rect);
    };
    update();
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [hovered]);


  return (
    <>
      {sectionOrder.map((key) => {
        if (!sections[key]) return null;
        if (key === "whoToFollow") return (
          <section key={key} className="x-widget x-widget--blue">
            <div className="x-widget-head"><h2>People worth knowing</h2></div>
            <ul className="x-follow-list">
              {recommendations.slice(0, 4).map((r) => (
                <li key={r.handle} className="x-follow-row"
                >
                  <ProfileHoverName
                    profile={(() => {
                      const sp = Object.values(store.profilesById ?? {}).find(
                        (p) => p.username.toLowerCase() === r.handle.replace(/^@/, "").toLowerCase(),
                      );
                      return {
                        id: sp?.id ?? r.handle,
                        username: r.handle.replace(/^@/, ""),
                        displayName: r.name,
                        bio: r.bio ?? sp?.bio ?? "",
                        avatarUrl: r.avatar,
                        avatarMediaId: sp?.avatarMediaId,
                        location: r.location ?? sp?.location,
                        website: r.website ?? sp?.website,
                        joinedAt: r.joinedAt ?? sp?.joinedAt ?? "",
                        isPrivate: false,
                        replyPolicy: "everyone" as const,
                        mentionPolicy: "everyone" as const,
                        followerIds: sp?.followerIds ?? [],
                        followingIds: sp?.followingIds ?? [],
                      } as unknown as Profile;
                    })()}
                    verified={!!r.verified}
                    followerCount={parseCount(r.followers)}
                    followingCount={parseCount(r.following)}
                  >
                    <img
                      src={r.avatar}
                      alt=""
                      className="x-follow-avatar"
                    />
                  </ProfileHoverName>
                  <div className="x-follow-info">
                    <div className="x-follow-name">
                      <ProfileHoverName
                        profile={(() => {
                          const sp = Object.values(store.profilesById ?? {}).find(
                            (p) => p.username.toLowerCase() === r.handle.replace(/^@/, "").toLowerCase(),
                          );
                          return {
                            id: sp?.id ?? r.handle,
                            username: r.handle.replace(/^@/, ""),
                            displayName: r.name,
                            bio: r.bio ?? sp?.bio ?? "",
                            avatarUrl: r.avatar,
                            avatarMediaId: sp?.avatarMediaId,
                            location: r.location ?? sp?.location,
                            website: r.website ?? sp?.website,
                            joinedAt: r.joinedAt ?? sp?.joinedAt ?? "",
                            isPrivate: false,
                            replyPolicy: "everyone" as const,
                            mentionPolicy: "everyone" as const,
                            followerIds: sp?.followerIds ?? [],
                            followingIds: sp?.followingIds ?? [],
                          } as unknown as Profile;
                        })()}
                        verified={!!r.verified}
                        followerCount={parseCount(r.followers)}
                        followingCount={parseCount(r.following)}
                      >
                        <span>{r.name}</span>
                      </ProfileHoverName>
                      {r.owner ? (
                        <svg className="x-verify-icon" viewBox="0 0 24 24" width={14} height={14} aria-label="Owner" role="img">
                          <path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
                        </svg>
                      ) : r.staff ? (
                        <svg className="x-verify-icon" viewBox="0 0 24 24" width={14} height={14} aria-label="Staff" role="img">
                          <path fill="#ff0000" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
                        </svg>
                      ) : r.founder ? (
                        <svg className="x-verify-icon" viewBox="0 0 24 24" width={14} height={14} aria-label="Founder" role="img">
                          <path fill="#fbbf24" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
                        </svg>
                      ) : r.verified ? (
                        <svg className="x-verify-icon" viewBox="0 0 24 24" aria-label="Verified" role="img">
                          <path fill="var(--x-blue)" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z" />
                        </svg>
                      ) : null}
                      {r.org === "x" && <span className="x-badge-x" aria-label="X">𝕏</span>}
                      {r.org === "gov" && (
                        <img src="https://upload.wikimedia.org/wikipedia/commons/2/23/Emblem_of_Nepal.svg" alt="Nepal Gov" className="x-org-icon" />
                      )}
                    </div>
                    <div className="x-follow-handle">{r.handle}</div>
                  </div>
                  <SuggestFollowBtn
                    handle={r.handle}
                    profileId={Object.values(store.profilesById ?? {}).find(
                      (p) => p.username.toLowerCase() === r.handle.replace(/^@/, "").toLowerCase(),
                    )?.id}
                    name={r.name}
                    avatar={r.avatar}
                    verified={!!r.verified}
                    org={r.org as "x" | "gov" | undefined}
                    staff={!!r.staff}
                    owner={!!r.owner}
                    founder={!!r.founder}
                  />
                </li>
              ))}
            </ul>
            <button type="button" className="x-show-more">Show more</button>
          </section>
        );
        if (key === "todaysNews") return (
          <section key={key} className="x-widget">
            <div className="x-widget-head"><h2>Trending News</h2></div>
            <ul className="x-news">
              {news.map((n) => (
                <li key={n.title} className="x-news-item" style={{ display: "flex", flexDirection: "row", gap: 12, alignItems: "center", padding: "12px 16px", overflow: "hidden" }}>
                  <div style={{ flex: "0 0 80%", minWidth: 0 }}>
                    <div className="x-news-title">{n.title}</div>
                    <div className="x-news-footer" style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                      <img src={n.avatar} alt="" className="x-news-avatar" style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }} />
                      <div style={{ minWidth: 0 }}>
                        <div className="x-news-meta" style={{ fontSize: 18 }}>{n.meta}</div>
                      </div>
                    </div>
                  </div>
                  {n.banner && (
                    <img src={n.banner} alt="" style={{ flex: "0 0 20%", maxWidth: 80, height: 56, objectFit: "cover", borderRadius: 8, marginLeft: "auto" }} />
                  )}
                </li>
              ))}
            </ul>
            <button type="button" className="x-show-more">Show more</button>
          </section>
        );
        if (key === "communities") return (
          <section key={key} className="x-widget">
            <div className="x-widget-head"><h2>Communities</h2></div>
            <ul className="x-comm-list">
              {communities.map((c) => (
                <li key={c.title} className="x-comm-item">
                  <div className="x-comm-icon">
                    <Users width={18} height={18} />
                  </div>
                  <div className="x-comm-info">
                    <div className="x-comm-title">{c.title}</div>
                    <div className="x-comm-meta">{c.members}</div>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="x-show-more">Show more</button>
          </section>
        );
        return null;
      })}

    </>
  );
}
