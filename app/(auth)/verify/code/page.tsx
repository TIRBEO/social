"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowClockwise,
  CheckCircle,
  EnvelopeSimple,
  Warning,
} from "@phosphor-icons/react";
import { getDataSource, refreshCurrentUserFlag } from "@/lib/data";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import { PageLoading } from "@/components/empty-state";

type Status = "idle" | "verifying" | "success" | "error";

function VerifyCodeInner() {
  const params = useSearchParams();
  const queryToken = params.get("token") ?? "";
  const [tokenInput, setTokenInput] = useState(queryToken);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  async function runVerify(value: string) {
    const clean = value.trim();
    if (!clean) {
      setStatus("error");
      setError("Paste the verification link or code from Mail.");
      return;
    }
    setStatus("verifying");
    setError(null);
    try {
      const result = await getDataSource().verifyEmail(clean);
      if (!result.ok) {
        setStatus("error");
        setError(
          result.error
            ? (AUTH_MESSAGES[result.error] ?? "That link is no longer valid.")
            : "That link is no longer valid.",
        );
        return;
      }
      await refreshCurrentUserFlag();
      setStatus("success");
    } catch {
      setStatus("error");
      setError("Could not verify that link. Please try again.");
    }
  }

  useEffect(() => {
    if (!queryToken || started.current) return;
    started.current = true;
    void runVerify(queryToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryToken]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "verifying") return;
    void runVerify(tokenInput);
  }

  if (status === "success") {
    return (
      <div className="s-auth-card">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
          <CheckCircle size={24} />
        </span>
        <h1 className="s-auth-title">Email verified</h1>
        <p className="s-auth-sub">
          Your email address is confirmed. Posting and replying are unlocked for this account.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/feed" className="s-btn w-full no-underline">
            Continue to Tirbeo
          </Link>
          <Link href="/settings/account" className="s-btn is-secondary w-full no-underline">
            Account settings
          </Link>
        </div>
      </div>
    );
  }

  const verifying = status === "verifying";

  return (
    <div className="s-auth-card">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
        <EnvelopeSimple size={24} />
      </span>
      <h1 className="s-auth-title">Verify your email</h1>
      <p className="s-auth-sub">
        Open the verification message in Mail and press “Verify email”, or paste its link or code
        below.
      </p>

      {verifying && queryToken ? (
        <div className="s-notice mt-5 flex items-center gap-2" role="status">
          <ArrowClockwise size={15} className="animate-spin" /> Verifying your link…
        </div>
      ) : null}

      {error ? (
        <div className="s-notice is-error mt-5 flex items-start gap-2" role="alert">
          <Warning size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <form className="s-form mt-5" onSubmit={submit}>
        <label className="s-field">
          <span className="s-field-label">Verification link or code</span>
          <input
            className="s-input"
            value={tokenInput}
            onChange={(event) => setTokenInput(event.target.value)}
            placeholder="app://verify/…"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        <button type="submit" className="s-btn w-full" disabled={verifying || !tokenInput.trim()}>
          {verifying && !queryToken ? "Verifying…" : "Verify email"}
        </button>
      </form>

      <div className="s-auth-links">
        <Link href="/mail">Open Mail</Link>
        <Link href="/feed">Back to Tirbeo</Link>
      </div>
    </div>
  );
}

export default function VerifyCodePage() {
  return (
    <Suspense
      fallback={
        <div className="s-auth-card">
          <PageLoading label="Loading verification" />
        </div>
      }
    >
      <VerifyCodeInner />
    </Suspense>
  );
}
