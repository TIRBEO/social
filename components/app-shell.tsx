"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Spinner } from "@/components/spinner";
import { resolveAvatar } from "@/components/avatar";
import { RightSidebar } from "@/components/right-sidebar";
import { Composer } from "@/components/composer";
import { useSession } from "@/components/session-provider";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { applyTheme, onSystemThemeChange, readTheme, type ThemeId } from "@/lib/theme";
import { useRouter } from "next/navigation";
import {
  Bell,
  CaretRight,
  CaretUp,
  ChatCircle,
  Check,
  CirclesThreePlus,
  Desktop,
  DotsThreeVertical,
  GearSix,
  House,
  MagnifyingGlass,
  MoonStars,
  PlayCircle,
  Question,
  Sun,
  Translate,
  TrendUp,
  UserCircle,
  UsersThree,
  X as CloseIcon,
} from "@phosphor-icons/react";

const NAV = [
  { href: "/feed", label: "Home", icon: House },
  { href: "/explore", label: "Explore", icon: MagnifyingGlass },
  { href: "/reels", label: "Reels", icon: PlayCircle },
  { href: "/follows", label: "Following", icon: UsersThree },
  { href: "/communities", label: "Communities", icon: CirclesThreePlus },
  { href: "/trending", label: "Trending", icon: TrendUp },
  { href: "/chats", label: "Chats", icon: ChatCircle },
  { href: "/ask", label: "Anonymous Ask", icon: Question },
  { href: "/notifications", label: "Notifications", icon: Bell },
] as const;

