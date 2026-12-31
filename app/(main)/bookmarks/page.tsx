"use client";

import { BookmarkSimple } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { PostList } from "@/components/post-list";

export default function BookmarksPage() {
  const bookmarks = useLoad(() => getDataSource().listBookmarks(), []);

  return (
    <>
      <PageHeader title="Bookmarks" subtitle="Posts you saved for later" />
      <PostList
        posts={bookmarks.data ?? []}
        loading={bookmarks.loading}
        error={bookmarks.error}
        onRetry={() => void bookmarks.reload()}
        emptyIcon={<BookmarkSimple size={28} />}
        emptyTitle="No bookmarks yet"
        emptyText="Tap the bookmark action on a post to keep it here."
      />
    </>
  );
}
