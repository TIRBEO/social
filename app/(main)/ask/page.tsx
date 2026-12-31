"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ChatTeardropText, PaperPlaneTilt, Question } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { PageHeader } from "@/components/page-header";
import { PostList } from "@/components/post-list";
import { useLoad } from "@/components/use-load";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";

export default function AskPage() {
  const { createPost } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const questions = useLoad(async () => {
    const page = await getDataSource().listFeed("discover", undefined, 60);
    return page.items.filter((p) => !p.deletedAt && p.text.includes("?"));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createPost(value);
      setText("");
      setNotice("Your question is live. Replies will show up in your notifications.");
      await questions.reload();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(AUTH_MESSAGES[code] ?? "Could not post your question. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Ask" subtitle="Questions from the community" back="/feed" />

      <div className="s-settings-page">
        <section className="s-card mb-5 p-5">
          <span className="mb-3 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
            <ChatTeardropText size={24} />
          </span>
          <h2 className="text-title3 font-bold tracking-tight text-fg">Ask the community</h2>
          <p className="mt-2 text-small leading-relaxed text-text-3">
            Looking for recommendations, advice or a second opinion? Ask everyone on Tirbeo and
            gather answers from your feed.
          </p>

          <form className="s-form mt-5" onSubmit={submit}>
            <label className="s-field">
              <span className="s-field-label">Your question</span>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="What do you want to know?"
                aria-label="Your question"
                maxLength={500}
                className="s-textarea"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="text-footnote text-text-4">
                {text.length}/500{text.trim() && !text.includes("?") ? " · End with a question mark" : ""}
              </span>
              <button type="submit" className="s-btn" disabled={!text.trim() || busy}>
                <PaperPlaneTilt size={17} weight="fill" />
                {busy ? "Asking…" : "Ask"}
              </button>
            </div>
            {notice ? (
              <div className="s-notice is-success" role="status">
                {notice}
              </div>
            ) : null}
            {error ? (
              <div className="s-notice is-error" role="alert">
                {error}
              </div>
            ) : null}
          </form>
        </section>

        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <h2 className="s-section-title m-0">Recent questions</h2>
          <span className="text-footnote text-text-4">
            {questions.data ? `${questions.data.length} ${questions.data.length === 1 ? "question" : "questions"}` : ""}
          </span>
        </div>

        <PostList
          posts={questions.data ?? []}
          loading={questions.loading}
          error={questions.error}
          onRetry={() => void questions.reload()}
          emptyIcon={<Question size={28} />}
          emptyTitle="No questions yet"
          emptyText="Be the first to ask something — your question will show up here and in the feed."
        />

        <div className="s-card mt-5 flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-text-3">
            <ChatTeardropText size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-small font-semibold text-fg">Prefer to stay anonymous?</p>
            <p className="text-footnote text-text-3">Share a thought without your name attached.</p>
          </div>
          <Link href="/anonymous" className="s-btn is-secondary min-h-9 px-3.5 no-underline">
            Anon Ask
          </Link>
        </div>
      </div>
    </>
  );
}
