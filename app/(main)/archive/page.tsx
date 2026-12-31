"use client";

import { Archive } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { PostList } from "@/components/post-list";

export default function ArchivePage() {
  const { me } = useStore();
  const posts = useLoad(
    () => (me ? getDataSource().getProfilePosts(me.username) : Promise.resolve([])),
    [me?.username],
  );

  return (
    <>
      <PageHeader title="Archive" subtitle="Everything you have shared" back="/settings" />
      <div className="s-notice m-4">
        Your posts stay here for your own reference. Only you can see this archive.
      </div>
      <PostList
        posts={posts.data ?? []}
        loading={posts.loading}
        error={posts.error}
        onRetry={() => void posts.reload()}
        emptyIcon={<Archive size={28} />}
        emptyTitle="Your archive is empty"
        emptyText="Posts you share will be saved here."
      />
    </>
  );
}
