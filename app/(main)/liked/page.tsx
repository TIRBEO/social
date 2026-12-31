"use client";

import { Heart } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { PostList } from "@/components/post-list";

export default function LikedPage() {
  const { me } = useStore();
  const liked = useLoad(
    () => (me ? getDataSource().getProfileLikes(me.username) : Promise.resolve([])),
    [me?.username],
  );

  return (
    <>
      <PageHeader title="Liked" subtitle="Posts you have liked" />
      <PostList
        posts={liked.data ?? []}
        loading={liked.loading}
        error={liked.error}
        onRetry={() => void liked.reload()}
        emptyIcon={<Heart size={28} />}
        emptyTitle="No liked posts yet"
        emptyText="Tap the heart on a post and it will be collected here."
      />
    </>
  );
}
