"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

function FollowsInner() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username);
  const search = useSearchParams();
  const initial = search.get("tab") === "following" ? "following" : "followers";
  const [tab, setTab] = useState<"following" | "followers">(initial);
  const { me } = useStore();

  const profile = useLoad(() => getDataSource().getProfileByUsername(username), [username]);
  const list = useLoad(async () => {
    const p = profile.data;
    if (!p) return [];
    return tab === "following"
      ? getDataSource().listFollowing(p.id)
      : getDataSource().listFollowers(p.id);
  }, [profile.data?.id, tab]);

  if (profile.loading && profile.data === null) return <PageLoading label="Loading profile" />;
  if (profile.error) return <PageError message={profile.error} onRetry={() => void profile.reload()} />;
  const p = profile.data;
  if (!p) {
    return (
      <EmptyState
        title="Account not found"
        text={`We couldn't find @${username}.`}
        action={
          <Link href="/follows" className="s-cta">
            Browse people
          </Link>
        }
      />
    );
  }

  const people = list.data ?? [];

  return (
    <>
      <PageHeader title={p.displayName} subtitle={`@${p.username}`} back={`/u/${p.username}`} />
      <div className="s-tabs" role="tablist" aria-label="Follows">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "followers"}
          className={`s-tab${tab === "followers" ? " is-active" : ""}`}
          onClick={() => setTab("followers")}
        >
          {p.followerIds.length} Followers
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "following"}
          className={`s-tab${tab === "following" ? " is-active" : ""}`}
          onClick={() => setTab("following")}
        >
          {p.followingIds.length} Following
        </button>
      </div>

      {list.loading && people.length === 0 ? (
        <PageLoading label="Loading people" />
      ) : list.error && people.length === 0 ? (
        <PageError message={list.error} onRetry={() => void list.reload()} />
      ) : people.length === 0 ? (
        <EmptyState
          icon={<UsersThree size={28} />}
          title={tab === "followers" ? "No followers yet" : "Not following anyone yet"}
          text={
            tab === "followers"
              ? `When people follow @${p.username}, they will show up here.`
              : `When @${p.username} follows people, they will show up here.`
          }
        />
      ) : (
        <ul className="list-none">
          {people.map((person) => {
            const isMe = me?.id === person.id;
            return (
              <li key={person.id} className="s-row items-start">
                <Link href={`/u/${person.username}`} className="flex min-w-0 flex-1 items-start gap-3 no-underline">
                  <Avatar src={person.avatarUrl} alt="" size={44} mediaId={person.avatarMediaId} />
                  <span className="s-row-main">
                    <span className="s-row-title text-fg">{person.displayName}</span>
                    <span className="s-row-sub">@{person.username}</span>
                    {person.bio && <span className="mt-1 line-clamp-2 text-footnote text-text-2">{person.bio}</span>}
                  </span>
                </Link>
                {!isMe && <FollowButton targetId={person.id} small />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function ProfileFollowsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <FollowsInner />
    </Suspense>
  );
}
