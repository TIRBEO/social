"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { Composer } from "@/components/composer";
import { PostList } from "@/components/post-list";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

export default function CommunityPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [busy, setBusy] = useState(false);

  const community = useLoad(async () => {
    const all = await getDataSource().listCommunities();
    return all.find((c) => c.id === id) ?? null;
  }, [id]);
  const posts = useLoad(() => getDataSource().listCommunityPosts(id), [id]);

  if (community.loading && community.data === undefined) return <PageLoading label="Loading community" />;
  if (community.error) return <PageError message={community.error} onRetry={() => void community.reload()} />;
  const c = community.data;
  if (!c) {
    return (
      <>
        <PageHeader title="Community" back="/communities" />
        <EmptyState
          icon={<UsersThree size={28} />}
          title="Community not found"
          text="This community may have been removed or the link is wrong."
          action={
            <Link href="/communities" className="s-cta">
              Browse communities
            </Link>
          }
        />
      </>
    );
  }

  async function toggleJoin() {
    if (!c || busy) return;
    setBusy(true);
    try {
      if (c.joined) await getDataSource().leaveCommunity(c.id);
      else await getDataSource().joinCommunity(c.id);
      await community.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`${c.memberCount} ${c.memberCount === 1 ? "member" : "members"}`}
        back="/communities"
        action={
          <button
            type="button"
            className={`s-follow-btn${c.joined ? " is-following" : ""}`}
            disabled={busy}
            onClick={() => void toggleJoin()}
          >
            {c.joined ? "Joined" : "Join"}
          </button>
        }
      />

      {c.about && (
        <div className="s-panel">
          <p>{c.about}</p>
        </div>
      )}

      {c.joined ? (
        <Composer placeholder={`Post to ${c.name}…`} communityId={c.id} onPosted={() => void posts.reload()} />
      ) : (
        <div className="s-notice m-4">
          Join this community to share posts and join the conversation.
        </div>
      )}

      <PostList
        posts={posts.data ?? []}
        loading={posts.loading}
        error={posts.error}
        onRetry={() => void posts.reload()}
        emptyIcon={<UsersThree size={28} />}
        emptyTitle="No posts in this community yet"
        emptyText="Be the first to start a conversation here."
      />
    </>
  );
}
