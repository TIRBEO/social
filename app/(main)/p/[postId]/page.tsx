"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChatCircle } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { PostCard } from "@/components/post-card";
import { ReplyComposer, ReplyRow } from "@/components/comment-composer";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";
import type { Comment } from "@/lib/data/types";

export default function PostDetailPage() {
  const params = useParams<{ postId: string }>();
  const postId = decodeURIComponent(params.postId);
  const { commentsVersion } = useStore();

  const post = useLoad(() => getDataSource().getPost(postId), [postId]);
  const comments = useLoad(() => getDataSource().listComments(postId), [postId, commentsVersion]);
  const profiles = useProfiles([post.data?.authorId, ...(comments.data ?? []).map((c) => c.authorId)]);

  if (post.loading && post.data === undefined) return <PageLoading label="Loading post" />;
  if (post.error) return <PageError message={post.error} onRetry={() => void post.reload()} />;
  const p = post.data;
  if (!p) {
    return (
      <>
        <PageHeader title="Post" back="/feed" />
        <EmptyState
          title="Post not found"
          text="It may have been deleted, or the link is wrong."
          action={
            <Link href="/feed" className="s-cta">
              Back to feed
            </Link>
          }
        />
      </>
    );
  }

  const all = (comments.data ?? []) as Comment[];
  const top = all.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, Comment[]>();
  for (const c of all) {
    if (!c.parentId) continue;
    const list = repliesByParent.get(c.parentId) ?? [];
    list.push(c);
    repliesByParent.set(c.parentId, list);
  }
  const author = profiles[p.authorId];

  return (
    <>
      <PageHeader title="Post" subtitle={`${all.length} ${all.length === 1 ? "reply" : "replies"}`} back="/feed" />

      <PostCard post={p} author={author} detail />

      <div className="border-b border-divider px-4 py-1">
        <ReplyComposer postId={p.id} />
      </div>

      {comments.loading && all.length === 0 ? (
        <PageLoading label="Loading replies" />
      ) : comments.error && all.length === 0 ? (
        <PageError message={comments.error} onRetry={() => void comments.reload()} />
      ) : top.length === 0 ? (
        <EmptyState
          icon={<ChatCircle size={26} />}
          title="No replies yet"
          text="Be the first to reply to this post."
        />
      ) : (
        top.map((c) => (
          <ReplyRow key={c.id} comment={c} author={profiles[c.authorId]} replies={repliesByParent.get(c.id) ?? []} />
        ))
      )}
    </>
  );
}
