"use client";

import { useState } from "react";
import Link from "next/link";
import {
  At,
  Bell,
  ChatCircle,
  Check,
  Heart,
  Repeat,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import type { AppNotification } from "@/lib/data/types";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

function iconFor(kind: AppNotification["kind"]) {
  switch (kind) {
    case "follow":
    case "follow_request":
    case "follow_request_accepted":
      return <UserPlus size={18} />;
    case "like":
      return <Heart size={18} weight="fill" />;
    case "comment":
    case "reply":
      return <ChatCircle size={18} />;
    case "repost":
      return <Repeat size={18} />;
    case "mention":
      return <At size={18} />;
    default:
      return <Bell size={18} />;
  }
}

function textFor(n: AppNotification, name: string) {
  switch (n.kind) {
    case "follow":
      return `${name} started following you`;
    case "follow_request":
      return `${name} requested to follow you`;
    case "follow_request_accepted":
      return `${name} accepted your follow request`;
    case "like":
      return `${name} liked your post`;
    case "comment":
      return `${name} replied to your post`;
    case "reply":
      return `${name} replied to your comment`;
    case "repost":
      return `${name} reposted your post`;
    case "mention":
      return `${name} mentioned you`;
    default:
      return `${name} interacted with you`;
  }
}

function hrefFor(n: AppNotification, username: string) {
  if (n.kind === "follow_request") return "/requests";
  if (n.kind === "follow" || n.kind === "follow_request_accepted") return `/u/${username}`;
  if (n.postId) return `/p/${n.postId}`;
  return `/u/${username}`;
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const feed = useLoad(async () => (await getDataSource().listNotifications(undefined, 60)).items, []);
  const items = feed.data ?? [];
  const profiles = useProfiles(items.map((n) => n.actorId));
  const visible = filter === "unread" ? items.filter((n) => !n.read) : items;
  const unread = items.filter((n) => !n.read).length;

  async function markAll() {
    await getDataSource().markAllNotificationsRead();
    await feed.reload();
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : "You're all caught up"}
        action={
          unread > 0 ? (
            <button type="button" className="s-btn is-secondary min-h-9 px-3.5" onClick={() => void markAll()}>
              <Check size={15} /> Mark all read
            </button>
          ) : undefined
        }
      />

      <div className="s-tabs" role="tablist" aria-label="Notifications">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          className={`s-tab${filter === "all" ? " is-active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "unread"}
          className={`s-tab${filter === "unread" ? " is-active" : ""}`}
          onClick={() => setFilter("unread")}
        >
          Unread{unread > 0 ? ` · ${unread}` : ""}
        </button>
      </div>

      {feed.loading && items.length === 0 ? (
        <PageLoading label="Loading notifications" />
      ) : feed.error && items.length === 0 ? (
        <PageError message={feed.error} onRetry={() => void feed.reload()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Bell size={28} />}
          title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
          text="Likes, replies, follows and mentions will show up here."
        />
      ) : (
        <ul className="list-none">
          {visible.map((n) => {
            const actor = profiles[n.actorId];
            const name = actor?.displayName ?? "Someone";
            const unreadRow = !n.read;
            return (
              <li key={n.id}>
                <Link
                  href={hrefFor(n, actor?.username ?? "")}
                  className={`s-row items-start border-b border-divider ${unreadRow ? "bg-accent-soft/40" : ""}`}
                  onClick={() => {
                    if (unreadRow) void getDataSource().markNotificationRead(n.id);
                  }}
                >
                  <span className="relative shrink-0">
                    <Avatar src={actor?.avatarUrl ?? ""} alt="" size={42} mediaId={actor?.avatarMediaId} />
                    <span className="absolute -bottom-1 -right-1 grid size-[22px] place-items-center rounded-full border border-border bg-card text-accent-text">
                      {iconFor(n.kind)}
                    </span>
                  </span>
                  <span className="s-row-main">
                    <span className="block text-small leading-snug text-fg">{textFor(n, name)}</span>
                    <span className="mt-1 block text-footnote text-text-4">
                      <RelativeTime iso={n.at} />
                    </span>
                  </span>
                  {unreadRow && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-center gap-2 py-6 text-footnote text-text-4">
        <UsersThree size={15} /> You only see activity meant for you.
      </div>
    </>
  );
}
