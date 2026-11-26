"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ProfileHoverCard } from "@/components/profile-hover-card";
import { useStore } from "@/lib/data/data-provider";
import { placeHoverPanel, pointerOverHoverPanel } from "@/lib/hover-placement";
import {
  CLOSE_EVENT,
  HANDOFF_DELAY,
  closeOtherCard,
  markCardClosed,
  markCardOpen,
} from "@/lib/hover-card-bus";
import type { Profile } from "@/lib/data/types";

/* Same cadence as the rail: a slow open so a passing cursor never flashes a
   card, a generous close so the cursor can travel into the card, and one short
   exit animation. */
const OPEN_DELAY = 300;
const CLOSE_DELAY = 450;
const CLOSE_ANIM = 0;
/* The panel is a 368px card scaled by the hover card's 1.425 zoom, so its real
   on-screen width is ~525px. Start from that estimate, then measure. */
const CARD_WIDTH = 525;
/* Typical rendered height (~250–360px); over-estimating shoves the card far
   from the name when it has to flip above it. */
const CARD_EST_HEIGHT = 260;

export function ProfileHoverName({
  profile,
  className,
  children,
  verified,
  followerCount,
  followingCount,
  postsCount,
  onMessage,
}: {
  profile: Profile;
  className?: string;
  children?: ReactNode;
  verified?: boolean;
  followerCount?: number;
  followingCount?: number;
  postsCount?: number;
  onMessage?: (username: string) => void;
}) {
  const router = useRouter();
  const { me } = useStore();
  const [open, setOpen] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);
  const cardKey = `profile:${profile.id}`;

  /* Never preview your own account: compare by id and by handle. */
  const isSelf =
    !!me && (me.id === profile.id || me.username.toLowerCase() === profile.username.toLowerCase());

  const clearTimers = useCallback(() => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
    exitTimer.current = null;
  }, []);

  const finishClose = useCallback(() => {
    const land = () => {
      setOpen(false);
      setExiting(false);
      setStyle(null);
      markCardClosed(cardKey);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      land();
      return;
    }
    setExiting(true);
    exitTimer.current = window.setTimeout(land, CLOSE_ANIM);
  }, [cardKey]);

  const scheduleCloseRef = useRef<() => void>(() => {});
  const scheduleClose = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      if (exitTimer.current) window.clearTimeout(exitTimer.current);
      /* The pointer is on its way into the panel, not away from it. */
      if (pointerOverHoverPanel()) {
        scheduleCloseRef.current();
        return;
      }
      finishClose();
    }, CLOSE_DELAY);
  }, [finishClose]);
  scheduleCloseRef.current = scheduleClose;

  const cancelClose = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    closeTimer.current = null;
    exitTimer.current = null;
    setExiting(false);
  }, []);

  const place = useCallback((): CSSProperties => {
    const rect = triggerRef.current?.getBoundingClientRect();
    const gap = 8;
    const pad = 12;
    if (!rect) {
      return {
        position: "fixed",
        top: Math.max(pad, window.innerHeight / 2 - CARD_EST_HEIGHT / 2),
        left: Math.max(pad, window.innerWidth / 2 - CARD_WIDTH / 2),
        width: CARD_WIDTH,
        zIndex: 1000,
      };
    }
    const spot = placeHoverPanel(rect, CARD_WIDTH, CARD_EST_HEIGHT, gap, pad);
    return { position: "fixed", top: spot.top, left: spot.left, width: CARD_WIDTH, zIndex: 1000 };
  }, []);

  /* One card at a time: when another trigger takes over, this card plays its
     exit animation and only then frees the slot. */
  useEffect(() => {
    if (!open) return;
    const onOtherClose = (event: Event) => {
      if ((event as CustomEvent<string>).detail === cardKey) return;
      if (openTimer.current) {
        window.clearTimeout(openTimer.current);
        openTimer.current = null;
      }
      finishClose();
    };
    window.addEventListener(CLOSE_EVENT, onOtherClose);
    return () => window.removeEventListener(CLOSE_EVENT, onOtherClose);
  }, [cardKey, finishClose, open]);

  /* A pinned card stays put, so scrolling closes it rather than leaving it
     detached from the name it belongs to. */
  useEffect(() => {
    if (!open) return;
    const onScroll = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(".phc-layer")) return;
      finishClose();
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [finishClose, open]);

  /* Leaving the page with a card up should not strand the slot. */
  useEffect(() => () => markCardClosed(cardKey), [cardKey]);

  const onTriggerEnter = useCallback(() => {
    /* Your own account never gets a preview — not here, not anywhere. */
    if (isSelf) return;
    if (openTimer.current) window.clearTimeout(openTimer.current);
    cancelClose();
    /* Another name's card is up right now: close it first, then wait for it to
       go before showing this one. */
    const handoff = closeOtherCard(cardKey);
    openTimer.current = window.setTimeout(() => {
      openTimer.current = null;
      markCardOpen(cardKey);
      setStyle(place());
      setOpen(true);
    }, handoff ? HANDOFF_DELAY : OPEN_DELAY);
  }, [cancelClose, cardKey, isSelf, place]);

  const onTriggerLeave = useCallback(() => {
    if (isSelf) return;
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = null;
    if (open) scheduleClose();
  }, [isSelf, open, scheduleClose]);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finishClose();
    };
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && triggerRef.current?.contains(target)) return;
      /* Clicks inside the card (Follow, Message, avatar, name) must reach the
         card's own handlers instead of tearing it down on mousedown. */
      if (target instanceof Element && target.closest(".phc-layer")) return;
      finishClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [finishClose, open]);

  return (
    <>
      <span
        ref={triggerRef}
        className="phn"
        onMouseEnter={onTriggerEnter}
        onMouseLeave={onTriggerLeave}
      >
        <Link href={`/u/${profile.username}`} className={className}>
          {children ?? profile.displayName}
        </Link>
      </span>
      {open && style && (
        <ProfileHoverCard
          profile={profile}
          verified={verified}
          followerCount={followerCount}
          followingCount={followingCount}
          postsCount={postsCount}
          onMessage={
            onMessage ??
            ((username: string) => {
              setOpen(false);
              router.push(`/chats/${username.replace("@", "")}`);
            })
          }
          style={style}
          onClose={() => finishClose()}
          onOpenProfile={(username) => {
            setOpen(false);
            router.push(`/u/${username.replace("@", "")}`);
          }}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        />
      )}
    </>
  );
}
