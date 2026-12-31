"use client";

import { useState } from "react";
import {
  At,
  Bell,
  ChatCircle,
  Heart,
  Repeat,
  UserPlus,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import type { Prefs } from "@/lib/data/types";
import { PageHeader } from "@/components/page-header";
import { SettingsTabs } from "@/components/settings-tabs";
import { PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";

type PrefKey = keyof Prefs;

const ITEMS: { key: PrefKey; title: string; sub: string; icon: React.ReactNode }[] = [
  {
    key: "notifyLikes",
    title: "Likes",
    sub: "When someone likes your post or reply",
    icon: <Heart size={18} />,
  },
  {
    key: "notifyComments",
    title: "Comments",
    sub: "When someone replies to your post",
    icon: <ChatCircle size={18} />,
  },
  {
    key: "notifyReplies",
    title: "Replies",
    sub: "When someone answers your comment",
    icon: <ChatCircle size={18} />,
  },
  {
    key: "notifyFollows",
    title: "Follows and requests",
    sub: "New followers and private-account requests",
    icon: <UserPlus size={18} />,
  },
  {
    key: "notifyReposts",
    title: "Reposts",
    sub: "When someone reposts or quotes your post",
    icon: <Repeat size={18} />,
  },
  {
    key: "notifyMentions",
    title: "Mentions",
    sub: "When someone @mentions you in a post or reply",
    icon: <At size={18} />,
  },
];

export default function NotificationSettingsPage() {
  const prefs = useLoad(() => getDataSource().getPrefs(), []);
  const [busy, setBusy] = useState<PrefKey | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(key: PrefKey) {
    const current = prefs.data;
    if (!current || busy) return;
    const nextValue = !current[key];
    setBusy(key);
    setNotice(null);
    setError(null);
    prefs.setData({ ...current, [key]: nextValue });
    try {
      const saved = await getDataSource().setPrefs({ [key]: nextValue });
      prefs.setData(saved);
      setNotice("Notification preference saved.");
    } catch {
      prefs.setData({ ...current, [key]: !nextValue });
      setError("Could not save that preference. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Notifications" subtitle="Choose what you want to hear about" back="/settings" />
      <SettingsTabs />

      <div className="s-settings-page">
        {notice ? (
          <div className="s-notice is-success mb-4" role="status">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="s-notice is-error mb-4" role="alert">
            {error}
          </div>
        ) : null}

        <div className="s-card mb-5 flex items-start gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-accent-soft text-accent-text">
            <Bell size={20} />
          </span>
          <p className="text-small leading-relaxed text-text-3">
            Notifications are collected in the bell menu and on the Notifications page. Turn off the
            kinds you would rather not see.
          </p>
        </div>

        <h2 className="s-settings-heading">Activity</h2>

        {prefs.loading && !prefs.data ? (
          <PageLoading label="Loading preferences" />
        ) : prefs.error && !prefs.data ? (
          <PageError message={prefs.error} onRetry={() => void prefs.reload()} />
        ) : prefs.data ? (
          <div className="s-card">
            {ITEMS.map((item) => {
              const on = prefs.data![item.key];
              return (
                <div key={item.key} className="s-switch-row">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-small font-semibold text-fg">{item.title}</span>
                    <span className="mt-0.5 block text-footnote text-text-4">{item.sub}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${item.title} notifications`}
                    className={`s-switch${on ? " is-on" : ""}`}
                    disabled={busy === item.key}
                    onClick={() => void toggle(item.key)}
                  />
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}
