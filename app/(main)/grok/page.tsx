"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClockCounterClockwise,
  PaperPlaneTilt,
  Sparkle,
} from "@phosphor-icons/react";
import { GrokIcon } from "@/components/grok-icon";

const suggestions = [
  "Summarize today's news",
  "Explain this post to me",
  "What's trending in tech?",
  "Write a better bio for me",
];

function answerFor(prompt: string) {
  const clean = prompt.trim().replace(/\s+/g, " ");
  const short = clean.length > 120 ? `${clean.slice(0, 117)}…` : clean;

  return [
    `Here is a quick read on “${short}”.`,
    "",
    "The conversation is moving fast, but three things stand out:",
    "• People care most about what changed today, not the backstory.",
    "• The strongest posts pair one concrete detail with a clear opinion.",
    "• Replies are where the useful context is hiding right now.",
    "",
    "Want me to turn this into a thread, a reply, or a short summary?",
  ].join("\n");
}

function GrokInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [prompt, setPrompt] = useState(params.get("q") ?? "");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const ask = (event?: FormEvent) => {
    event?.preventDefault();
    const value = prompt.trim();
    if (!value || loading) return;

    setLoading(true);
    setAnswer(null);
    window.setTimeout(() => {
      setAnswer(answerFor(value));
      setLoading(false);
    }, 650);
  };

  return (
    <>
      <header className="topbar">
        <button
          type="button"
          className="topbar-icon"
          aria-label="Back"
          onClick={() => router.back()}
        >
          <ArrowLeft size={20} />
        </button>
        <h1>Grok</h1>
      </header>

      <div className="grok-page">
        <section className="grok-hero">
          <span className="grok-mark">
            <GrokIcon size={26} weight="bold" />
          </span>
          <h2>Ask Grok anything</h2>
          <p>
            Get a fast take on what is happening, explain a post, or draft your
            next reply. This is a local demo response.
          </p>
        </section>

        <form className="grok-form" onSubmit={ask}>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="What do you want to know?"
            aria-label="Ask Grok"
            maxLength={2000}
          />
          <div className="grok-form-row">
            <span className="grok-hint">
              {prompt.length > 0 ? `${prompt.length}/2000` : "Press Ask to continue"}
            </span>
            <button
              type="submit"
              className="btn-primary"
              disabled={!prompt.trim() || loading}
            >
              <PaperPlaneTilt size={18} weight="fill" />
              {loading ? "Thinking…" : "Ask"}
            </button>
          </div>
        </form>

        <div className="grok-chips">
          {suggestions.map((item) => (
            <button
              key={item}
              type="button"
              className="grok-chip"
              onClick={() => setPrompt(item)}
            >
              <Sparkle size={14} />
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grok-answer">
            <div className="grok-answer-head">
              <GrokIcon size={16} />
              Grok
            </div>
            <span className="grok-loading">Reading the timeline…</span>
          </div>
        ) : null}

        {answer ? (
          <div className="grok-answer">
            <div className="grok-answer-head">
              <GrokIcon size={16} />
              Grok
            </div>
            {answer}
            <div className="grok-chips" style={{ padding: "14px 0 0" }}>
              <button
                type="button"
                className="grok-chip"
                onClick={() => ask()}
              >
                <ClockCounterClockwise size={14} />
                Regenerate
              </button>
              <button
                type="button"
                className="grok-chip"
                onClick={() => {
                  setAnswer(null);
                  setPrompt("");
                }}
              >
                Ask something else
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

export default function GrokPage() {
  return (
    <Suspense fallback={<div className="page-loading">Loading…</div>}>
      <GrokInner />
    </Suspense>
  );
}
