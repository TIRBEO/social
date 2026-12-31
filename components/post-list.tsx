"use client";

import type { ReactNode } from "react";
import { displayedFeed } from "@/lib/data/data-provider";
import type { Post } from "@/lib/data/types";
import { PostCard } from "@/components/post-card";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useProfiles } from "@/components/use-profiles";

export function PostList({
  posts,
  loading,
  error,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptyText,
  emptyIcon,
  emptyAction,
  showBareReposts = false,
}: {
  posts: Post[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyText?: string;
  emptyIcon?: ReactNode;
  emptyAction?: ReactNode;
  showBareReposts?: boolean;
}) {
  const profiles = useProfiles(posts.map((p) => p.authorId));

  if (loading && posts.length === 0) return <PageLoading label="Loading posts" />;
  if (error && posts.length === 0) return <PageError message={error} onRetry={onRetry} />;

  const visible = showBareReposts ? posts : displayedFeed(posts);
  const live = visible.filter((p) => !p.deletedAt);

  if (live.length === 0) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} action={emptyAction} />;
  }

  return (
    <>
      {live.map((post) => (
        <PostCard key={post.id} post={post} author={profiles[post.authorId]} />
      ))}
    </>
  );
}
