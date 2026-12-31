"use client";

import Link from "next/link";
import {
  ChartLineUp,
  ChatCircle,
  Heart,
  Repeat,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { RelativeTime } from "@/components/relative-time";
import { useLoad } from "@/components/use-load";

export default function InsightsPage() {
  const { me } = useStore();

  const data = useLoad(async () => {
    const src = getDataSource();
    const username = me?.username;
    if (!username) {
      return {
        posts: [],
        replies: [],
        followers: [],
        following: [],
      };
    }
    const [posts, replies, followers, following] = await Promise.all([
      src.getProfilePosts(username),
      src.getProfileReplies(username),
      src.listFollowers(me.id),
      src.listFollowing(me.id),
    ]);
    return { posts, replies, followers, following };
  }, [me?.id, me?.username]);

  if (data.loading && !data.data) {
    return (
      <>
        <PageHeader title="Insights" subtitle="How your posts are doing" back="/settings" />
        <PageLoading label="Loading insights" />
      </>
    );
  }

  if (data.error && !data.data) {
    return (
      <>
        <PageHeader title="Insights" subtitle="How your posts are doing" back="/settings" />
        <PageError message={data.error} onRetry={() => void data.reload()} />
      </>
    );
  }

  const posts = data.data?.posts ?? [];
  const replies = data.data?.replies ?? [];
  const followers = data.data?.followers.length ?? 0;
  const following = data.data?.following.length ?? 0;
  const likesReceived = posts.reduce((sum, p) => sum + p.likeUserIds.length, 0);
  const commentsReceived = posts.reduce((sum, p) => sum + p.commentIds.length, 0);

  const stats = [
    { label: "Posts", value: posts.length, icon: <ChartLineUp size={18} /> },
    { label: "Likes received", value: likesReceived, icon: <Heart size={18} /> },
    { label: "Comments", value: commentsReceived, icon: <ChatCircle size={18} /> },
    { label: "Replies", value: replies.length, icon: <Repeat size={18} /> },
    { label: "Followers", value: followers, icon: <UsersThree size={18} /> },
    { label: "Following", value: following, icon: <UserPlus size={18} /> },
  ];

  const topPosts = [...posts]
    .sort((a, b) => b.likeUserIds.length - a.likeUserIds.length || Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5);

  return (
    <>
      <PageHeader title="Insights" subtitle="How your posts are doing" back="/settings" />

      <div className="s-settings-page">
        <div className="s-stat-grid mb-5">
          {stats.map((stat) => (
            <div key={stat.label} className="s-stat-card">
              <span className="s-stat-icon">{stat.icon}</span>
              <span className="s-stat-value">{stat.value}</span>
              <span className="s-stat-label">{stat.label}</span>
            </div>
          ))}
        </div>

        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <h2 className="s-section-title m-0">Top posts</h2>
          <Link href="/activity" className="text-footnote font-semibold text-accent-text no-underline hover:underline">
            View activity
          </Link>
        </div>

        {topPosts.length === 0 ? (
          <EmptyState
            icon={<ChartLineUp size={28} />}
            title="No posts to measure yet"
            text="Share a post and its likes and replies will be summarized here."
            action={
              <Link href="/feed" className="s-cta">
                Go to Home
              </Link>
            }
          />
        ) : (
          <div className="s-card">
            {topPosts.map((post, index) => (
              <Link key={post.id} href={`/p/${post.id}`} className="s-row-link">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-field text-footnote font-bold text-text-3">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-medium text-fg">
                    {post.text || "Media post"}
                  </span>
                  <span className="mt-0.5 block text-footnote text-text-4">
                    <RelativeTime iso={post.createdAt} />
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-footnote font-semibold text-text-2">
                  <Heart size={14} weight="fill" className="text-danger" />
                  {post.likeUserIds.length}
                </span>
                <span className="flex shrink-0 items-center gap-1 text-footnote text-text-3">
                  <ChatCircle size={14} />
                  {post.commentIds.length}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
