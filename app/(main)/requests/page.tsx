"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Clock, UserPlus, UsersThree, X } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import type { FollowRequest } from "@/lib/data/types";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";

type Tab = "incoming" | "outgoing";

export default function RequestsPage() {
  const [tab, setTab] = useState<Tab>("incoming");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const incoming = useLoad(() => getDataSource().listIncomingRequests(), []);
  const outgoing = useLoad(() => getDataSource().listOutgoingRequests(), []);
  const list = tab === "incoming" ? (incoming.data ?? []) : (outgoing.data ?? []);
  const loading = tab === "incoming" ? incoming.loading : outgoing.loading;
  const loadError = tab === "incoming" ? incoming.error : outgoing.error;
  const reload = tab === "incoming" ? incoming.reload : outgoing.reload;

  const ids = list.map((r) => (tab === "incoming" ? r.fromId : r.toId));
  const profiles = useProfiles(ids);

  async function respond(req: FollowRequest, accept: boolean) {
    const key = `${req.fromId}:${req.toId}`;
    if (busyKey) return;
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      await getDataSource().respondFollowRequest(req.fromId, accept);
      setNotice(accept ? "Follow request accepted." : "Follow request declined.");
      await Promise.all([incoming.reload(), outgoing.reload()]);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(AUTH_MESSAGES[code] ?? "Could not answer that request. Please try again.");
    } finally {
      setBusyKey(null);
    }
  }

  async function cancel(req: FollowRequest) {
    const key = `${req.fromId}:${req.toId}`;
    if (busyKey) return;
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      await getDataSource().cancelFollowRequest(req.toId);
      setNotice("Follow request cancelled.");
      await Promise.all([incoming.reload(), outgoing.reload()]);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(AUTH_MESSAGES[code] ?? "Could not cancel that request. Please try again.");
    } finally {
      setBusyKey(null);
    }
  }

  const incomingCount = incoming.data?.length ?? 0;
  const outgoingCount = outgoing.data?.length ?? 0;

  return (
    <>
      <PageHeader title="Follow requests" subtitle="Private accounts you asked to follow" back="/notifications" />

      <div className="s-tabs" role="tablist" aria-label="Follow requests">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "incoming"}
          className={`s-tab${tab === "incoming" ? " is-active" : ""}`}
          onClick={() => setTab("incoming")}
        >
          Incoming{incomingCount > 0 ? ` · ${incomingCount}` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "outgoing"}
          className={`s-tab${tab === "outgoing" ? " is-active" : ""}`}
          onClick={() => setTab("outgoing")}
        >
          Sent{outgoingCount > 0 ? ` · ${outgoingCount}` : ""}
        </button>
      </div>

      {notice ? (
        <div className="s-notice is-success m-4" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="s-notice is-error m-4" role="alert">
          {error}
        </div>
      ) : null}

      {loading && list.length === 0 ? (
        <PageLoading label="Loading requests" />
      ) : loadError && list.length === 0 ? (
        <PageError message={loadError} onRetry={() => void reload()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<UserPlus size={28} />}
          title={tab === "incoming" ? "No follow requests" : "No pending requests"}
          text={
            tab === "incoming"
              ? "When someone asks to follow your private account, their request will wait here."
              : "Requests you send to private accounts will appear here until they answer."
          }
          action={
            <Link href="/follows" className="s-cta">
              Find people to follow
            </Link>
          }
        />
      ) : (
        <div className="s-card m-4">
          {list.map((req) => {
            const otherId = tab === "incoming" ? req.fromId : req.toId;
            const profile = profiles[otherId];
            const name = profile?.displayName ?? "Someone";
            const username = profile?.username ?? "";
            const key = `${req.fromId}:${req.toId}`;
            const busy = busyKey === key;
            return (
              <div key={req.key} className="s-row-link">
                <Link href={username ? `/u/${username}` : "#"} className="shrink-0">
                  <Avatar src={profile?.avatarUrl ?? ""} alt="" size={44} mediaId={profile?.avatarMediaId} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={username ? `/u/${username}` : "#"}
                    className="block truncate text-small font-semibold text-fg no-underline hover:underline"
                  >
                    {name}
                  </Link>
                  <span className="block truncate text-footnote text-text-4">
                    @{username || "unknown"} · <RelativeTime iso={req.at} />
                  </span>
                </div>
                {tab === "incoming" ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      className="s-btn min-h-9 px-3.5"
                      disabled={busy}
                      onClick={() => void respond(req, true)}
                    >
                      <Check size={15} /> Accept
                    </button>
                    <button
                      type="button"
                      className="s-btn is-secondary min-h-9 px-3.5"
                      disabled={busy}
                      onClick={() => void respond(req, false)}
                    >
                      <X size={15} /> Decline
                    </button>
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden items-center gap-1 text-footnote text-text-4 sm:flex">
                      <Clock size={14} /> Pending
                    </span>
                    <button
                      type="button"
                      className="s-btn is-secondary min-h-9 px-3.5"
                      disabled={busy}
                      onClick={() => void cancel(req)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-center gap-2 py-6 text-footnote text-text-4">
        <UsersThree size={15} /> Private accounts approve followers by hand.
      </div>
    </>
  );
}
