"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChatTeardropText, EyeSlash, Ghost, ShieldCheck, Sparkle } from "@phosphor-icons/react";
import { PageHeader } from "@/components/page-header";

const GHOST_KEY = "tirbeo.social.ghost";

export default function GhostPage() {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      setOn(window.localStorage.getItem(GHOST_KEY) === "1");
    } catch {
      /* storage blocked — default off */
    }
    setReady(true);
  }, []);

  function toggle() {
    const next = !on;
    setOn(next);
    try {
      if (next) window.localStorage.setItem(GHOST_KEY, "1");
      else window.localStorage.removeItem(GHOST_KEY);
    } catch {
      /* preference still applies for this visit */
    }
    setNotice(next ? "Ghost mode is on for this browser." : "Ghost mode is off.");
  }

  return (
    <>
      <PageHeader title="Ghost mode" subtitle="A quieter way to browse" back="/settings" />

      <div className="s-settings-page">
        <section className="s-card mb-5 p-5">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
              <Ghost size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-title3 font-bold tracking-tight text-fg">Ghost mode</h2>
              <p className="mt-2 text-small leading-relaxed text-text-3">
                Keep a quiet browsing preference saved on this device. Your account, posts and
                messages stay exactly as they are — only the choice is remembered here.
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-small font-semibold text-fg">
                  {!ready ? "Checking…" : on ? "On" : "Off"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label="Ghost mode"
                  className={`s-switch${on ? " is-on" : ""}`}
                  disabled={!ready}
                  onClick={toggle}
                />
              </div>
            </div>
          </div>
          {notice ? (
            <div className={`s-notice mt-4 ${on ? "is-success" : ""}`} role="status">
              {notice}
            </div>
          ) : null}
        </section>

        <h2 className="s-settings-heading">What it does</h2>
        <div className="s-card mb-5">
          <div className="s-switch-row">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
              <EyeSlash size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-fg">Stays on this device</span>
              <span className="mt-0.5 block text-footnote text-text-4">
                The setting lives in this browser only and never leaves your account.
              </span>
            </span>
          </div>
          <div className="s-switch-row">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
              <ShieldCheck size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-fg">Changes nothing on your profile</span>
              <span className="mt-0.5 block text-footnote text-text-4">
                No post is created, no follow is changed and nobody is notified.
              </span>
            </span>
          </div>
          <div className="s-switch-row">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
              <Sparkle size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-fg">Pairs with Anonymous Ask</span>
              <span className="mt-0.5 block text-footnote text-text-4">
                Post a confession or question without your name when you want to.
              </span>
            </span>
          </div>
        </div>

        <div className="s-card flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-text-3">
            <ChatTeardropText size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-small font-semibold text-fg">Want to post anonymously?</p>
            <p className="text-footnote text-text-3">Open Anon Ask and share without your handle.</p>
          </div>
          <Link href="/anonymous" className="s-btn is-secondary min-h-9 px-3.5 no-underline">
            Open
          </Link>
        </div>
      </div>
    </>
  );
}
