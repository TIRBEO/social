"use client";

import { useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/spinner";
import { useStore } from "@/lib/data/data-provider";
import { getDataSource } from "@/lib/data";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import type { Comment, Profile } from "@/lib/data/types";
import { Heart, Pencil, Trash2 } from "@tirbeo/design-tokens";
import { linkifyText } from "@/lib/linkify";
import { useT } from "@/lib/i18n";

/* ═══ Replies under a post: composer + threaded rows. ═══ */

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
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("reply.placeholder")} data-qa="comment-input" autoFocus={autoFocus}
        maxLength={500}
        className="h-10 flex-1 rounded-full border border-transparent bg-fill px-4 text-sm text-fg transition-colors placeholder:text-placeholder focus:bg-fill-hover"
      />
      <button
        type="submit"
        className="btn btn-primary btn-sm min-w-[58px]"
        disabled={!text.trim() || busy}
        aria-busy={busy || undefined}
        aria-label={busy ? t("reply.sending") : undefined}
      >
        {busy ? <Spinner size={13} /> : t("reply.send")}
      </button>
    </form>
  );
}

/** One reply under a post — the thread line continues through these. */
export function ReplyRow({ comment, author, replies = [] }: { comment: Comment; author: Profile | undefined; replies?: Comment[] }) {
  const { t } = useT();
  const { me, deleteComment, commentsVersion } = useStore();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  if (!author) return null;
  const mine = !!me && comment.authorId === me.id;
  const likedByMe = !!me && (comment.likeUserIds ?? []).includes(me.id);
  void commentsVersion; /* re-render when any comment mutates */

  return (
    <>
      <article className="th-post th-post--reply">
        <span className="th-thread-rail" aria-hidden="true">
          <Link href={`/u/${author.username}`} className="th-thread-avatar">
            <Avatar src={author.avatarUrl} alt="" size={30} mediaId={author.avatarMediaId} />
          </Link>
        </span>
        <div className="min-w-0 flex-1">
          <header className="th-post-meta">
            <Link href={`/u/${author.username}`} className="truncate font-semibold text-fg hover:underline">
              {author.displayName}
            </Link>
            <span className="text-subhead text-text-4">
              <RelativeTime iso={comment.createdAt} />
            </span>
            <button type="button" className="th-action ml-auto !min-h-0 !py-0 text-xs" onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}>
              {t("reply.reply")}
            </button>
            {mine && (
              <>
                <button type="button" className="icon-btn th-more" aria-label={t("reply.editAria")} data-qa="comment-edit" onClick={() => setEditing((v) => !v)}>
                  <Pencil className="size-[13px]" />
                </button>
                <button type="button" className="icon-btn th-more" aria-label={t("reply.deleteAria")} onClick={() => void deleteComment(comment.id)}>
                  <Trash2 className="size-[13px]" />
                </button>
              </>
            )}
          </header>
          <p className="th-post-text">
            {comment.deletedAt ? <i className="text-text-4">{t("reply.deletedRow")}</i> : editing ? null : linkifyText(comment.text)}
            {comment.editedAt && !comment.deletedAt && <span className="ml-1.5 text-footnote text-text-4">{t("reply.edited")}</span>}
          </p>
          {!comment.deletedAt && (
            <div className="mt-1 flex items-center gap-3">
              <button
                type="button"
                className={`chat-like-btn${likedByMe ? " is-on" : ""}`}
                aria-label={t(likedByMe ? "reply.unlikeAria" : "reply.likeAria")}
                onClick={() => void getDataSource().toggleCommentLike(comment.id).catch(() => undefined)}
              >
                <Heart className="size-[13px]" /> {(comment.likeUserIds ?? []).length || ""}
              </button>
            </div>
          )}
          {editing && (
            <EditReply comment={comment} onDone={() => setEditing(false)} />
          )}
          {replies.map((r) => (
            <NestedReply key={r.id} comment={r} />
          ))}
        </div>
      </article>
      {replyingTo === comment.id && (
        <div className="pl-16 pr-4 pb-2">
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
        <p className="text-sm text-text-2">{comment.deletedAt ? <i className="text-text-4">{t("reply.deletedShort")}</i> : linkifyText(comment.text)}</p>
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
      <input className="h-9 flex-1 rounded-full border border-transparent bg-fill px-3 text-sm text-fg" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} aria-label={t("reply.editAria")} data-qa="comment-edit-input" autoFocus />
      <button type="submit" data-qa="comment-edit-save" className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>{busy ? t("reply.saving") : t("reply.save")}</button>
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
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t("reply.inlinePlaceholder")} maxLength={500} className="h-9 flex-1 rounded-full border border-transparent bg-fill px-3 text-sm text-fg placeholder:text-placeholder focus:bg-fill-hover" />
      <button type="submit" className="btn btn-primary btn-xs" disabled={!text.trim()}>{t("reply.send")}</button>
    </form>
  );
}
