"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlass, TrendUp } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { PostList } from "@/components/post-list";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

type Tab = "top" | "people" | "posts" | "tags";

function SearchInner() {
  const router = useRouter();
  const search = useSearchParams();
  const q = search.get("q") ?? "";
  const [input, setInput] = useState(q);
  const [tab, setTab] = useState<Tab>("top");
  const { me, suggestions } = useStore();
  const profiles = useProfiles(suggestions.map((p) => p.id));

  useEffect(() => {
    setInput(q);
  }, [q]);

  const results = useLoad(async () => {
    if (!q.trim()) return null;
    return getDataSource().search(q.trim());
  }, [q]);
  const trends = useLoad(() => getDataSource().trendingHashtags(8), []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = input.trim();
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : "/search");
  }

  const data = results.data;

  return (
    <>
      <PageHeader title="Search" subtitle={q ? `Results for “${q}”` : "Find people, posts and tags"} back="/explore" />

      <div className="p-4 pb-2">
        <form className="s-search-wrap mb-0" role="search" onSubmit={submit}>
          <MagnifyingGlass className="s-search-icon" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search Tirbeo"
            aria-label="Search Tirbeo"
            className="s-search-input"
            autoFocus
          />
        </form>
      </div>

      {!q.trim() ? (
        <>
          <section className="s-section">
            <h2 className="s-section-title flex items-center gap-1.5">
              <TrendUp size={15} /> Trending
            </h2>
            <div className="grid gap-0.5">
              {(trends.data ?? []).map((t) => (
                <Link key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`} className="s-row rounded-lg px-2">
                  <span className="s-row-main">
                    <span className="s-row-title">#{t.tag}</span>
                    <span className="s-row-sub">{t.count} posts</span>
                  </span>
                </Link>
              ))}
              {!trends.loading && (trends.data ?? []).length === 0 && (
                <p className="text-footnote text-text-4">No trends yet.</p>
              )}
            </div>
          </section>
          <section className="s-section">
            <h2 className="s-section-title">People to follow</h2>
            {suggestions.length === 0 ? (
              <p className="text-footnote text-text-4">No suggestions right now.</p>
            ) : (
              suggestions.slice(0, 6).map((p) => (
                <div key={p.id} className="s-row rounded-lg px-2">
                  <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 no-underline">
                    <Avatar src={profiles[p.id]?.avatarUrl ?? p.avatarUrl} alt="" size={40} mediaId={p.avatarMediaId} />
                    <span className="s-row-main">
                      <span className="s-row-title text-fg">{p.displayName}</span>
                      <span className="s-row-sub">@{p.username}</span>
                    </span>
                  </Link>
                  {me?.id !== p.id && <FollowButton targetId={p.id} small />}
                </div>
              ))
            )}
          </section>
        </>
      ) : results.loading && !data ? (
        <PageLoading label="Searching" />
      ) : results.error && !data ? (
        <PageError message={results.error} onRetry={() => void results.reload()} />
      ) : (
        <>
          <div className="s-tabbar" role="tablist" aria-label="Search results">
            {(
              [
                ["top", "Top"],
                ["people", `People${data ? ` · ${data.people.length}` : ""}`],
                ["posts", `Posts${data ? ` · ${data.posts.length}` : ""}`],
                ["tags", `Tags${data ? ` · ${data.hashtags.length}` : ""}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={tab === id ? "is-active" : undefined}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "people" && (
            <PeopleResults people={data?.people ?? []} meId={me?.id} />
          )}
          {tab === "posts" && (
            <PostList
              posts={data?.posts ?? []}
              emptyTitle="No posts match"
              emptyText={`Nothing was posted about “${q}” yet.`}
            />
          )}
          {tab === "tags" && (
            <HashResults tags={data?.hashtags ?? []} />
          )}
          {tab === "top" && (
            <>
              {(data?.people.length ?? 0) > 0 && (
                <section className="s-section">
                  <h2 className="s-section-title">People</h2>
                  <PeopleResults people={(data?.people ?? []).slice(0, 3)} meId={me?.id} compact />
                </section>
              )}
              {(data?.hashtags.length ?? 0) > 0 && (
                <section className="s-section">
                  <h2 className="s-section-title">Tags</h2>
                  <HashResults tags={(data?.hashtags ?? []).slice(0, 5)} compact />
                </section>
              )}
              <section>
                <h2 className="s-section-title px-4 pt-4">Posts</h2>
                <PostList
                  posts={(data?.posts ?? []).slice(0, 10)}
                  emptyTitle="No results"
                  emptyText={`Nothing matched “${q}”. Try a different word.`}
                />
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}

function PeopleResults({ people, meId, compact }: { people: { id: string; username: string; displayName: string; bio?: string; avatarUrl: string; avatarMediaId?: string }[]; meId?: string; compact?: boolean }) {
  if (people.length === 0) {
    return (
      <EmptyState
        icon={<MagnifyingGlass size={26} />}
        title="No people found"
        text="Try searching by username or display name."
      />
    );
  }
  return (
    <ul className="list-none">
      {people.map((p) => (
        <li key={p.id} className={`s-row items-start${compact ? " py-2" : ""}`}>
          <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-start gap-3 no-underline">
            <Avatar src={p.avatarUrl} alt="" size={44} mediaId={p.avatarMediaId} />
            <span className="s-row-main">
              <span className="s-row-title text-fg">{p.displayName}</span>
              <span className="s-row-sub">@{p.username}</span>
              {p.bio && !compact && <span className="mt-1 line-clamp-2 text-footnote text-text-2">{p.bio}</span>}
            </span>
          </Link>
          {meId !== p.id && <FollowButton targetId={p.id} small />}
        </li>
      ))}
    </ul>
  );
}

function HashResults({ tags, compact }: { tags: { tag: string; count: number }[]; compact?: boolean }) {
  if (tags.length === 0) {
    return (
      <EmptyState
        icon={<TrendUp size={26} />}
        title="No tags found"
        text="Try a different hashtag."
      />
    );
  }
  return (
    <div className={compact ? "grid gap-0.5 px-2" : "grid"}>
      {tags.map((t) => (
        <Link key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`} className="s-row rounded-lg px-2">
          <span className="s-row-main">
            <span className="s-row-title">#{t.tag}</span>
            <span className="s-row-sub">{t.count} posts</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading search" />}>
      <SearchInner />
    </Suspense>
  );
}
