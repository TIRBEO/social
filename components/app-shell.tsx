"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Spinner } from "@/components/spinner";
import { resolveAvatar } from "@/components/avatar";
import { RightSidebar } from "@/components/right-sidebar";
import { Composer } from "@/components/composer";
import { useSession } from "@/components/session-provider";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { applyTheme, readTheme, type ThemeId } from "@/lib/theme";
import {
  Bell,
  ChatCircle,
  CirclesThreePlus,
  Compass,
  GearSix,
  House,
  MagnifyingGlass,
  Moon,
  Plus,
  Question,
  Sun,
  TrendUp,
  User,
  UsersThree,
  X,
} from "@phosphor-icons/react";

const NAV = [
  { href: "/feed", label: "Home", icon: House },
  { href: "/explore", label: "Explore", icon: MagnifyingGlass },
  { href: "/reels", label: "Reels", icon: Compass },
  { href: "/follows", label: "Following", icon: UsersThree },
  { href: "/communities", label: "Communities", icon: CirclesThreePlus },
  { href: "/trending", label: "Trending", icon: TrendUp },
  { href: "/chats", label: "Chats", icon: ChatCircle },
  { href: "/ask", label: "Ask", icon: Question },
  { href: "/notifications", label: "Notifications", icon: Bell },
] as const;

const MOBILE_NAV = [
  { href: "/feed", label: "Home", icon: House },
  { href: "/explore", label: "Search", icon: MagnifyingGlass },
  { href: "/reels", label: "Reels", icon: Compass },
  { href: "/chats", label: "Chats", icon: ChatCircle },
  { href: "/notifications", label: "Alerts", icon: Bell },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, signIn } = useSession();
  const { lang, setLang } = useT();
  const { profilesById } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [composeOpen, setComposeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>("system");
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTheme(readTheme());
  }, []);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    let alive = true;
    const src = getDataSource();
    const poll = () => void src.unreadCount().then((n) => (alive ? setUnread(n) : undefined)).catch(() => undefined);
    poll();
    const off = src.onChange(poll);
    return () => {
      alive = false;
      off();
    };
  }, [user]);

  useEffect(() => {
    if (user && pathname === "/") window.history.replaceState(null, "", "/feed");
  }, [user, pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!loading && !user) signIn("local");
  }, [loading, user, signIn]);

  function chooseTheme(next: ThemeId) {
    applyTheme(next);
    setTheme(next);
  }

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg text-fg">
        <Spinner size={22} />
      </div>
    );
  }

  const profileHref = `/u/${user.username}`;
  const me = profilesById[user.id];
  const displayName = me?.displayName || user.displayName || user.username;
  const avatar = resolveAvatar(me?.avatarUrl || user.avatarUrl);

  return (
    <div className="s-app">
      <div className="s-grid">
        <aside className="s-left" aria-label="Primary">
          <Link href="/feed" className="s-brand">
            <img src="/logo-mark.png" alt="" />
            <span>Tirbeo</span>
          </Link>
          <nav className="s-nav">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link key={item.href} href={item.href} className={`s-nav-item${active ? " is-active" : ""}`}>
                  <Icon weight={active ? "fill" : "regular"} />
                  <span>{item.label}</span>
                  {item.href === "/notifications" && unread > 0 && <span className="s-nav-badge">{unread > 99 ? "99+" : unread}</span>}
                </Link>
              );
            })}
          </nav>
          <button type="button" className="s-post-btn" onClick={() => setComposeOpen(true)}>
            <Plus size={18} weight="bold" /> Post
          </button>
          <div className="s-left-foot">
            <button
              ref={triggerRef}
              type="button"
              className="s-account-btn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <img src={avatar} alt="" className="s-account-avatar" />
              <span className="s-account-meta">
                <span className="s-account-name">{displayName}</span>
                <span className="s-account-handle">@{user.username}</span>
              </span>
            </button>
          </div>
        </aside>

        <main className="s-center">{children}</main>

        <div className="s-right">
          <RightSidebar />
        </div>
      </div>

      <nav className="s-mobile-nav" aria-label="Primary">
        {MOBILE_NAV.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} className={active ? "is-active" : ""}>
              <Icon weight={active ? "fill" : "regular"} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-label="New post"
          onClick={() => setComposeOpen(true)}
          className="grid size-11 place-items-center rounded-full bg-accent-solid text-white"
        >
          <Plus size={22} weight="bold" />
        </button>
        {MOBILE_NAV.slice(2, 4).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} className={active ? "is-active" : ""}>
              <Icon weight={active ? "fill" : "regular"} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link href={profileHref} className={pathname.startsWith(`/u/${user.username}`) ? "is-active" : ""}>
          <User weight={pathname.startsWith(`/u/${user.username}`) ? "fill" : "regular"} />
          <span>Profile</span>
        </Link>
      </nav>

      {menuOpen && (
        <div ref={menuRef} className="s-account-menu" role="menu" aria-label="Account menu" style={{ left: 12, bottom: 76 }}>
          <Link href={profileHref} role="menuitem" className="s-menu-row" onClick={() => setMenuOpen(false)}>
            <img src={avatar} alt="" className="size-9 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block truncate text-small font-semibold">{displayName}</span>
              <span className="block truncate text-caption1 text-text-4">@{user.username}</span>
            </span>
          </Link>
          <div className="s-menu-sep" />
          <Link href={profileHref} role="menuitem" className="s-menu-row" onClick={() => setMenuOpen(false)}>
            <User /> My profile
          </Link>
          <Link href="/settings" role="menuitem" className="s-menu-row" onClick={() => setMenuOpen(false)}>
            <GearSix /> Settings
          </Link>
          <div className="s-menu-sep" />
          <div className="px-2.5 py-1.5">
            <p className="mb-1 text-caption1 font-semibold uppercase tracking-wide text-text-4">Theme</p>
            <div className="flex gap-1">
              {(
                [
                  ["light", "Light", Sun],
                  ["dark", "Dark", Moon],
                  ["system", "Auto", GearSix],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  className={`s-menu-opt justify-center border ${theme === id ? "border-accent bg-accent-soft text-accent-text" : "border-border"}`}
                  onClick={() => chooseTheme(id)}
                >
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="px-2.5 py-1.5">
            <p className="mb-1 text-caption1 font-semibold uppercase tracking-wide text-text-4">Language</p>
            <div className="flex gap-1">
              <button
                type="button"
                className={`s-menu-opt justify-center border ${lang === "en" ? "border-accent bg-accent-soft text-accent-text" : "border-border"}`}
                onClick={() => setLang("en")}
              >
                English
              </button>
              <button
                type="button"
                className={`s-menu-opt justify-center border ${lang === "ne" ? "border-accent bg-accent-soft text-accent-text" : "border-border"}`}
                onClick={() => setLang("ne")}
              >
                नेपाली
              </button>
            </div>
          </div>
        </div>
      )}

      {composeOpen && (
        <div
          className="sheet-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="New post"
          onClick={() => setComposeOpen(false)}
        >
          <div className="s-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="s-sheet-head">
              <span>New post</span>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setComposeOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <Composer
              autoFocus
              onPosted={() => {
                setComposeOpen(false);
                router.push("/feed");
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
