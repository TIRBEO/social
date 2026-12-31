"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookmarkSimple,
  ChatCircle,
  DotsThreeVertical,
  Flag,
  Heart,
  PaperPlaneTilt,
  PencilSimple,
  Repeat,
  Trash,
  X,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { ReportSheet } from "@/components/report-sheet";
import { Spinner } from "@/components/spinner";
import { linkifyText } from "@/lib/linkify";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { absoluteDateTime, compactCount } from "@/lib/format";
import { getDataSource } from "@/lib/data";
import { releaseMediaUrl } from "@/lib/data/local/media";
import type { Post, Profile } from "@/lib/data/types";

export function PostCard({
  post,
  author,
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

  useEffect(() => {
    let cancelled = false;
    const ids = post.mediaIds ?? [];
    if (ids.length === 0) {
      setMediaUrls([]);
      return;
    }
    void Promise.all(ids.map((id) => getDataSource().getMediaUrl(id).catch(() => ""))).then((urls) => {
      if (cancelled) urls.forEach((u) => u && URL.revokeObjectURL(u));
      else setMediaUrls(urls.filter(Boolean));
    });
    return () => {
      cancelled = true;
      ids.forEach((id) => releaseMediaUrl(id));
    };
  }, [post.mediaIds]);

  useEffect(() => {
    const targetId = post.quotedPostId ?? post.repostOfId;
    if (!targetId || quoted?.id === targetId) return;
    let cancelled = false;
    void getDataSource().getPost(targetId).then((p) => !cancelled && setQuoted(p));
    return () => {
      cancelled = true;
    };
  }, [post.quotedPostId, post.repostOfId, quoted?.id]);

  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    void getDataSource()
      .hasRepostOf(post.id)
      .then((id) => {
        if (!cancelled) setRepostedByMe(id);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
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
    return () => {
      cancelled = true;
    };
  }, [post.authorId, feed]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    let cancelled = false;
    void getDataSource()
      .listBookmarks()
      .then((list) => {
        if (!cancelled) setBookmarked(list.some((p) => p.id === post.id));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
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
      if (action === "mute") {
        await src.mute(authorId);
        setMuted(true);
      } else if (action === "unmute") {
        await src.unmute(authorId);
        setMuted(false);
      } else if (action === "block") {
        await src.block(authorId);
        setBlocked(true);
      } else {
        await src.unblock(authorId);
        setBlocked(false);
      }
      setMenuOpen(false);
    } catch {
      /* blocked-by-block etc. */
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
    <article className={`s-post${detail ? " s-post--detail" : ""}`}>
      <Link href={`/u/${author.username}`} className="s-post-avatar" aria-label={author.displayName}>
        <Avatar src={author.avatarUrl} alt="" size={40} mediaId={author.avatarMediaId} />
      </Link>

      <div className="s-post-body">
        <header className="s-post-meta">
          <Link href={`/u/${author.username}`} className="s-post-name">
            {author.displayName}
          </Link>
          <span className="s-post-handle">@{author.username}</span>
          <span className="s-post-dot">·</span>
          <Link href={`/p/${post.id}`} className="s-post-time">
            <RelativeTime iso={post.createdAt} />
          </Link>
          {post.editedAt && (
            <span className="s-post-time" title={`Edited ${absoluteDateTime(post.editedAt)}`}>
              · edited
            </span>
          )}
          <span className="s-post-more" ref={menuRef}>
            <button
              type="button"
              className="icon-btn size-8"
              aria-label={t("post.options")}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <DotsThreeVertical size={18} />
            </button>
            {menuOpen && (
              <div className="s-menu" role="menu">
                {isMine ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="s-menu-item"
                      onClick={() => {
                        setDraft(post.text);
                        setEditing(true);
                        setMenuOpen(false);
                      }}
                    >
                      <PencilSimple size={15} /> {t("post.edit")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="s-menu-item text-danger-text"
                      onClick={() => {
                        void deletePost(post.id);
                        setMenuOpen(false);
                      }}
                    >
                      <Trash size={15} /> {t("post.delete")}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="s-menu-item"
                      onClick={() => {
                        setReporting(true);
                        setMenuOpen(false);
                      }}
                    >
                      <Flag size={15} /> {t("mod.report")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="s-menu-item"
                      onClick={() => void runModeration(post.authorId, muted ? "unmute" : "mute")}
                    >
                      {t(muted ? "mod.unmuteAuthor" : "mod.muteAuthor")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="s-menu-item text-danger-text"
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

        {post.repostOfId && !post.text && !post.quotedPostId ? null : null}

        {editing ? (
          <div className="mt-2 flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              className="s-textarea min-h-[72px]"
              aria-label="Edit post text"
              autoFocus
            />
            <div className="flex gap-2">
              <button type="button" className="s-btn min-h-8 px-3 text-footnote" onClick={() => void saveEdit()}>
                Save
              </button>
              <button
                type="button"
                className="s-btn is-secondary min-h-8 px-3 text-footnote"
                onClick={() => {
                  setEditing(false);
                  setMenuOpen(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : detail ? (
          <p className="s-post-text">{linkifyText(post.text)}</p>
        ) : (
          <div
            role="link"
            tabIndex={0}
            className="s-post-text cursor-pointer"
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

        {count > 0 && (
          <div className={`s-media-grid${count === 1 ? " is-single" : count > 1 ? " is-multi" : ""}`}>
            {sources.map((src, i) => (
              <img key={i} src={src} alt="" loading="lazy" className="s-media-cell" />
            ))}
          </div>
        )}

        {(post.quotedPostId || post.repostOfId) && quoted && (
          <div className="mt-2 rounded-xl border border-border p-3">
            <span className="text-small font-semibold text-fg">@{quoted.authorId.replace(/^u_/, "")}</span>
            <p className="mt-1 line-clamp-3 text-small text-text-2">{quoted.text}</p>
          </div>
        )}

        <div className="s-actions">
          <button
            type="button"
            className={`s-action${liked ? " is-liked" : ""}`}
            onClick={like}
            aria-pressed={liked}
            aria-label={liked ? t("post.unlike") : t("post.like")}
          >
            {likeBusy && !liked ? <Spinner size={13} /> : <Heart size={18} weight={liked ? "fill" : "regular"} />}
            {post.likeUserIds.length > 0 && <span>{compactCount(post.likeUserIds.length)}</span>}
          </button>
          <Link
            href={`/p/${post.id}`}
            className="s-action"
            aria-label={t("post.reply")}
            onClick={() => {
              if (!detail) void loadComments(post.id);
            }}
          >
            <ChatCircle size={18} />
            {post.commentIds.length > 0 && <span>{compactCount(post.commentIds.length)}</span>}
          </Link>
          <button
            type="button"
            className={`s-action${repostedByMe ? " is-reposted" : ""}`}
            onClick={() => void onRepost()}
            aria-pressed={!!repostedByMe}
            aria-label={repostedByMe ? t("post.undoRepost") : t("post.repost")}
            onContextMenu={(e) => {
              e.preventDefault();
              setQuoteBox(true);
            }}
          >
            <Repeat size={18} />
            {repostedByMe && <span>{t("post.undoRepost")}</span>}
          </button>
          {detail && (
            <button
              type="button"
              className={`s-action${bookmarked ? " is-saved" : ""}`}
              aria-pressed={bookmarked}
              aria-label={t("post.bookmark")}
              onClick={async () => {
                const on = await getDataSource().toggleBookmark(post.id);
                setBookmarked(on);
              }}
            >
              <BookmarkSimple size={17} weight={bookmarked ? "fill" : "regular"} />
              <span>{bookmarked ? t("post.saved") : t("post.bookmark")}</span>
            </button>
          )}
          <button
            type="button"
            className={`s-action${shareDone ? " is-saved" : ""}`}
            aria-label={t("post.share")}
            onClick={() => void sharePost()}
          >
            <PaperPlaneTilt size={17} />
            {shareDone && <span>{t("post.linkCopied")}</span>}
          </button>
        </div>

        {quoteBox && (
          <div className="mb-2 mt-2 rounded-xl border border-border p-3">
            <textarea
              className="s-textarea min-h-[52px] text-small"
              placeholder={t("quote.placeholder")}
              data-qa="quote-input"
              maxLength={500}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                className="s-btn is-secondary min-h-8 px-3 text-footnote"
                onClick={() => {
                  setQuoteBox(false);
                  setDraft(post.text);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                data-qa="quote-submit"
                className="s-btn min-h-8 px-3 text-footnote"
                onClick={async () => {
                  await repost(post.id, draft.trim() || undefined);
                  setQuoteBox(false);
                  setDraft("");
                }}
              >
                {t("post.quoteRepost")}
              </button>
            </div>
          </div>
        )}

        {reporting && <ReportSheet targetType="post" targetId={post.id} onClose={() => setReporting(false)} />}
      </div>
    </article>
  );
}
