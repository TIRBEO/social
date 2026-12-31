"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowClockwise, CheckCircle, ShieldCheck } from "@phosphor-icons/react";

function makeChallenge() {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  return { a, b };
}

export default function VerifyHumanPage() {
  /* Fixed first paint so server and client markup match; new challenges are
     rolled on demand. */
  const [challenge, setChallenge] = useState({ a: 3, b: 4 });
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!answer.trim()) {
      setError("Enter the answer to continue.");
      return;
    }
    if (Number(answer.trim()) === challenge.a + challenge.b) {
      setDone(true);
      return;
    }
    setError("That is not quite right. Try again.");
  }

  function newChallenge() {
    setChallenge(makeChallenge());
    setAnswer("");
    setError(null);
  }

  if (done) {
    return (
      <div className="s-auth-card">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
          <CheckCircle size={24} />
        </span>
        <h1 className="s-auth-title">Check complete</h1>
        <p className="s-auth-sub">
          Thanks — that confirms there is a person behind this browser session.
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

  return (
    <div className="s-auth-card">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
        <ShieldCheck size={24} />
      </span>
      <h1 className="s-auth-title">Confirm you are human</h1>
      <p className="s-auth-sub">
        Add the two numbers below. This lightweight check runs entirely in your browser.
      </p>

      <form className="s-form mt-5" onSubmit={submit}>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-field px-4 py-3">
          <span className="text-title3 font-bold tracking-tight text-fg">
            {challenge.a} + {challenge.b} = ?
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="New challenge"
            onClick={newChallenge}
          >
            <ArrowClockwise size={17} />
          </button>
        </div>
        <label className="s-field">
          <span className="s-field-label">Your answer</span>
          <input
            className="s-input"
            inputMode="numeric"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Type the sum"
            autoFocus
          />
        </label>
        {error ? (
          <div className="s-notice is-error" role="alert">
            {error}
          </div>
        ) : null}
        <button type="submit" className="s-btn w-full" disabled={!answer.trim()}>
          Verify
        </button>
      </form>

      <div className="s-auth-links">
        <Link href="/mail">Open Mail</Link>
        <Link href="/feed">Back to Tirbeo</Link>
      </div>
    </div>
  );
}
