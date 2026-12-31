"use client";

import { useState, type FormEvent } from "react";
import {
  ChatTeardropText,
  Ghost,
  PaperPlaneTilt,
  Sparkle,
} from "@phosphor-icons/react";
import { PageHeader } from "@/components/page-header";

type Confession = { id: string; text: string; at: string };
type Tab = "confessions" | "ask";

const initial: Confession[] = [
  { id: "a1", text: "I still check my old profile before posting here. No idea why.", at: "2h" },
  { id: "a2", text: "The best part of this app is the quiet timeline at 2am.", at: "5h" },
  { id: "a3", text: "I have rewritten this post four times and it still sounds weird.", at: "9h" },
];

const suggestions = [
  "What should I post today?",
  "Explain the top trend",
  "Summarize this community",
  "Help me write a reply",
];

function answerFor(prompt: string) {
  const clean = prompt.trim().replace(/\s+/g, " ");
  const short = clean.length > 110 ? `${clean.slice(0, 107)}…` : clean;

  return [
    `Good question: “${short}”.`,
    "",
    "Here is a simple way to think about it:",
    "• Start with the one detail you actually care about.",
    "• Add your opinion, not just the news.",
    "• End with a question so people can reply.",
    "",
    "Want me to turn that into a post or a short thread?",
  ].join("\n");
}

export default function AnonymousPage() {
  const [tab, setTab] = useState<Tab>("confessions");
  const [confessions, setConfessions] = useState(initial);
  const [text, setText] = useState("");
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    setConfessions((current) => [{ id: `a_${Date.now()}`, text: value, at: "now" }, ...current]);
    setText("");
  };

  const ask = (event?: FormEvent) => {
    event?.preventDefault();
    const value = prompt.trim();
    if (!value || loading) return;

    setLoading(true);
    setAnswer(null);
    window.setTimeout(() => {
      setAnswer(answerFor(value));
      setLoading(false);
    }, 550);
  };

  return (
    <>
      <PageHeader title="Anon Ask" subtitle="No name, no handle — just the post" back="/feed" />

      <div className="s-tabs" role="tablist" aria-label="Anon Ask">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "confessions"}
          className={`s-tab${tab === "confessions" ? " is-active" : ""}`}
          onClick={() => setTab("confessions")}
        >
          Confessions
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ask"}
          className={`s-tab${tab === "ask" ? " is-active" : ""}`}
          onClick={() => setTab("ask")}
        >
          Ask
        </button>
      </div>

      {tab === "confessions" ? (
        <>
          <form className="s-composer" onSubmit={submit}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-text-3">
              <Ghost size={20} />
            </span>
            <div className="s-composer-box">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Say it without your name…"
                aria-label="Anonymous post"
                maxLength={500}
                className="s-composer-input"
              />
              <div className="s-composer-foot">
                <span className="s-muted text-footnote">No name, no handle. Just the post.</span>
                <div className="s-composer-spacer" />
                <button type="submit" className="s-post-btn-sm" disabled={!text.trim()}>
                  <PaperPlaneTilt size={14} weight="fill" className="mr-1 inline" />
                  Post
                </button>
              </div>
            </div>
          </form>

          <div>
            {confessions.map((item) => (
              <article key={item.id} className="s-post">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-text-3">
                  <Ghost size={20} />
                </span>
                <div className="s-post-body">
                  <div className="s-post-meta">
                    <span className="s-post-name">Anonymous</span>
                    <span className="s-post-dot">·</span>
                    <span className="s-post-time">{item.at}</span>
                  </div>
                  <p className="s-post-text">{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="s-settings-page">
          <section className="s-card mb-5 p-5">
            <span className="mb-3 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
              <ChatTeardropText size={24} />
            </span>
            <h2 className="text-title3 font-bold tracking-tight text-fg">Ask anything</h2>
            <p className="mt-2 text-small leading-relaxed text-text-3">
              Get a quick idea, a draft reply, or a summary of what people are talking about.
            </p>
          </section>

          <form className="s-form" onSubmit={ask}>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="What do you want to ask?"
              aria-label="Ask a question"
              maxLength={2000}
              className="s-textarea"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-footnote text-text-4">
                {prompt.length > 0 ? `${prompt.length}/2000` : "Ask in your own words"}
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
                <ChatTeardropText size={16} /> Ask
              </div>
              <span className="text-small text-text-3">Thinking it through…</span>
            </div>
          ) : null}

          {answer ? (
            <div className="s-card mt-5 p-4">
              <div className="mb-2 flex items-center gap-2 text-footnote font-semibold text-fg">
                <ChatTeardropText size={16} /> Ask
              </div>
              <p className="whitespace-pre-wrap text-small leading-relaxed text-text-2">{answer}</p>
              <div className="s-chip-row mt-4">
                <button type="button" className="th-tag" onClick={() => ask()}>
                  Ask again
                </button>
                <button
                  type="button"
                  className="th-tag"
                  onClick={() => {
                    setAnswer(null);
                    setPrompt("");
                  }}
                >
                  New question
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
