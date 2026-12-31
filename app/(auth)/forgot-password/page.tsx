"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { EnvelopeSimple, PaperPlaneTilt } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const value = email.trim();
    if (!value) {
      setError(AUTH_MESSAGES.invalid_email);
      return;
    }
    setBusy(true);
    try {
      await getDataSource().requestPasswordReset(value);
      setSent(true);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(AUTH_MESSAGES[code] ?? "Could not send a reset link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="s-auth-card">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
        <EnvelopeSimple size={24} />
      </span>

      {sent ? (
        <>
          <h1 className="s-auth-title">Check your inbox</h1>
          <p className="s-auth-sub">
            If an account exists for <strong className="font-semibold text-fg">{email.trim()}</strong>,
            we sent a message with a link to choose a new password.
          </p>

          <div className="s-notice is-success mt-5" role="status">
            Reset links are delivered to the Mail simulator in this browser. They work once and
            expire after use.
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <Link href="/mail" className="s-btn w-full no-underline">
              Open Mail
            </Link>
            <Link href="/feed" className="s-btn is-secondary w-full no-underline">
              Back to Tirbeo
            </Link>
          </div>

          <div className="s-auth-links">
            <button
              type="button"
              className="border-0 bg-transparent p-0 font-medium text-accent-text"
              onClick={() => {
                setSent(false);
                setError(null);
              }}
            >
              Use a different email
            </button>
            <Link href="/feed">Back to Home</Link>
          </div>
        </>
      ) : (
        <>
          <h1 className="s-auth-title">Reset your password</h1>
          <p className="s-auth-sub">
            Enter the email address on your account and we will send a link to choose a new
            password.
          </p>

          <form className="s-form mt-5" onSubmit={submit}>
            <label className="s-field">
              <span className="s-field-label">Email</span>
              <input
                className="s-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
              />
            </label>
            {error ? (
              <div className="s-notice is-error" role="alert">
                {error}
              </div>
            ) : null}
            <button type="submit" className="s-btn w-full" disabled={busy || !email.trim()}>
              <PaperPlaneTilt size={16} weight="fill" />
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>

          <div className="s-auth-links">
            <Link href="/feed">Back to Tirbeo</Link>
            <Link href="/mail">Open Mail</Link>
          </div>
        </>
      )}
    </div>
  );
}
