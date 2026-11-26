"use client";

import Link from "next/link";
import { Users } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { Composer } from "@/components/composer";
import { PostCard } from "@/components/post-card";
import { useSocial } from "@/lib/store";

export function Feed() {
  const { posts } = useSocial();

  const visible = posts.filter((post) => !post.replyTo);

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
        visible.map((post) => <PostCard key={post.id} post={post} />)
      )}

      <div className="feed-end">You are all caught up</div>
    </>
  );
}
