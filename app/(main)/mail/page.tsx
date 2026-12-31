"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowClockwise,
  CheckCircle,
  Envelope,
  EnvelopeOpen,
  PaperPlaneTilt,
  Warning,
} from "@phosphor-icons/react";
import { refreshCurrentUserFlag } from "@/lib/data";
import type { MailItem } from "@/lib/data/types";
import { applyVerifyLink, listMail, markRead } from "@/lib/mail/outbox";
import { PageHeader } from "@/components/page-header";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";

function isVerifyLink(link?: string) {
  return Boolean(link && link.startsWith("app://verify/"));
}

function isResetLink(link?: string) {
  return Boolean(link && link.startsWith("app://reset/"));
}

export default function MailPage() {
  const mail = useLoad(() => listMail(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = mail.data ?? [];
  const unread = items.filter((m) => !m.read).length;

  async function markItemRead(item: MailItem) {
    if (item.read) return;
    await markRead(item.id).catch(() => undefined);
    await mail.reload();
  }

  async function markAllRead() {
    const pending = items.filter((m) => !m.read);
    if (pending.length === 0) return;
    await Promise.all(pending.map((m) => markRead(m.id).catch(() => undefined)));
    await mail.reload();
  }

  async function verify(item: MailItem) {
    if (!item.link || busyId) return;
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      const result = await applyVerifyLink(item.link);
      if (!result.ok) {
        setError(result.error ? `That link is no longer valid (${result.error}).` : "That link is no longer valid.");
        return;
      }
      await refreshCurrentUserFlag();
      await markRead(item.id).catch(() => undefined);
      setNotice("Email verified. You can post right away.");
      await mail.reload();
    } catch {
      setError("Could not verify that link. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Mail"
        subtitle={unread > 0 ? `${unread} unread` : "Simulated inbox for this browser"}
        back="/settings"
        action={
          <div className="flex items-center gap-1.5">
            {unread > 0 ? (
              <button
                type="button"
                className="s-btn is-secondary min-h-9 px-3.5"
                onClick={() => void markAllRead()}
              >
                <CheckCircle size={15} /> Mark all read
              </button>
            ) : null}
            <button
              type="button"
              className="icon-btn"
              aria-label="Refresh mail"
              onClick={() => void mail.reload()}
            >
              <ArrowClockwise size={18} />
            </button>
          </div>
        }
      />

      <div className="s-notice m-4">
        Messages from Tirbeo land here instead of a real inbox. Open a message to verify your email
        or reset a password.
      </div>

      {notice ? (
        <div className="s-notice is-success mx-4 mb-4" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="s-notice is-error mx-4 mb-4" role="alert">
          {error}
        </div>
      ) : null}

      {mail.loading && items.length === 0 ? (
        <PageLoading label="Loading mail" />
      ) : mail.error && items.length === 0 ? (
        <PageError message={mail.error} onRetry={() => void mail.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Envelope size={28} />}
          title="Your inbox is empty"
          text="Verification and password reset messages will appear here when you request them."
          action={
            <Link href="/settings/account" className="s-cta">
              Account settings
            </Link>
          }
        />
      ) : (
        <ul className="list-none">
          {items.map((item) => {
            const verifyItem = isVerifyLink(item.link);
            const resetItem = isResetLink(item.link);
            return (
              <li key={item.id} className={`border-b border-divider ${item.read ? "" : "bg-accent-soft/30"}`}>
                <div className="flex items-start gap-3 px-4 py-3.5">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-full border border-border ${
                      item.read ? "bg-field text-text-3" : "bg-accent-soft text-accent-text"
                    }`}
                  >
                    {item.read ? <EnvelopeOpen size={19} /> : <Envelope size={19} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-small ${item.read ? "font-medium text-text-2" : "font-bold text-fg"}`}>
                        {item.subject}
                      </p>
                      {!item.read ? (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-caption1 text-text-4">
                      To {item.to} · <RelativeTime iso={item.at} />
                    </p>
                    <p className="mt-2 text-small leading-relaxed text-text-3">{item.body}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {verifyItem ? (
                        <button
                          type="button"
                          className="s-btn min-h-9 px-3.5"
                          disabled={busyId === item.id}
                          onClick={() => void verify(item)}
                        >
                          <CheckCircle size={15} />
                          {busyId === item.id ? "Verifying…" : "Verify email"}
                        </button>
                      ) : null}
                      {resetItem && item.link ? (
                        <Link
                          href={`/reset-password?link=${encodeURIComponent(item.link)}`}
                          className="s-btn min-h-9 px-3.5 no-underline"
                          onClick={() => void markItemRead(item)}
                        >
                          <PaperPlaneTilt size={15} />
                          Reset password
                        </Link>
                      ) : null}
                      {!item.read ? (
                        <button
                          type="button"
                          className="s-btn is-quiet min-h-9 px-3.5"
                          onClick={() => void markItemRead(item)}
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                    {verifyItem || resetItem ? (
                      <p className="mt-2 flex items-center gap-1.5 break-all text-caption1 text-text-4">
                        <Warning size={13} className="shrink-0" />
                        Link: {item.link}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
