"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MagnifyingGlass, TrendUp, UsersThree } from "@phosphor-icons/react";
import { useStore } from "@/lib/data/data-provider";
import { getDataSource } from "@/lib/data";
import type { Community } from "@/lib/data/types";
import { FollowButton } from "@/components/follow-button";
import { Avatar } from "@/components/avatar";
import { useLoad } from "@/components/use-load";

export function RightSidebar() {
  const router = useRouter();
  const { suggestions } = useStore();
  const [query, setQuery] = useState("");

  const trends = useLoad(() => getDataSource().trendingHashtags(5), []);
  const communities = useLoad(() => getDataSource().listCommunities(), []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <aside aria-label="Sidebar">
      <form className="s-search-wrap" role="search" onSubmit={submit}>
        <MagnifyingGlass className="s-search-icon" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Tirbeo"
          aria-label="Search"
          className="s-search-input"
        />
      </form>

      <section className="s-rail-card">
        <div className="s-rail-head">
          <h2 className="s-rail-title">Trending in Nepal</h2>
          <Link href="/trending" className="s-rail-link">
            See all
          </Link>
        </div>
        {(trends.data ?? []).slice(0, 5).map((t) => (
          <Link key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`} className="s-trend-row">
            <span className="s-trend-meta">{t.count} posts</span>
            <span className="s-trend-tag">#{t.tag}</span>
          </Link>
        ))}
        {!trends.loading && (trends.data ?? []).length === 0 && (
          <p className="px-3.5 pb-3 text-footnote text-text-4">No trends yet.</p>
        )}
      </section>

      <section className="s-rail-card">
        <div className="s-rail-head">
          <h2 className="s-rail-title">Who to follow</h2>
          <Link href="/follows" className="s-rail-link">
            See all
          </Link>
        </div>
        {suggestions.slice(0, 4).map((p) => (
          <div key={p.id} className="s-row">
            <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar src={p.avatarUrl} alt="" size={40} mediaId={p.avatarMediaId} />
              <span className="s-row-main">
                <span className="s-row-title">{p.displayName}</span>
                <span className="s-row-sub">@{p.username}</span>
              </span>
            </Link>
            <FollowButton targetId={p.id} small />
          </div>
        ))}
        {suggestions.length === 0 && <p className="px-3.5 pb-3 text-footnote text-text-4">You are following everyone worth knowing.</p>}
      </section>

      <section className="s-rail-card">
        <div className="s-rail-head">
          <h2 className="s-rail-title">Communities</h2>
          <Link href="/communities" className="s-rail-link">
            See all
          </Link>
        </div>
        {((communities.data ?? []) as (Community & { memberCount?: number })[]).slice(0, 3).map((c) => (
          <Link key={c.id} href={`/communities/${c.id}`} className="s-row">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-text-3">
              <UsersThree size={18} />
            </span>
            <span className="s-row-main">
              <span className="s-row-title">{c.name}</span>
              <span className="s-row-sub">{c.memberCount ?? 0} members</span>
            </span>
          </Link>
        ))}
      </section>

      <p className="s-legal">
        <a href="#">Terms</a> · <a href="#">Privacy</a> · <a href="#">Cookies</a> · <Link href="/support">Support</Link>
        <br />© 2027 Tirbeo
      </p>
    </aside>
  );
}
