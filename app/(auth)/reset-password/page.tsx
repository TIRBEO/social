"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle, LockKey } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import { PageLoading } from "@/components/empty-state";

function messageFor(code?: string): string {
  if (!code) return "Could not reset your password. Please try again.";
  return AUTH_MESSAGES[code] ?? "Could not reset your password. Please try again.";
}

function ResetPasswordInner() {
  const params = useSearchParams();
  const link = params.get("link") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!link) {
      setError("This reset link is missing. Open Mail and use the reset button on the message.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError(AUTH_MESSAGES.weak_password);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await getDataSource().resetPassword(link, password);
      if (!result.ok) {
        setError(messageFor(result.error));
        return;
      }
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      setError(messageFor(e instanceof Error ? e.message : undefined));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="s-auth-card">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
          <CheckCircle size={24} />
        </span>
        <h1 className="s-auth-title">Password updated</h1>
        <p className="s-auth-sub">
          Your password has been changed. You can now sign in with the new password on this device.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/feed" className="s-btn w-full no-underline">
            Continue to Tirbeo
          </Link>
          <Link href="/mail" className="s-btn is-secondary w-full no-underline">
            Open Mail
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="s-auth-card">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
        <LockKey size={24} />
      </span>
      <h1 className="s-auth-title">Choose a new password</h1>
      <p className="s-auth-sub">
        Use at least 8 characters with one letter and one number. The reset link works once.
      </p>

      {!link ? (
        <div className="s-notice is-error mt-5" role="alert">
          This page needs the reset link from your mail.{" "}
          <Link href="/mail" className="font-semibold text-accent-text no-underline hover:underline">
            Open Mail
          </Link>{" "}
          and press “Reset password” on the message.
        </div>
      ) : null}

      <form className="s-form mt-5" onSubmit={submit}>
        <label className="s-field">
          <span className="s-field-label">New password</span>
          <input
            className="s-input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            autoFocus
          />
        </label>
        <label className="s-field">
          <span className="s-field-label">Confirm new password</span>
          <input
            className="s-input"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
          />
        </label>
        {error ? (
          <div className="s-notice is-error" role="alert">
            {error}
          </div>
        ) : null}
        <button type="submit" className="s-btn w-full" disabled={busy || !link || !password || !confirm}>
          {busy ? "Updating…" : "Update password"}
        </button>
      </form>

      <div className="s-auth-links">
        <Link href="/mail">Open Mail</Link>
        <Link href="/feed">Back to Tirbeo</Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="s-auth-card">
          <PageLoading label="Loading reset form" />
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
