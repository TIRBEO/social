"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, PencilSimple, Trash } from "@phosphor-icons/react";
import { Spinner } from "@/components/spinner";
import { useStore } from "@/lib/data/data-provider";
import { getDataSource } from "@/lib/data";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import type { Comment, Profile } from "@/lib/data/types";
import { linkifyText } from "@/lib/linkify";
import { useT } from "@/lib/i18n";

export function ReplyComposer({ postId, autoFocus }: { postId: string; autoFocus?: boolean }) {
  const { t } = useT();
  const { addComment } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      await addComment(postId, value);
      setText("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex items-center gap-2 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("reply.placeholder")}
        data-qa="comment-input"
        autoFocus={autoFocus}
        maxLength={500}
        className="s-chat-input"
      />
      <button
        type="submit"
        className="s-btn min-h-9 px-4"
        disabled={!text.trim() || busy}
        aria-busy={busy || undefined}
        aria-label={busy ? t("reply.sending") : undefined}
      >
        {busy ? <Spinner size={13} /> : t("reply.send")}
      </button>
    </form>
  );
}

export function ReplyRow({
  comment,
  author,
  replies = [],
}: {
  comment: Comment;
  author: Profile | undefined;
  replies?: Comment[];
}) {
  const { t } = useT();
  const { me, deleteComment, commentsVersion } = useStore();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  if (!author) return null;
  const mine = !!me && comment.authorId === me.id;
  const likedByMe = !!me && (comment.likeUserIds ?? []).includes(me.id);
  void commentsVersion;

  return (
    <>
      <article className="s-post">
        <Link href={`/u/${author.username}`} aria-label={author.displayName}>
          <Avatar src={author.avatarUrl} alt="" size={34} mediaId={author.avatarMediaId} />
        </Link>
        <div className="min-w-0 flex-1">
          <header className="s-post-meta">
            <Link href={`/u/${author.username}`} className="s-post-name">
              {author.displayName}
            </Link>
            <span className="s-post-handle">@{author.username}</span>
            <span className="s-post-dot">·</span>
            <span className="s-post-time">
              <RelativeTime iso={comment.createdAt} />
            </span>
            <button
              type="button"
              className="ml-auto text-caption1 font-medium text-accent-text hover:underline"
              onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
            >
              {t("reply.reply")}
            </button>
            {mine && (
              <>
                <button
                  type="button"
                  className="icon-btn size-7"
                  aria-label={t("reply.editAria")}
                  data-qa="comment-edit"
                  onClick={() => setEditing((v) => !v)}
                >
                  <PencilSimple size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn size-7 text-danger-text"
                  aria-label={t("reply.deleteAria")}
                  onClick={() => void deleteComment(comment.id)}
                >
                  <Trash size={13} />
                </button>
              </>
            )}
          </header>
          {!editing && (
            <p className="s-post-text">
              {comment.deletedAt ? (
                <i className="text-text-4">{t("reply.deletedRow")}</i>
              ) : (
                linkifyText(comment.text)
              )}
              {comment.editedAt && !comment.deletedAt && (
                <span className="ml-1.5 text-footnote text-text-4">{t("reply.edited")}</span>
              )}
            </p>
          )}
          {!comment.deletedAt && (
            <div className="mt-1 flex items-center gap-3">
              <button
                type="button"
                className={`s-action${likedByMe ? " is-liked" : ""}`}
                aria-label={t(likedByMe ? "reply.unlikeAria" : "reply.likeAria")}
                onClick={() => void getDataSource().toggleCommentLike(comment.id).catch(() => undefined)}
              >
                <Heart size={14} weight={likedByMe ? "fill" : "regular"} /> {(comment.likeUserIds ?? []).length || ""}
              </button>
            </div>
          )}
          {editing && <EditReply comment={comment} onDone={() => setEditing(false)} />}
          {replies.map((r) => (
            <NestedReply key={r.id} comment={r} />
          ))}
        </div>
      </article>
      {replyingTo === comment.id && (
        <div className="px-12 pb-2">
          <InlineReply postId={comment.postId} parentId={comment.id} onDone={() => setReplyingTo(null)} />
        </div>
      )}
    </>
  );
}

function NestedReply({ comment }: { comment: Comment }) {
  const { t } = useT();
  const { profilesById } = useStore();
  const author = profilesById[comment.authorId];
  if (!author) return null;
  return (
    <div className="mt-2 flex items-start gap-2 rounded-xl bg-surface-2 p-2">
      <Avatar src={author.avatarUrl} alt="" size={22} mediaId={author.avatarMediaId} />
      <div className="min-w-0">
        <span className="text-footnote font-semibold text-fg">{author.displayName}</span>
        <p className="text-small text-text-2">
          {comment.deletedAt ? <i className="text-text-4">{t("reply.deletedShort")}</i> : linkifyText(comment.text)}
        </p>
      </div>
    </div>
  );
}

function EditReply({ comment, onDone }: { comment: Comment; onDone: () => void }) {
  const { t } = useT();
  const [text, setText] = useState(comment.text);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-2 flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        try {
          await getDataSource().editComment(comment.id, text);
          onDone();
        } finally {
          setBusy(false);
        }
      }}
    >
      <input
        className="s-chat-input"
        value={text}
        maxLength={500}
        onChange={(e) => setText(e.target.value)}
        aria-label={t("reply.editAria")}
        data-qa="comment-edit-input"
        autoFocus
      />
      <button type="submit" data-qa="comment-edit-save" className="s-btn min-h-9 px-4" disabled={busy || !text.trim()}>
        {busy ? t("reply.saving") : t("reply.save")}
      </button>
    </form>
  );
}

function InlineReply({ postId, parentId, onDone }: { postId: string; parentId: string; onDone: () => void }) {
  const { t } = useT();
  const { addComment } = useStore();
  const [text, setText] = useState("");
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        await addComment(postId, text, parentId);
        onDone();
      }}
    >
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("reply.inlinePlaceholder")}
        maxLength={500}
        className="s-chat-input"
      />
      <button type="submit" className="s-btn min-h-9 px-4" disabled={!text.trim()}>
        {t("reply.send")}
      </button>
    </form>
  );
}
