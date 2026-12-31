"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlayCircle } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { compactCount } from "@/lib/format";
import type { Post } from "@/lib/data/types";

export default function ReelsPage() {
  const [extra, setExtra] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [moreBusy, setMoreBusy] = useState(false);
  const first = useLoad(() => getDataSource().listReels(undefined, 18), []);

  const posts = [...(first.data?.items ?? []), ...extra];
  const profiles = useProfiles(posts.map((p) => p.authorId));
  const nextCursor = cursor ?? first.data?.nextCursor;

  async function loadMore() {
    if (!nextCursor || moreBusy) return;
    setMoreBusy(true);
    try {
      const page = await getDataSource().listReels(nextCursor, 18);
      setExtra((prev) => {
        const known = new Set(prev.map((p) => p.id));
        return [...prev, ...page.items.filter((p) => !known.has(p.id))];
      });
      setCursor(page.nextCursor);
    } finally {
      setMoreBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Reels" subtitle="Moments from across Tirbeo" />
      {first.loading && posts.length === 0 ? (
        <PageLoading label="Loading reels" />
      ) : first.error && posts.length === 0 ? (
        <PageError message={first.error} onRetry={() => void first.reload()} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<PlayCircle size={28} />}
          title="No reels yet"
          text="Posts with photos or video show up here. Add media to your next post to start the stream."
          action={
            <Link href="/feed" className="s-cta">
              Go to feed
            </Link>
          }
        />
      ) : (
        <>
          <div className="s-reels-grid">
            {posts.map((post) => (
              <ReelTile key={post.id} post={post} authorName={profiles[post.authorId]?.displayName ?? ""} />
            ))}
          </div>
          {nextCursor && (
            <div className="flex justify-center py-5">
              <button type="button" className="s-btn is-secondary" disabled={moreBusy} onClick={() => void loadMore()}>
                {moreBusy ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function ReelTile({ post, authorName }: { post: Post; authorName: string }) {
  const [src, setSrc] = useState<string | null>(post.imageUrl ?? null);

  useEffect(() => {
    let alive = true;
    let leased: string | null = null;
    const firstId = post.mediaIds?.[0];
    if (!firstId) {
      setSrc(post.imageUrl ?? null);
      return;
    }
    void getDataSource()
      .getMediaUrl(firstId)
      .then((url) => {
        if (!alive) return;
        leased = url;
        setSrc(url || post.imageUrl || null);
      })
      .catch(() => alive && setSrc(post.imageUrl ?? null));
    return () => {
      alive = false;
      if (leased) {
        void import("@/lib/data/local/media").then((m) => m.releaseMediaUrl(firstId));
      }
    };
  }, [post.mediaIds, post.imageUrl]);

  return (
    <Link href={`/p/${post.id}`} className="s-reel-card block no-underline">
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <span className="grid h-full w-full place-items-center text-text-4">
          <PlayCircle size={28} />
        </span>
      )}
      <span className="s-reel-overlay">
        <span className="block truncate font-semibold">{authorName}</span>
        <span className="mt-0.5 block truncate opacity-85">{post.text || "View post"}</span>
        <span className="mt-1 block text-caption1 opacity-80">♥ {compactCount(post.likeUserIds.length)}</span>
      </span>
    </Link>
  );
}
