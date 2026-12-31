"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChatCircle, GearSix, PencilSimple } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { ProfileHeader } from "@/components/profile-header";
import { FollowButton } from "@/components/follow-button";
import { PostList } from "@/components/post-list";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";

type Tab = "posts" | "replies" | "media" | "likes";

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username);
  const { me } = useStore();
  const [tab, setTab] = useState<Tab>("posts");

  const profile = useLoad(() => getDataSource().getProfileByUsername(username), [username]);
  const postsCount = useLoad(() => getDataSource().getProfilePosts(username), [username]);
  const content = useLoad(async () => {
    const src = getDataSource();
    if (tab === "replies") return src.getProfileReplies(username);
    if (tab === "likes") return src.getProfileLikes(username);
    const posts = await src.getProfilePosts(username);
    if (tab === "media") return posts.filter((p) => p.mediaIds.length > 0 || p.imageUrl);
    return posts;
  }, [username, tab]);

  if (profile.loading && profile.data === null) return <PageLoading label="Loading profile" />;
  if (profile.error) return <PageError message={profile.error} onRetry={() => void profile.reload()} />;
  const p = profile.data;
  if (!p) {
    return (
      <>
        <PageHeader title="Profile" back="/explore" />
        <EmptyState
          title="This account doesn't exist"
          text={`We couldn't find @${username}. Try searching for another name.`}
          action={
            <Link href="/search" className="s-cta">
              Search people
            </Link>
          }
        />
      </>
    );
  }

  const isMe = !!me && (me.id === p.id || me.username.toLowerCase() === p.username.toLowerCase());

  return (
    <>
      <PageHeader
        title={p.displayName}
        subtitle={`${postsCount.data?.length ?? 0} posts`}
        back="/explore"
        action={
          isMe ? (
            <Link href="/settings/profile" className="icon-btn" aria-label="Edit profile">
              <GearSix size={18} />
            </Link>
          ) : undefined
        }
      />

      <ProfileHeader
        profile={p}
        isMe={isMe}
        postsCount={postsCount.data?.length}
        followSlot={
          isMe ? (
            <Link href="/settings/profile" className="s-btn is-secondary min-h-9 px-4 no-underline">
              <PencilSimple size={15} /> Edit profile
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link href={`/chats/${p.username}`} className="s-btn is-secondary min-h-9 px-3 no-underline" aria-label={`Message ${p.displayName}`}>
                <ChatCircle size={16} />
              </Link>
              <FollowButton targetId={p.id} />
            </div>
          )
        }
      />

      <div className="s-tabbar" role="tablist" aria-label="Profile sections">
        {(
          [
            ["posts", "Posts"],
            ["replies", "Replies"],
            ["media", "Media"],
            ["likes", "Likes"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "is-active" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <PostList
        posts={content.data ?? []}
        loading={content.loading}
        error={content.error}
        onRetry={() => void content.reload()}
        emptyTitle={
          tab === "posts"
            ? "No posts yet"
            : tab === "replies"
              ? "No replies yet"
              : tab === "media"
                ? "No media yet"
                : "No liked posts yet"
        }
        emptyText={
          isMe && tab === "posts"
            ? "Share your first post from the feed."
            : "When @\u200b" + p.username + " posts something here, it will show up."
        }
        emptyAction={
          isMe && tab === "posts" ? (
            <Link href="/feed" className="s-cta">
              Go to feed
            </Link>
          ) : undefined
        }
      />
    </>
  );
}
