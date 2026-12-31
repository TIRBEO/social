"use client";

import { useState } from "react";
import Link from "next/link";
import { MagnifyingGlass, UsersThree } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import type { Profile } from "@/lib/data/types";

type Tab = "following" | "followers" | "discover";

export default function FollowsPage() {
  const { me, suggestions } = useStore();
  const [tab, setTab] = useState<Tab>("discover");
  const [query, setQuery] = useState("");

  const following = useLoad(
    () => (me ? getDataSource().listFollowing(me.id) : Promise.resolve([])),
    [me?.id],
  );
  const followers = useLoad(
    () => (me ? getDataSource().listFollowers(me.id) : Promise.resolve([])),
    [me?.id],
  );
  const discover = useLoad(() => getDataSource().listSuggestions(), []);

  const people: Profile[] =
    tab === "following"
      ? (following.data ?? [])
      : tab === "followers"
        ? (followers.data ?? [])
        : suggestions.length > 0
          ? suggestions
          : (discover.data ?? []);

  const loading =
    tab === "following" ? following.loading : tab === "followers" ? followers.loading : discover.loading;
  const error =
    tab === "following" ? following.error : tab === "followers" ? followers.error : discover.error;
  const reload =
    tab === "following" ? following.reload : tab === "followers" ? followers.reload : discover.reload;

  const lower = query.trim().toLowerCase();
  const filtered = people.filter(
    (p) =>
      !lower ||
      p.displayName.toLowerCase().includes(lower) ||
      p.username.toLowerCase().includes(lower),
  );

  return (
    <>
      <PageHeader title="Following" subtitle="People in your corner of Tirbeo" />

      <div className="s-tabs" role="tablist" aria-label="People">
        {(
          [
            ["discover", "Discover"],
            ["following", `Following${following.data ? ` · ${following.data.length}` : ""}`],
            ["followers", `Followers${followers.data ? ` · ${followers.data.length}` : ""}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`s-tab${tab === id ? " is-active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="p-4 pb-2">
        <div className="s-search-wrap mb-0">
          <MagnifyingGlass className="s-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people"
            aria-label="Search people"
            className="s-search-input"
          />
        </div>
      </div>

      {loading && people.length === 0 ? (
        <PageLoading label="Loading people" />
      ) : error && people.length === 0 ? (
        <PageError message={error} onRetry={() => void reload()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<UsersThree size={28} />}
          title={query.trim() ? "No matches" : tab === "following" ? "You are not following anyone yet" : tab === "followers" ? "No followers yet" : "No suggestions right now"}
          text={query.trim() ? "Try a different name or handle." : "Discover interesting people and follow them to see their posts."}
        />
      ) : (
        <ul className="list-none">
          {filtered.map((p) => {
            const isMe = me?.id === p.id;
            return (
              <li key={p.id} className="s-row items-start">
                <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-start gap-3 no-underline">
                  <Avatar src={p.avatarUrl} alt="" size={46} mediaId={p.avatarMediaId} />
                  <span className="s-row-main">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="s-row-title text-fg">{p.displayName}</span>
                      {isMe && <span className="s-badge">You</span>}
                    </span>
                    <span className="s-row-sub">@{p.username}</span>
                    {p.bio && <span className="mt-1 line-clamp-2 text-footnote text-text-2">{p.bio}</span>}
                  </span>
                </Link>
                {!isMe && <FollowButton targetId={p.id} small />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
