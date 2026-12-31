"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  Clock,
  Devices,
  SignOut,
  Warning,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import type { SessionRecord } from "@/lib/data/types";
import { useSession } from "@/components/session-provider";
import { absoluteDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { SettingsTabs } from "@/components/settings-tabs";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";

export default function SessionsSettingsPage() {
  const router = useRouter();
  const { session, signOut } = useSession();
  const sessions = useLoad(() => getDataSource().listSessions(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = sessions.data ?? [];
  const currentId = session?.id ?? list[0]?.id;

  async function revoke(item: SessionRecord) {
    if (busyId) return;
    setBusyId(item.id);
    setNotice(null);
    setError(null);
    try {
      await getDataSource().revokeSession(item.id);
      setNotice(`Signed out ${item.label}.`);
      await sessions.reload();
    } catch {
      setError("Could not revoke that session. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function signOutEverywhere() {
    if (busyId) return;
    const others = list.filter((item) => item.id !== currentId);
    if (others.length === 0) return;
    setBusyId("all");
    setNotice(null);
    setError(null);
    try {
      await Promise.all(others.map((item) => getDataSource().revokeSession(item.id)));
      setNotice("All other sessions were signed out.");
      await sessions.reload();
    } catch {
      setError("Could not revoke all sessions. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader title="Sessions" subtitle="Where this account is signed in" back="/settings" />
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
            <Devices size={20} />
          </span>
          <p className="text-small leading-relaxed text-text-3">
            Sessions are kept in this browser’s local storage. Revoking another session signs that
            browser out the next time it checks in.
          </p>
        </div>

        {sessions.loading && list.length === 0 ? (
          <PageLoading label="Loading sessions" />
        ) : sessions.error && list.length === 0 ? (
          <PageError message={sessions.error} onRetry={() => void sessions.reload()} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Devices size={28} />}
            title="No active sessions"
            text="Sign in again to create a session for this browser."
          />
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h2 className="s-settings-heading m-0">Active sessions</h2>
              {list.some((item) => item.id !== currentId) ? (
                <button
                  type="button"
                  className="s-btn is-secondary min-h-8 px-3 text-footnote"
                  disabled={busyId !== null}
                  onClick={() => void signOutEverywhere()}
                >
                  {busyId === "all" ? "Signing out…" : "Sign out others"}
                </button>
              ) : null}
            </div>

            <div className="s-card mb-5">
              {list.map((item) => {
                const isCurrent = item.id === currentId;
                const busy = busyId === item.id;
                return (
                  <div key={item.id} className="flex items-start gap-3 border-b border-divider p-4 last:border-b-0">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-lg border border-border ${
                        isCurrent ? "bg-accent-soft text-accent-text" : "bg-field text-text-3"
                      }`}
                    >
                      {isCurrent ? <CheckCircle size={18} /> : <Devices size={18} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-small font-semibold text-fg">{item.label}</p>
                        {isCurrent ? <span className="s-badge">This browser</span> : null}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-footnote text-text-4">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} /> Active <RelativeTime iso={item.lastSeenAt} />
                        </span>
                        <span>· Signed in {absoluteDateTime(item.createdAt)}</span>
                      </p>
                    </div>
                    {isCurrent ? (
                      <button
                        type="button"
                        className="s-btn is-secondary min-h-9 px-3.5"
                        onClick={() => {
                          signOut();
                          router.replace("/feed");
                        }}
                      >
                        <SignOut size={15} /> Sign out
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="s-btn is-secondary min-h-9 px-3.5"
                        disabled={busy || busyId !== null}
                        onClick={() => void revoke(item)}
                      >
                        {busy ? "Revoking…" : "Revoke"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="flex items-start gap-2 px-1 text-footnote leading-relaxed text-text-4">
          <Warning size={15} className="mt-0.5 shrink-0" />
          Only browsers sharing this local dataset can see and revoke these sessions.
        </div>
      </div>
    </>
  );
}
