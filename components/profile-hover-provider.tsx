"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/data/data-provider";
import { ProfileHoverCard } from "@/components/profile-hover-card";
import { placeHoverPanel } from "@/lib/hover-placement";
import type { Profile } from "@/lib/data/types";

type CardState = {
  profile: Profile;
  anchor: HTMLElement;
};

/* Real on-screen size of the 368px card after the hover card's 1.25 zoom. */
const CARD_WIDTH = 460;
const CARD_HEIGHT = 420;
const OPEN_DELAY = 90;
const CLOSE_DELAY = 450;

export function ProfileHoverProvider({ children }: { children: React.ReactNode }) {
  const store = useStore();
  const router = useRouter();
  const [card, setCard] = useState<CardState | null>(null);
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<CSSProperties>();
  const showTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const pendingUsername = useRef<string | null>(null);

  const placed = useCallback(
    (rect: DOMRect): CSSProperties => {
      const spot = placeHoverPanel(rect, CARD_WIDTH, CARD_HEIGHT, 8, 12);
      return { position: "fixed", top: spot.top, left: spot.left, width: CARD_WIDTH, zIndex: 1000 };
    },
    [],
  );

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setVisible(false), CLOSE_DELAY);
  }, [cancelClose]);

  const scheduleShow = useCallback(
    (profile: Profile, anchor: HTMLElement) => {
      cancelClose();
      /* A card is already up: swap instantly instead of making the user hover again. */
      if (visible) {
        setPosition(placed(anchor.getBoundingClientRect()));
        setCard({ profile, anchor });
        return;
      }
      if (showTimer.current) window.clearTimeout(showTimer.current);
      showTimer.current = window.setTimeout(() => {
        setPosition(placed(anchor.getBoundingClientRect()));
        setCard({ profile, anchor });
        setVisible(true);
      }, OPEN_DELAY);
    },
    [cancelClose, placed, visible],
  );

  useEffect(() => {
    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const link = target.closest('a[href^="/u/"]') as HTMLAnchorElement | null;
      if (!link) return;
      /* Names wrapped by ProfileHoverName run their own card + hand-off bus. */
      if (link.closest(".phn")) return;
      const href = link.getAttribute("href") || "";
      const username = decodeURIComponent(href.replace(/^\/u\//, "").split("/")[0] || "");
      if (!username) return;
      /* Never preview the signed-in user's own account. */
      if (store.me && store.me.username.toLowerCase() === username.toLowerCase()) return;
      if (pendingUsername.current === username) return;
      pendingUsername.current = username;
      void store.loadProfileByUsername(username).then((p) => {
        if (!p) return;
        if (pendingUsername.current !== username) return;
        if (store.me && p.id === store.me.id) return;
        scheduleShow(p, link);
      });
    };
    const onOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const link = target.closest('a[href^="/u/"]');
      if (!link) return;
      pendingUsername.current = null;
      scheduleClose();
    };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mouseout", onOut);
    return () => {
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mouseout", onOut);
      if (showTimer.current) window.clearTimeout(showTimer.current);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, [store, scheduleShow, scheduleClose]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  /* Follow the anchor while scrolling so the panel never drifts or needs a re-hover. */
  useEffect(() => {
    if (!visible || !card) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = card.anchor.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setVisible(false);
        return;
      }
      setPosition(placed(rect));
    };
    update();
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [visible, card, placed]);

  return (
    <>
      {children}
      {card && visible && typeof document !== "undefined"
        ? createPortal(
            <div onMouseEnter={cancelClose} onMouseLeave={scheduleClose}>
              <ProfileHoverCard
                key={card.profile.id}
                profile={card.profile}
                verified={(card.profile as any).verified}
                onClose={() => setVisible(false)}
                onOpenProfile={(username) => {
                  setVisible(false);
                  router.push(`/u/${username.replace(/^@/, "")}`);
                }}
                onMessage={(username) => {
                  setVisible(false);
                  router.push(`/chats/${username.replace(/^@/, "")}`);
                }}
                style={position}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
