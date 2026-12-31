"use client";

import { useParams } from "next/navigation";
import { TrendUp } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { PostList } from "@/components/post-list";

export default function TagPage() {
  const params = useParams<{ tag: string }>();
  const tag = decodeURIComponent(params.tag).replace(/^#/, "");

  const results = useLoad(async () => {
    const src = getDataSource();
    const needle = `#${tag.toLowerCase()}`;
    const matches = (text: string) => text.toLowerCase().includes(needle);
    const res = await src.search(`#${tag}`);
    let posts = res.posts.filter((p) => matches(p.text));
    if (posts.length === 0) {
      const page = await src.listFeed("discover", undefined, 100);
      posts = page.items.filter((p) => matches(p.text));
    }
    return posts;
  }, [tag]);

  const posts = results.data ?? [];

  return (
    <>
      <PageHeader
        title={`#${tag}`}
        subtitle={results.loading ? "Loading posts" : `${posts.length} ${posts.length === 1 ? "post" : "posts"}`}
        back="/trending"
      />
      <PostList
        posts={posts}
        loading={results.loading}
        error={results.error}
        onRetry={() => void results.reload()}
        emptyIcon={<TrendUp size={28} />}
        emptyTitle={`No posts with #${tag}`}
        emptyText="Nobody has used this hashtag yet. Be the first to post with it."
      />
    </>
  );
}
