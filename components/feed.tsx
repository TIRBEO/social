"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Spinner } from "@/components/spinner";
import { Composer } from "@/components/composer";
import { PostCard } from "@/components/post-card";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { displayedFeed, useStore } from "@/lib/data/data-provider";

export function Feed({ tab }: { tab?: "discover" | "following" }) {
  const { feed, profilesById, ready, feedError, loadingMore, loadMore, nextCursor, setTab, refreshFeed } = useStore();
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tab) setTab(tab);
  }, [tab, setTab]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !nextCursor || loadingMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "300px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [nextCursor, loadingMore, loadMore]);

  const visible = displayedFeed(feed).filter((post) => !post.inReplyToId);

  if (!ready && visible.length === 0) return <PageLoading label="Loading timeline" />;
  if (feedError && visible.length === 0) return <PageError message={feedError} onRetry={() => void refreshFeed()} />;

  return (
    <>
      <Composer />
      {visible.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          text="Follow a few accounts and their posts will show up in this timeline."
          action={
            <Link href="/follows" className="s-cta">
              Find people to follow
            </Link>
          }
        />
      ) : (
        visible.map((post) => <PostCard key={post.id} post={post} author={profilesById[post.authorId]} />)
      )}
      <div ref={sentinel} className="flex justify-center py-6 text-footnote text-text-4">
        {loadingMore ? <Spinner size={18} /> : nextCursor ? "Scroll for more" : "You are all caught up"}
      </div>
    </>
  );
}
