"use client";

import Link from "next/link";
import { Users } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { Composer } from "@/components/composer";
import { PostCard } from "@/components/post-card";
import { displayedFeed, useStore } from "@/lib/data/data-provider";

export function Feed() {
  const { feed, profilesById } = useStore();

  const visible = displayedFeed(feed).filter((post) => !post.inReplyToId);

  return (
    <>
      <Composer />

      {visible.length === 0 ? (
        <EmptyState
          icon={<Users size={30} />}
          title="Nothing here yet"
          text="Follow a few accounts and their posts will show up in this timeline."
          action={
            <Link href="/follows" className="btn-primary">
              Find people to follow
            </Link>
          }
        />
      ) : (
        visible.map((post) => (
          <PostCard key={post.id} post={post} author={profilesById[post.authorId]} />
        ))
      )}

      <div className="feed-end">You are all caught up</div>
    </>
  );
}