const PUBLIC_PREFIXES = ["/forgot-password", "/reset-password"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, verified, verifiedTick, signIn } = useSession();
  const { t, lang, setLang } = useT();
  const { profilesById } = useStore();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [composeOpen, setComposeOpen] = useState(false);
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isMap = pathname.startsWith("/map");
  const isFeed = pathname.startsWith("/feed");
  const [submenu, setSubmenu] = useState<"language" | "theme" | "accounts" | null>(null);
  const [menuBox, setMenuBox] = useState({ left: 16, bottom: 96 });
  const [theme, setTheme] = useState<ThemeId>("system");
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const submenuTimer = useRef<number | null>(null);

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
    const sync = () => setTheme(readTheme());
    sync();
    return onSystemThemeChange(sync);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setSubmenu(null);
  }, [pathname]);

  function openAccountMenu() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setMenuBox({ left: rect.left, bottom: window.innerHeight - rect.top + 8 });
    setMenuOpen(true);
  }
  function scheduleClose() {
    closeTimer.current = window.setTimeout(() => { setMenuOpen(false); setSubmenu(null); }, 140);
  }
  function keepOpen() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }
  function openSubmenu(name: "language" | "theme" | "accounts") {
    if (submenuTimer.current) { window.clearTimeout(submenuTimer.current); submenuTimer.current = null; }
    setSubmenu(name);
  }
  function scheduleSubmenuClose() {
    if (submenuTimer.current) window.clearTimeout(submenuTimer.current);
    submenuTimer.current = window.setTimeout(() => { submenuTimer.current = null; setSubmenu(null); }, 220);
  }
  function chooseTheme(next: ThemeId) {
    applyTheme(next);
    setTheme(next);
  }
  function openMyProfile(event?: React.MouseEvent) {
    if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return;
    event?.preventDefault();
    setMenuOpen(false);
    setSubmenu(null);
    router.push(`/u/${user?.username || "you"}`);
  }

  /* No login screen: a signed-out browser continues as the seeded demo account. */
  useEffect(() => {
    if (!loading && !user) signIn("local");
  }, [loading, user, signIn]);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-black text-white">
        <Spinner size={22} />
      </div>
    );
  }

  if (!user) {
    if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return <>{children}</>;
    return (
      <div className="grid min-h-dvh place-items-center bg-black text-white">
        <Spinner size={22} />
      </div>
    );
  }

  const profileHref = `/u/${user.username}`;
  const me = profilesById[user.id];

  return (
    <div className={`x-app${isMap ? " x-app--map" : ""}${isFeed ? " x-app--feed" : ""}`}>
      <aside className="x-left" aria-label="Primary">
        <div className="x-left-inner">
          <Link href="/feed" className="x-logo" aria-label="Home">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </Link>
          <nav className="x-nav">
            {NAV.map((item) => {
              const href = item.href;
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link key={item.label} href={href} className={`x-nav-item${active ? " is-active" : ""}`}>
                  <Icon className="x-nav-icon" weight={active ? "fill" : "regular"} />
                  <span className="x-nav-label">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <button type="button" className="x-post-cta" onClick={() => setComposeOpen(true)}>Post</button>
          <div ref={accountRef} className="x-account" onMouseEnter={openAccountMenu} onMouseLeave={scheduleClose}>
            <button
              ref={triggerRef}
              type="button"
              className="x-account-trigger"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
              title="Account menu"
              onClick={() => { if (menuOpen) { setMenuOpen(false); setSubmenu(null); } else openAccountMenu(); }}
            >
              <img src={resolveAvatar(me?.avatarUrl || user.avatarUrl)} alt="" className="x-account-avatar" />
              <span className="x-account-text">
                <span className="x-account-name">{me?.displayName || user.username}</span>
                <span className="x-account-handle">@{user.username}</span>
              </span>
              <DotsThreeVertical className="x-account-chevron" size={22} weight="bold" aria-hidden="true" />
            </button>

            {menuOpen ? (
              <div className="xam" role="menu" aria-label="Account menu" style={{ left: menuBox.left, bottom: menuBox.bottom }} onMouseEnter={keepOpen}>
                <Link href={profileHref} className="xam-account" onClick={openMyProfile}>
                  <img src={resolveAvatar(me?.avatarUrl || user.avatarUrl)} alt="" className="xam-account-avatar" />
                  <span className="xam-account-text">
                    <span className="xam-account-name">{me?.displayName || user.username}</span>
                    <span className="xam-account-handle">@{user.username}</span>
                  </span>
                  <CaretRight className="xam-caret" size={16} weight="bold" />
                </Link>
                <Link href={profileHref} role="menuitem" className="xam-row" onClick={openMyProfile}>
                  <span className="xam-ic"><UserCircle size={26} weight="bold" /></span>
                  <span className="xam-txt">My Profile</span>
                </Link>
                <Link href="/settings" role="menuitem" className="xam-row" onClick={() => { setMenuOpen(false); setSubmenu(null); }}>
                  <span className="xam-ic"><GearSix size={26} weight="bold" /></span>
                  <span className="xam-txt">Settings</span>
                </Link>

                <div className="xam-block">
                  <div className="xam-sub" onMouseEnter={() => openSubmenu("language")} onMouseLeave={scheduleSubmenuClose}>
                    <button type="button" className={`xam-row${submenu === "language" ? " is-open" : ""}`} aria-haspopup="menu" aria-expanded={submenu === "language"} onClick={() => setSubmenu(submenu === "language" ? null : "language")}>
                      <span className="xam-ic"><Translate size={26} weight="bold" /></span>
                      <span className="xam-txt">Language</span>
                      <span className="xam-value">{lang === "en" ? "English" : "नेपाली"}</span>
                      <CaretRight className="xam-caret" size={18} weight="bold" />
                    </button>
                    {submenu === "language" ? (
                      <div className="xam-flyout xam-flyout--up" role="menu" aria-label="Language" onMouseEnter={() => openSubmenu("language")} onMouseLeave={scheduleSubmenuClose}>
                        <p className="xam-flyout-title">Language</p>
                        <button type="button" role="menuitemradio" aria-checked={lang === "en"} className={`xam-opt${lang === "en" ? " is-active" : ""}`} onClick={() => { setLang("en"); setSubmenu(null); }}>
                          <span>English</span>
                          {lang === "en" ? <Check size={16} weight="bold" /> : null}
                        </button>
                        <button type="button" role="menuitemradio" aria-checked={lang === "ne"} className={`xam-opt${lang === "ne" ? " is-active" : ""}`} onClick={() => { setLang("ne"); setSubmenu(null); }}>
                          <span>नेपाली</span>
                          {lang === "ne" ? <Check size={16} weight="bold" /> : null}
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div className="xam-sub" onMouseEnter={() => openSubmenu("theme")} onMouseLeave={scheduleSubmenuClose}>
                    <button type="button" className={`xam-row${submenu === "theme" ? " is-open" : ""}`} aria-haspopup="menu" aria-expanded={submenu === "theme"} onClick={() => setSubmenu(submenu === "theme" ? null : "theme")}>
                      <span className="xam-ic"><MoonStars size={26} weight="bold" /></span>
                      <span className="xam-txt">Theme</span>
                      <span className="xam-value">{theme === "system" ? "System" : theme === "light" ? "Light" : "Dark"}</span>
                      <CaretRight className="xam-caret" size={18} weight="bold" />
                    </button>
                    {submenu === "theme" ? (
                      <div className="xam-flyout xam-flyout--up" role="menu" aria-label="Theme" onMouseEnter={() => openSubmenu("theme")} onMouseLeave={scheduleSubmenuClose}>
                        <p className="xam-flyout-title">Theme</p>
                        <button type="button" role="menuitemradio" aria-checked={theme === "system"} className={`xam-opt${theme === "system" ? " is-active" : ""}`} onClick={() => { chooseTheme("system"); setSubmenu(null); }}>
                          <Desktop size={16} weight="bold" className="xam-opt-icon" />
                          <span>System</span>
                          {theme === "system" ? <Check size={16} weight="bold" /> : null}
                        </button>
                        <button type="button" role="menuitemradio" aria-checked={theme === "light"} className={`xam-opt${theme === "light" ? " is-active" : ""}`} onClick={() => { chooseTheme("light"); setSubmenu(null); }}>
                          <Sun size={16} weight="bold" className="xam-opt-icon" />
                          <span>Light</span>
                          {theme === "light" ? <Check size={16} weight="bold" /> : null}
                        </button>
                        <button type="button" role="menuitemradio" aria-checked={theme === "dark"} className={`xam-opt${theme === "dark" ? " is-active" : ""}`} onClick={() => { chooseTheme("dark"); setSubmenu(null); }}>
                          <MoonStars size={16} weight="bold" className="xam-opt-icon" />
                          <span>Dark</span>
                          {theme === "dark" ? <Check size={16} weight="bold" /> : null}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <main className="x-main">
        <div className="x-center">{children}</div>
      </main>

      {isFeed && <RightSidebar />}

      {composeOpen && (
        <div className="x-modal-scrim" role="dialog" aria-modal="true" aria-label="Post" onClick={() => setComposeOpen(false)}>
          <div className="x-modal" onClick={(e) => e.stopPropagation()}>
            <div className="x-modal-head">
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setComposeOpen(false)}><CloseIcon /></button>
            </div>
            <Composer autoFocus onPosted={() => setComposeOpen(false)} placeholder="What's happening?" />
          </div>
        </div>
      )}
    </div>
  );
}
