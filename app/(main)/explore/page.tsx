"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MagnifyingGlass, TrendUp, UsersThree } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { PostList } from "@/components/post-list";
import { PageError, PageLoading } from "@/components/empty-state";

export default function ExplorePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { suggestions } = useStore();
  const trends = useLoad(() => getDataSource().trendingHashtags(6), []);
  const communities = useLoad(() => getDataSource().listCommunities(), []);
  const posts = useLoad(() => getDataSource().listFeed("discover", undefined, 20), []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <>
      <PageHeader title="Explore" subtitle="What Nepal is talking about" />

      <div className="p-4 pb-2">
        <form className="s-search-wrap mb-0" role="search" onSubmit={submit}>
          <MagnifyingGlass className="s-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, posts and tags"
            aria-label="Search Tirbeo"
            className="s-search-input"
          />
        </form>
      </div>

      <section className="s-section">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="s-section-title mb-0 flex items-center gap-1.5">
            <TrendUp size={15} /> Trending
          </h2>
          <Link href="/trending" className="s-rail-link">
            See all
          </Link>
        </div>
        {(trends.data ?? []).length === 0 && !trends.loading ? (
          <p className="text-footnote text-text-4">No trends yet. Start a conversation with a #hashtag.</p>
        ) : (
          <div className="grid gap-0.5">
            {(trends.data ?? []).slice(0, 6).map((t) => (
              <Link key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`} className="s-row rounded-lg px-2">
                <span className="s-row-main">
                  <span className="s-row-title">#{t.tag}</span>
                  <span className="s-row-sub">{t.count} posts</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="s-section">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="s-section-title mb-0 flex items-center gap-1.5">
            <UsersThree size={15} /> Communities
          </h2>
          <Link href="/communities" className="s-rail-link">
            See all
          </Link>
        </div>
        {communities.loading && !communities.data ? (
          <PageLoading label="Loading communities" />
        ) : (communities.data ?? []).length === 0 ? (
          <p className="text-footnote text-text-4">No communities yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {(communities.data ?? []).slice(0, 4).map((c) => (
              <Link key={c.id} href={`/communities/${c.id}`} className="s-card block p-3 no-underline">
                <span className="block text-small font-semibold text-fg">{c.name}</span>
                <span className="mt-0.5 block text-footnote text-text-3">
                  {c.memberCount} {c.memberCount === 1 ? "member" : "members"} · {c.about || "Open community"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="s-section">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="s-section-title mb-0">Who to follow</h2>
          <Link href="/follows" className="s-rail-link">
            See all
          </Link>
        </div>
        {suggestions.length === 0 ? (
          <p className="text-footnote text-text-4">You are following everyone worth knowing.</p>
        ) : (
          <div className="grid gap-1">
            {suggestions.slice(0, 5).map((p) => (
              <div key={p.id} className="s-row rounded-lg px-2">
                <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 no-underline">
                  <Avatar src={p.avatarUrl} alt="" size={42} mediaId={p.avatarMediaId} />
                  <span className="s-row-main">
                    <span className="s-row-title text-fg">{p.displayName}</span>
                    <span className="s-row-sub">@{p.username}</span>
                  </span>
                </Link>
                <FollowButton targetId={p.id} small />
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="s-section-title px-4 pt-4">Latest posts</h2>
        {posts.error && !posts.data ? (
          <PageError message={posts.error} onRetry={() => void posts.reload()} />
        ) : (
          <PostList
            posts={posts.data?.items ?? []}
            loading={posts.loading}
            emptyTitle="The timeline is quiet"
            emptyText="Be the first to post something."
          />
        )}
      </section>
    </>
  );
}
