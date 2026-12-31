"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChatCircle,
  Heart,
  Image,
  Pulse,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { Post } from "@/lib/data/types";
import { PageHeader } from "@/components/page-header";
import { PostList } from "@/components/post-list";
import { useLoad } from "@/components/use-load";

type Tab = "posts" | "replies" | "likes" | "media";

const TABS: { id: Tab; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "replies", label: "Replies" },
  { id: "likes", label: "Likes" },
  { id: "media", label: "Media" },
];

export default function ActivityPage() {
  const { me } = useStore();
  const [tab, setTab] = useState<Tab>("posts");

  const content = useLoad<Post[]>(async () => {
    if (!me) return [];
    const src = getDataSource();
    if (tab === "posts" || tab === "media") {
      const posts = await src.getProfilePosts(me.username);
      if (tab === "media") {
        return posts.filter((p) => p.mediaIds.length > 0 || Boolean(p.imageUrl));
      }
      return posts;
    }
    if (tab === "replies") return src.getProfileReplies(me.username);
    return src.getProfileLikes(me.username);
  }, [me?.username, tab]);

  return (
    <>
      <PageHeader title="Your activity" subtitle="Posts, replies, likes and media" back="/settings" />

      <div className="s-tabs" role="tablist" aria-label="Activity">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`s-tab${tab === item.id ? " is-active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "likes" ? (
        <div className="s-notice m-4">
          Only you can see the posts you have liked.{" "}
          <Link href={`/u/${me?.username ?? ""}`} className="font-semibold text-accent-text no-underline">
            View your profile
          </Link>
        </div>
      ) : null}

      <PostList
        posts={content.data ?? []}
        loading={content.loading}
        error={content.error}
        onRetry={() => void content.reload()}
        emptyIcon={
          tab === "posts" ? (
            <Pulse size={28} />
          ) : tab === "replies" ? (
            <ChatCircle size={28} />
          ) : tab === "likes" ? (
            <Heart size={28} />
          ) : (
            <Image size={28} />
          )
        }
        emptyTitle={
          tab === "posts"
            ? "No posts yet"
            : tab === "replies"
              ? "No replies yet"
              : tab === "likes"
                ? "No liked posts yet"
                : "No media yet"
        }
        emptyText={
          tab === "posts"
            ? "When you share something it will show up here."
            : tab === "replies"
              ? "Replies you write to other posts will be collected here."
              : tab === "likes"
                ? "Tap the heart on a post and it will appear here."
                : "Posts with photos or videos will show up here."
        }
      />
    </>
  );
}
