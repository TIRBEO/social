"use client";

import { useState, type FormEvent } from "react";
import {
  ChatTeardropText,
  Ghost,
  PaperPlaneTilt,
  Sparkle,
} from "@phosphor-icons/react";

type Confession = { id: string; text: string; at: string };
type Tab = "confessions" | "ask";

const initial: Confession[] = [
  {
    id: "a1",
    text: "I still check my old profile before posting here. No idea why.",
    at: "2h",
  },
  {
    id: "a2",
    text: "The best part of this app is the quiet timeline at 2am.",
    at: "5h",
  },
  {
    id: "a3",
    text: "I have rewritten this post four times and it still sounds weird.",
    at: "9h",
  },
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
    setConfessions((current) => [
      { id: `a_${Date.now()}`, text: value, at: "now" },
      ...current,
    ]);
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
      <header className="topbar">
        <h1>Anon Ask</h1>
      </header>

      <div className="tabs follows-tabs" role="tablist" aria-label="Anon Ask">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "confessions"}
          className={`tab ${tab === "confessions" ? "active" : ""}`}
          onClick={() => setTab("confessions")}
        >
          Confessions
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ask"}
          className={`tab ${tab === "ask" ? "active" : ""}`}
          onClick={() => setTab("ask")}
        >
          Ask
        </button>
      </div>

      {tab === "confessions" ? (
        <>
          <form className="anon-form" onSubmit={submit}>
            <span className="anon-mark">
              <Ghost size={24} />
            </span>
            <div className="anon-main">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Say it without your name…"
                aria-label="Anonymous post"
                maxLength={500}
              />
              <div className="anon-row">
                <span className="anon-hint">
                  No name, no handle. Just the post.
                </span>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={!text.trim()}
                >
                  <PaperPlaneTilt size={17} weight="fill" />
                  Post
                </button>
              </div>
            </div>
          </form>

          <div className="anon-list">
            {confessions.map((item) => (
              <article key={item.id} className="anon-item">
                <span className="anon-avatar">
                  <Ghost size={20} />
                </span>
                <div className="anon-body">
                  <div className="anon-head">
                    <strong>Anonymous</strong>
                    <span>· {item.at}</span>
                  </div>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="grok-page">
          <section className="grok-hero">
            <span className="grok-mark">
              <ChatTeardropText size={26} />
            </span>
            <h2>Ask anything</h2>
            <p>
              Get a quick idea, a draft reply, or a summary of what people are
              talking about.
            </p>
          </section>

          <form className="grok-form" onSubmit={ask}>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="What do you want to ask?"
              aria-label="Ask a question"
              maxLength={2000}
            />
            <div className="grok-form-row">
              <span className="grok-hint">
                {prompt.length > 0
                  ? `${prompt.length}/2000`
                  : "Ask in your own words"}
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
                <ChatTeardropText size={16} />
                Ask
              </div>
              <span className="grok-loading">Thinking it through…</span>
            </div>
          ) : null}

          {answer ? (
            <div className="grok-answer">
              <div className="grok-answer-head">
                <ChatTeardropText size={16} />
                Ask
              </div>
              {answer}
              <div className="grok-chips" style={{ padding: "14px 0 0" }}>
                <button
                  type="button"
                  className="grok-chip"
                  onClick={() => ask()}
                >
                  Ask again
                </button>
                <button
                  type="button"
                  className="grok-chip"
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
