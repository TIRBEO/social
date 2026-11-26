"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/spinner";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { getDataSource } from "@/lib/data";
import { compactCount } from "@/lib/format";
import { processAndStore, releaseMediaUrl, MEDIA_ACCEPT } from "@/lib/data/local/media";
import { POST_MAX_CHARS, POST_MAX_IMAGES } from "@/lib/data/local/util";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";
import {
  BarChart3,
  Camera,
  Check,
  Globe,
  Image as ImageIcon,
  Lock,
  MapPin,
  X,
  UserRound,
  defineSymbol,
} from "@tirbeo/design-tokens";

const ImageGifsSymbol = defineSymbol('SFPhotoBadgePlus');
const PollSymbol = defineSymbol('SFChartBar');
const EmojiSymbol = defineSymbol('SFCharacter');
const CalendarSymbol = defineSymbol('SFCalendar');
const FlagSymbol = defineSymbol('SFFlag');

/* Threads' composer: avatar on the left, borderless text that grows with the
   post, and a footer row — globe audience, camera, the 500-char ring. The
   primary button lives in the footer, dimmed until there is something to post. */

const LIMIT = POST_MAX_CHARS;
const RING = 2 * Math.PI * 9; // r=9 → circumference ≈ 56.5

type Pending = { id: string; url: string };

export function Composer({ autoFocus, onPosted, placeholder }: { autoFocus?: boolean; onPosted?: () => void; placeholder?: string }) {
  const { me, createPost } = useStore();
  const { t } = useT();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [followersOnly, setFollowersOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  /* One line until the text says otherwise: height follows content (Threads'
     composer never shows an empty well). field-sizing handles it natively in
     new engines; this covers the rest. */
  const autosize = useCallback(() => {
    const el = inputRef.current;
    if (!el || CSS.supports('field-sizing', 'content')) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);
  useEffect(autosize, [text, autosize]);

  const used = text.length;
  const over = used > LIMIT;
  const canPost = (text.trim().length > 0 || pending.length > 0) && !over && !busy;
  const progress = Math.min(used / LIMIT, 1);
  /* Green → amber → red, the same ramp Threads walks as you fill up. */
  const ringColor = over ? "var(--danger)" : progress > 0.9 ? "var(--warn)" : "var(--success)";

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
      await createPost(text.trim(), pending.map((p) => p.id), followersOnly ? "followers" : undefined);
      setText("");
      setPending([]);
      setOpen(false);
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
      className="th-composer"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <span className="th-thread-avatar">
        <UserRound className="size-[38px]" />
      </span>
      <div className="th-composer-body">
        <textarea
          ref={inputRef}
          value={text}
          autoFocus={autoFocus}
          rows={1}
          onFocus={() => setOpen(true)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          placeholder={placeholder ?? t("composer.placeholder")}
          maxLength={LIMIT + 100}
          className="th-composer-input"
          aria-label="New post"
        />

        {(pending.length > 0 || mediaError) && (
          <div className="flex flex-wrap gap-2 py-2">
            {pending.map((p, i) => (
              <span key={p.id} className="relative inline-block">
                <img src={p.url} alt="" className="h-20 w-20 rounded-xl border border-hairline object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute -right-1.5 -top-1.5 grid size-[22px] place-items-center rounded-full bg-surface-3 text-fg"
                  aria-label={`Remove image ${i + 1}`}
                >
                  <X className="size-[12px]" />
                </button>
              </span>
            ))}
            {mediaError && <p className="self-center text-footnote text-danger-text">{mediaError}</p>}
          </div>
        )}
        {fail && (
          <p className="th-composer-fail text-subhead text-danger-text" role="alert">{fail}</p>
        )}
        <div className={`th-composer-foot is-open`}>
          <button
            type="button"
            className="th-audience"
            role="switch"
            aria-checked={followersOnly}
            aria-label={t("composer.audience")}
            title={t("composer.audienceHint")}
            onClick={() => setFollowersOnly((v) => !v)}
          >
            {followersOnly ? <Lock className="size-[15px]" /> : <Globe className="size-[15px]" />} {followersOnly ? t("composer.followersOnly") : t("composer.public")}
          </button>
          <div className="th-composer-actions">
            <button type="button" className="icon-btn th-tool" aria-label="Add media" disabled={pending.length >= POST_MAX_IMAGES} onClick={() => fileRef.current?.click()}>
              <ImageIcon className="size-[18px]" />
            </button>
            <button type="button" className="icon-btn th-tool" aria-label="GIF" disabled>
              <ImageGifsSymbol className="size-[14px]" />
            </button>
            <button type="button" className="icon-btn th-tool" aria-label="Poll" disabled>
              <PollSymbol className="size-[14px]" />
            </button>
            <button type="button" className="icon-btn th-tool" aria-label="Emoji" disabled>
              <EmojiSymbol className="size-[14px]" />
            </button>              <button type="button" className="icon-btn th-tool x-schedule" aria-label="Schedule" disabled>

              <CalendarSymbol className="size-[14px]" />
            </button>
            <button type="button" className="icon-btn th-tool x-location" aria-label="Location" disabled>
              <MapPin className="size-[14px]" />
            </button>
            <button type="button" className="icon-btn th-tool x-flag" aria-label="Flag" disabled>
              <FlagSymbol className="size-[14px]" />
            </button>              <input ref={fileRef} type="file" accept={MEDIA_ACCEPT} multiple className="hidden" onChange={pickFiles} />
            {used > 0 && (
              <span className="th-ring" aria-hidden="true" style={{ ["--ring-color" as string]: ringColor }}>
                <svg viewBox="0 0 22 22" width="22" height="22">
                  <circle cx="11" cy="11" r="9" className="th-ring-bg" />
                  <circle
                    cx="11"
                    cy="11"
                    r="9"
                    className="th-ring-fg"
                    strokeDasharray={`${RING}`}
                    strokeDashoffset={`${RING * (1 - progress)}`}
                  />
                </svg>
                {over && <b className="th-ring-over">{compactCount(used - LIMIT)}</b>}
              </span>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
