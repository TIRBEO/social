"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  ClockCounterClockwise,
  PaperPlaneTilt,
  Sparkle,
} from "@phosphor-icons/react";
import { GrokIcon } from "@/components/grok-icon";
import { PageHeader } from "@/components/page-header";
import { PageLoading } from "@/components/empty-state";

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
      <PageHeader title="Grok" subtitle="Your local timeline assistant" back="/explore" />

      <div className="s-settings-page">
        <section className="s-card mb-5 p-5">
          <span className="mb-3 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
            <GrokIcon size={24} weight="bold" />
          </span>
          <h2 className="text-title3 font-bold tracking-tight text-fg">Ask Grok anything</h2>
          <p className="mt-2 text-small leading-relaxed text-text-3">
            Get a fast take on what is happening, explain a post, or draft your next reply. This is a local demo response.
          </p>
        </section>

        <form className="s-form" onSubmit={ask}>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="What do you want to know?"
            aria-label="Ask Grok"
            maxLength={2000}
            className="s-textarea"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-footnote text-text-4">
              {prompt.length > 0 ? `${prompt.length}/2000` : "Press Ask to continue"}
            </span>
            <button type="submit" className="s-btn" disabled={!prompt.trim() || loading}>
              <PaperPlaneTilt size={17} weight="fill" />
              {loading ? "Thinking…" : "Ask"}
            </button>
          </div>
        </form>

        <div className="s-chip-row mt-4">
          {suggestions.map((item) => (
            <button key={item} type="button" className="th-tag" onClick={() => setPrompt(item)}>
              <Sparkle size={13} className="mr-1 inline" />
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="s-card mt-5 p-4">
            <div className="mb-1.5 flex items-center gap-2 text-footnote font-semibold text-fg">
              <GrokIcon size={16} /> Grok
            </div>
            <span className="text-small text-text-3">Reading the timeline…</span>
          </div>
        ) : null}

        {answer ? (
          <div className="s-card mt-5 p-4">
            <div className="mb-2 flex items-center gap-2 text-footnote font-semibold text-fg">
              <GrokIcon size={16} /> Grok
            </div>
            <p className="whitespace-pre-wrap text-small leading-relaxed text-text-2">{answer}</p>
            <div className="s-chip-row mt-4">
              <button type="button" className="th-tag" onClick={() => ask()}>
                <ClockCounterClockwise size={13} className="mr-1 inline" />
                Regenerate
              </button>
              <button
                type="button"
                className="th-tag"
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
    <Suspense fallback={<PageLoading label="Loading Grok" />}>
      <GrokInner />
    </Suspense>
  );
}
