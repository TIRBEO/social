"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { ReplyComposer } from "@/components/comment-composer";
import { ReportSheet } from "@/components/report-sheet";
import { linkifyText } from "@/lib/linkify";
import { Spinner } from "@/components/spinner";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { absoluteDateTime } from "@/lib/format";
import { getDataSource } from "@/lib/data";
import type { Post, Profile } from "@/lib/data/types";
import { compactCount } from "@/lib/format";
import { releaseMediaUrl } from "@/lib/data/local/media";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreVertical,
  Repeat,
  Send,
  Trash2,
  Pencil,
  defineSymbol,
} from "@tirbeo/design-tokens";
const FlagSymbol = defineSymbol('SFFlag');

/* Threads' post: avatar with the connector line running through it, a dense
   meta row, the text, then a quiet action row. Liking is optimistic against
   the mock store — no server round-trip exists yet. */

export function PostCard({
  post,
  author,
  showThreadLine = true,
  detail = false,
}: {
  post: Post;
  author: Profile | undefined;
  showThreadLine?: boolean;
  detail?: boolean;
}) {
  const { me, feed, toggleLike, loadComments, repost, undoRepost, deletePost, editPost } = useStore();
  const { t } = useT();
  const router = useRouter();
  const [likeBusy, setLikeBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLSpanElement | null>(null);
  const [reporting, setReporting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [shareDone, setShareDone] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [quoted, setQuoted] = useState<Post | null>(null);
  const [quoteBox, setQuoteBox] = useState(false);
  const [repostedByMe, setRepostedByMe] = useState<string | null>(null);
  const [bookmarked, setBookmarked] = useState(false);

  /* Resolve blob media once per mount; remote imageUrl seeds still work. */
  useEffect(() => {
    let cancelled = false;
    const ids = post.mediaIds ?? [];
    if (ids.length === 0) { setMediaUrls([]); return; }
    void Promise.all(ids.map((id) => getDataSource().getMediaUrl(id).catch(() => ""))).then((urls) => {
      if (cancelled) urls.forEach((u) => u && URL.revokeObjectURL(u));
      else setMediaUrls(urls.filter(Boolean));
    });
    return () => {
      cancelled = true;
      ids.forEach((id) => releaseMediaUrl(id));
    };
  }, [post.mediaIds]);

  /* Quote-reposts render their original inline. */
  useEffect(() => {
    const targetId = post.quotedPostId ?? post.repostOfId;
    if (!targetId || quoted?.id === targetId) return;
    let cancelled = false;
    void getDataSource().getPost(targetId).then((p) => !cancelled && setQuoted(p));
    return () => { cancelled = true; };
  }, [post.quotedPostId, post.repostOfId, quoted?.id]);

  /* Did I already repost this? The rendered feed folds repost rows away, so
     derive the Undo state from the store's source directly — asking the source
     keeps it correct even when the page window omits the row. */
  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    void getDataSource().hasRepostOf(post.id).then((id) => {
      if (!cancelled) setRepostedByMe(id);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [me, post.id, feed]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getDataSource().listMuted(), getDataSource().listBlocked()])
      .then(([m, b]) => {
        if (cancelled) return;
        setMuted(m.some((p) => p.id === post.authorId));
        setBlocked(b.some((p) => p.id === post.authorId));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [post.authorId, feed]);

  /* Menus close on Escape or any click outside — keyboard and mouse parity. */
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  /* Saved-state is store truth: a bookmark page visit or another tab's toggle
     must not leave this button stuck on a stale local guess. */
  useEffect(() => {
    let cancelled = false;
    void getDataSource().listBookmarks().then((list) => {
      if (!cancelled) setBookmarked(list.some((p) => p.id === post.id));
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [post.id, feed]);

  if (!author) return null;

  const liked = me ? post.likeUserIds.includes(me.id) : false;
  const isMine = !!me && post.authorId === me.id;
  const sources = [...mediaUrls, ...(post.imageUrl ? [post.imageUrl] : [])];
  const count = sources.length;

  async function like() {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      await toggleLike(post.id);
    } finally {
      setLikeBusy(false);
    }
  }

  async function sharePost() {
    const url = `${window.location.origin}/p/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: author?.displayName ?? "", text: post.text.slice(0, 120), url });
      else {
        await navigator.clipboard.writeText(url);
        setShareDone(true);
        setTimeout(() => setShareDone(false), 1800);
      }
    } catch {
      /* dismissed */
    }
  }

  async function runModeration(authorId: string, action: "mute" | "unmute" | "block" | "unblock") {
    const src = getDataSource();
    try {
      if (action === "mute") { await src.mute(authorId); setMuted(true); }
      else if (action === "unmute") { await src.unmute(authorId); setMuted(false); }
      else if (action === "block") { await src.block(authorId); setBlocked(true); }
      else { await src.unblock(authorId); setBlocked(false); }
      setMenuOpen(false);
    } catch {
      /* blocked-by-block etc — the fold will hide the card anyway */
    }
  }

  async function onRepost() {
    if (repostedByMe) await undoRepost(repostedByMe);
    else await repost(post.id);
  }

  async function saveEdit() {
    if (!draft.trim()) return;
    await editPost(post.id, draft);
    setEditing(false);
    setMenuOpen(false);
  }

  return (
    <article className="th-post">
      {showThreadLine && (
        <span className="th-thread-rail" aria-hidden="true">
          <Link href={`/u/${author.username}`} className="th-thread-avatar" aria-label={author.displayName}>
            <Avatar src={author.avatarUrl} alt="" size={38} mediaId={author.avatarMediaId} />
          </Link>
          <i className="th-thread-line" />
        </span>
      )}
      {!showThreadLine && (
        <Link href={`/u/${author.username}`} className="th-thread-avatar" aria-label={author.displayName}>
          <Avatar src={author.avatarUrl} alt="" size={38} mediaId={author.avatarMediaId} />
        </Link>
      )}

      <div className="min-w-0 flex-1">
        <header className="th-post-meta">
          <Link href={`/u/${author.username}`} className="truncate font-semibold text-fg hover:underline">
            {author.displayName}
          </Link>
          <Link href={`/u/${author.username}`} className="truncate text-subhead text-text-4 hover:underline">
            @{author.username}
          </Link>                          <span className="text-subhead text-text-4">·</span>                          <span className="shrink-0 text-subhead text-text-4">
            <RelativeTime iso={post.createdAt} />
          </span>

          {post.editedAt && (

            <span className="shrink-0 text-footnote text-text-4" title={`Edited ${absoluteDateTime(post.editedAt)}`}>
              · edited
            </span>
          )}
          <span className="relative" ref={menuRef}>
            <button
              type="button"
              className="icon-btn th-more"
              aria-label={t("post.options")}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreVertical className="size-[15px]" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-7 z-30 w-44 rounded-xl border border-hairline bg-surface py-1 shadow-pop" role="menu">
                {isMine ? (
                  <>
                    <button type="button" role="menuitem" className="th-menu-item" onClick={() => { setDraft(post.text); setEditing(true); }}>
                      <Pencil className="size-[14px]" /> {t("post.edit")}
                    </button>
                    <button type="button" role="menuitem" className="th-menu-item text-danger-text" onClick={() => { void deletePost(post.id); setMenuOpen(false); }}>
                      <Trash2 className="size-[14px]" /> {t("post.delete")}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" role="menuitem" className="th-menu-item" onClick={() => { setReporting(true); setMenuOpen(false); }}>
                      {t("mod.report")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="th-menu-item"
                      onClick={() => void runModeration(post.authorId, muted ? "unmute" : "mute")}
                    >
                      {t(muted ? "mod.unmuteAuthor" : "mod.muteAuthor")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="th-menu-item text-danger-text"
                      onClick={() => void runModeration(post.authorId, blocked ? "unblock" : "block")}
                    >
                      {t(blocked ? "mod.unblockAuthor" : "mod.blockAuthor")}
                    </button>
                  </>
                )}
              </div>
            )}
          </span>
        </header>

        {editing ? (
          <div className="mt-1 flex flex-col gap-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} className="ob-input min-h-[64px] resize-y text-[16px]" aria-label="Edit post text" autoFocus />
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary btn-xs" onClick={() => void saveEdit()}>Save</button>
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => { setEditing(false); setMenuOpen(false); }}>Cancel</button>
            </div>
          </div>
        ) : detail ? (
          <p className="th-post-text">{post.text}</p>
        ) : (
          <div
            role="link"
            tabIndex={0}
            className="th-post-text block cursor-pointer hover:opacity-90"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a,button")) return;
              router.push(`/p/${post.id}`);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") router.push(`/p/${post.id}`);
            }}
          >
            {linkifyText(post.text)}
          </div>
        )}

        {(post.imageUrl || mediaUrls.length > 0) && (
          <div className={`th-media-grid${count === 1 ? " is-single" : count === 3 ? " is-trio" : ""}`}>
            {sources.map((src, i) => (
              <img key={i} src={src} alt="" loading="lazy" className="th-media-cell" />
            ))}
          </div>
        )}

        {(post.quotedPostId || post.repostOfId) && quoted && (
          <div className="mt-2 rounded-xl border border-hairline p-3">
            <span className="font-semibold text-fg">@{quoted.authorId.replace(/^u_/, "")}</span>
            <p className="mt-1 line-clamp-3 text-sm text-text-2">{quoted.text}</p>
          </div>
        )}

        <div className="th-post-actions">
          <button
            type="button"
            className={`th-action${liked ? " is-on" : ""}`}
            onClick={like}
            aria-pressed={liked}
            aria-label={liked ? t("post.unlike") : t("post.like")}
          >
            {likeBusy && !liked ? <Spinner size={13} /> : <Heart className="size-[18px]" />}
            {post.likeUserIds.length > 0 && <span>{compactCount(post.likeUserIds.length)}</span>}
          </button>
          <button
            type="button"
            className="th-action"
            aria-label={t("post.reply")}
            onClick={() => {
              if (!detail) void loadComments(post.id);
            }}
          >
            <MessageCircle className="size-[18px]" />
            {post.commentIds.length > 0 && <span>{compactCount(post.commentIds.length)}</span>}
          </button>
          <button
            type="button"
            className={`th-action${repostedByMe ? " is-on" : ""}`}
            onClick={() => void onRepost()}
            aria-pressed={!!repostedByMe}
            aria-label={repostedByMe ? t("post.undoRepost") : t("post.repost")}
            onContextMenu={(e) => { e.preventDefault(); setQuoteBox(true); }}
          >
            <Repeat className="size-[18px]" />
            {repostedByMe && <span>{t("post.undoRepost")}</span>}
          </button>
          {detail && (
            <button
              type="button"
              className={`th-action${bookmarked ? " is-on" : ""}`}
              aria-pressed={bookmarked}
              aria-label={t("post.bookmark")}
              onClick={async () => {
                const on = await getDataSource().toggleBookmark(post.id);
                setBookmarked(on);
              }}
            >
              <Bookmark className="size-[17px]" />
              <span>{bookmarked ? t("post.saved") : t("post.bookmark")}</span>
            </button>
          )}            <button
              type="button"
              className={`th-action th-action--quiet${shareDone ? " is-on" : ""}`}
              aria-label={t("post.share")}
              onClick={() => void sharePost()}
            >
              <Send className="size-[18px]" />
              {shareDone && <span>{t("post.linkCopied")}</span>}
            </button>
            <button
              type="button"
              className={`th-action${blocked ? " is-on" : ""} th-action--flag`}
              aria-label={t("post.flag")}
              onClick={() => { setBlocked(blocked ? false : true); setMenuOpen(false); }}
            >
              <FlagSymbol className="size-[18px]" />
              {blocked && <span>1</span>}
            </button>
        </div>

        {quoteBox && (
          <div className="mb-2 rounded-xl border border-hairline p-3">
            <textarea
              className="ob-input min-h-[52px] resize-y text-sm"
              placeholder={t("quote.placeholder")} data-qa="quote-input"
              maxLength={500}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => { setQuoteBox(false); setDraft(post.text); }}>Cancel</button>
              <button
                type="button"
                data-qa="quote-submit"
                className="btn btn-primary btn-xs"
                onClick={async () => { await repost(post.id, draft.trim() || undefined); setQuoteBox(false); setDraft(""); }}
              >
                {t("post.quoteRepost")}
              </button>
            </div>
          </div>
        )}

        {detail && <div className="th-replies"><ReplyComposer postId={post.id} /></div>}
        {reporting && (
          <ReportSheet targetType="post" targetId={post.id} onClose={() => setReporting(false)} />
        )}
      </div>
    </article>
  );
}
