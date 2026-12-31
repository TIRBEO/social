"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/spinner";
import { Avatar } from "@/components/avatar";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { getDataSource } from "@/lib/data";
import { processAndStore, releaseMediaUrl, MEDIA_ACCEPT } from "@/lib/data/local/media";
import { POST_MAX_CHARS, POST_MAX_IMAGES } from "@/lib/data/local/util";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import { Image as ImageIcon, Globe, Lock, X } from "@phosphor-icons/react";

const LIMIT = POST_MAX_CHARS;

type Pending = { id: string; url: string };

export function Composer({
  autoFocus,
  onPosted,
  placeholder,
  communityId,
}: {
  autoFocus?: boolean;
  onPosted?: () => void;
  placeholder?: string;
  communityId?: string;
}) {
  const { me, createPost } = useStore();
  const { t } = useT();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [followersOnly, setFollowersOnly] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const autosize = useCallback(() => {
    const el = inputRef.current;
    if (!el || CSS.supports("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);
  useEffect(autosize, [text, autosize]);

  const used = text.length;
  const over = used > LIMIT;
  const canPost = (text.trim().length > 0 || pending.length > 0) && !over && !busy;

  async function pickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!files.length) return;
    setMediaError(null);
    const room = POST_MAX_IMAGES - pending.length;
    for (const file of files.slice(0, Math.max(0, room))) {
      try {
        const id = await processAndStore(file);
        const url = await getDataSource().getMediaUrl(id);
        setPending((prev) => [...prev, { id, url }]);
      } catch (err) {
        setMediaError(err instanceof Error ? err.message : "That image could not be added.");
      }
    }
    if (files.length > room) setMediaError(`Up to ${POST_MAX_IMAGES} images per post.`);
  }

  function removeImage(index: number) {
    setPending((prev) => {
      const item = prev[index];
      if (item) releaseMediaUrl(item.id);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function submit() {
    if (!canPost) return;
    setBusy(true);
    setFail(null);
    try {
      await createPost(text.trim(), pending.map((p) => p.id), followersOnly ? "followers" : undefined, communityId);
      setText("");
      setPending([]);
      onPosted?.();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setFail(AUTH_MESSAGES[code] ?? "Could not post — please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!me) return null;

  return (
    <form
      className="s-composer"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Avatar src={me.avatarUrl} alt="" size={40} mediaId={me.avatarMediaId} />
      <div className="s-composer-box">
        <textarea
          ref={inputRef}
          value={text}
          autoFocus={autoFocus}
          rows={1}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          placeholder={placeholder ?? t("composer.placeholder")}
          maxLength={LIMIT + 100}
          className="s-composer-input"
          aria-label="New post"
        />

        {pending.length > 0 && (
          <div className="flex flex-wrap gap-2 py-2">
            {pending.map((p, i) => (
              <span key={p.id} className="relative inline-block">
                <img src={p.url} alt="" className="h-20 w-20 rounded-xl border border-border object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute -top-1.5 -right-1.5 grid size-[22px] place-items-center rounded-full bg-surface-3 text-fg"
                  aria-label={`Remove image ${i + 1}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
        {mediaError && <p className="text-footnote text-danger-text">{mediaError}</p>}
        {fail && (
          <p className="text-footnote text-danger-text" role="alert">
            {fail}
          </p>
        )}

        <div className="s-composer-foot">
          <button
            type="button"
            className={`s-chip${followersOnly ? " is-on" : ""}`}
            role="switch"
            aria-checked={followersOnly}
            aria-label={t("composer.audience")}
            title={t("composer.audienceHint")}
            onClick={() => setFollowersOnly((v) => !v)}
          >
            {followersOnly ? <Lock size={13} /> : <Globe size={13} />}
            {followersOnly ? t("composer.followersOnly") : t("composer.public")}
          </button>
          <div className="s-composer-tools">
            <button
              type="button"
              className="s-composer-tool"
              aria-label="Add media"
              disabled={pending.length >= POST_MAX_IMAGES}
              onClick={() => fileRef.current?.click()}
            >
              <ImageIcon size={18} />
            </button>
            <input ref={fileRef} type="file" accept={MEDIA_ACCEPT} multiple className="hidden" onChange={pickFiles} />
          </div>
          <div className="s-composer-spacer" />
          {used > 0 && (
            <span className={`text-caption1 tabular-nums ${over ? "text-danger-text" : "text-text-4"}`}>
              {used}/{LIMIT}
            </span>
          )}
          <button type="submit" className="s-post-btn-sm" disabled={!canPost} aria-busy={busy || undefined}>
            {busy ? <Spinner size={13} /> : t("composer.post")}
          </button>
        </div>
      </div>
    </form>
  );
}
