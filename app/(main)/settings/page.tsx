"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowSquareOut,
  Bell,
  CaretRight,
  ChartLineUp,
  Clock,
  Devices,
  DownloadSimple,
  EnvelopeSimple,
  Ghost,
  Heart,
  Lifebuoy,
  LockKey,
  Moon,
  Prohibit,
  GearSix,
  SignOut,
  SlidersHorizontal,
  Sun,
  User,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";
import { getDataSource, isCurrentUserAdmin } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import { useSession } from "@/components/session-provider";
import { useT, type Lang } from "@/lib/i18n";
import { applyTheme, readTheme, type ThemeId } from "@/lib/theme";
import { downloadText } from "@/lib/download";
import { PageHeader } from "@/components/page-header";
import { SettingsRow, SettingsTabs } from "@/components/settings-tabs";
import { Avatar } from "@/components/avatar";
import { useLoad } from "@/components/use-load";
import type { Profile } from "@/lib/data/types";

const THEMES: { id: ThemeId; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Auto" },
];

const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ne", label: "नेपाली" },
];

export default function SettingsPage() {
  const { me } = useStore();
  const { signOut } = useSession();
  const { lang, setLang } = useT();
  const [theme, setTheme] = useState<ThemeId>("system");
  const [isAdmin, setIsAdmin] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const blocked = useLoad(() => getDataSource().listBlocked(), []);
  const muted = useLoad(() => getDataSource().listMuted(), []);

  useEffect(() => {
    setTheme(readTheme());
    let alive = true;
    void (async () => {
      try {
        await getDataSource().init();
        if (alive) setIsAdmin(isCurrentUserAdmin());
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  function chooseTheme(next: ThemeId) {
    applyTheme(next);
    setTheme(next);
  }

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      const json = await getDataSource().exportData();
      downloadText("tirbeo-social-export.json", json, "application/json");
      setNotice("Your data export was downloaded.");
    } catch {
      setError("Could not export your data. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  async function unblock(profile: Profile) {
    if (busyId) return;
    setBusyId(profile.id);
    setError(null);
    try {
      await getDataSource().unblock(profile.id);
      await blocked.reload();
    } catch {
      setError(`Could not unblock @${profile.username}.`);
    } finally {
      setBusyId(null);
    }
  }

  async function unmuteProfile(profile: Profile) {
    if (busyId) return;
    setBusyId(profile.id);
    setError(null);
    try {
      await getDataSource().unmute(profile.id);
      await muted.reload();
    } catch {
      setError(`Could not unmute @${profile.username}.`);
    } finally {
      setBusyId(null);
    }
  }

  const blockedList = blocked.data ?? [];
  const mutedList = muted.data ?? [];

  return (
    <>
      <PageHeader title="Settings" subtitle="Account, appearance, privacy and data" />
      <SettingsTabs />

      <div className="s-settings-page">
        {notice ? (
          <div className="s-notice is-success mb-4" role="status">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="s-notice is-error mb-4" role="alert">
            {error}
          </div>
        ) : null}

        <section className="s-card mb-5 flex items-center gap-4 p-4">
          <Avatar src={me?.avatarUrl ?? ""} alt="" size={64} mediaId={me?.avatarMediaId} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-title3 font-bold tracking-tight text-fg">
              {me?.displayName ?? "You"}
            </p>
            <p className="truncate text-small text-text-4">@{me?.username ?? "you"}</p>
            <p className="mt-1 line-clamp-2 text-footnote text-text-3">
              {me?.bio || "Add a short bio so people know what you post about."}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <Link href="/settings/profile" className="s-btn min-h-9 px-3.5 no-underline">
              Edit
            </Link>
            <Link
              href={`/u/${me?.username ?? ""}`}
              className="s-btn is-secondary min-h-9 px-3.5 no-underline"
            >
              Profile
            </Link>
          </div>
        </section>

        <h2 className="s-settings-heading">Account</h2>
        <div className="s-card mb-5">
          <SettingsRow
            href="/settings/account"
            icon={<LockKey size={18} />}
            title="Email & password"
            sub="Sign-in details, verification and account status"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/settings/notifications"
            icon={<Bell size={18} />}
            title="Notifications"
            sub="Choose which activity sends you a notification"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/settings/sessions"
            icon={<Devices size={18} />}
            title="Sessions & devices"
            sub="Browsers where this account is signed in"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/mail"
            icon={<EnvelopeSimple size={18} />}
            title="Mail simulator"
            sub="Verification and password reset messages"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/requests"
            icon={<UserPlus size={18} />}
            title="Follow requests"
            sub="Incoming and sent requests for private accounts"
            right={<CaretRight size={16} />}
          />
        </div>

        <h2 className="s-settings-heading">Appearance</h2>
        <div className="s-card mb-5 p-4">
          <div className="s-field">
            <span className="s-field-label">Theme</span>
            <div className="s-chip-row">
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={theme === item.id}
                  className={`th-tag inline-flex items-center gap-1.5${theme === item.id ? " is-on" : ""}`}
                  onClick={() => chooseTheme(item.id)}
                >
                  {item.id === "light" ? <Sun size={14} /> : item.id === "dark" ? <Moon size={14} /> : <GearSix size={14} />}
                  {item.label}
                </button>
              ))}
            </div>
            <p className="text-footnote text-text-4">Auto follows the appearance setting on this device.</p>
          </div>
          <div className="s-field mt-4">
            <span className="s-field-label">Language</span>
            <div className="s-chip-row">
              {LANGS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={lang === item.id}
                  className={`th-tag${lang === item.id ? " is-on" : ""}`}
                  onClick={() => setLang(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="text-footnote text-text-4">
              Preference is remembered on this device. Some screens remain in English for now.
            </p>
          </div>
        </div>

        <h2 className="s-settings-heading">Privacy</h2>
        <div className="s-card mb-5">
          <SettingsRow
            href="/settings/profile"
            icon={<SlidersHorizontal size={18} />}
            title="Private account & replies"
            sub="Control who can follow you, reply and mention you"
            right={<CaretRight size={16} />}
          />
          <div className="border-b border-divider px-4 py-3.5 last:border-b-0">
            <div className="flex items-center gap-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                <Prohibit size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-small font-semibold text-fg">Blocked accounts</p>
                <p className="text-footnote text-text-4">
                  {blockedList.length === 0
                    ? "You have not blocked anyone."
                    : `${blockedList.length} ${blockedList.length === 1 ? "account" : "accounts"}`}
                </p>
              </div>
            </div>
            {blockedList.length > 0 ? (
              <ul className="mt-3 flex list-none flex-col gap-1">
                {blockedList.map((profile) => (
                  <li key={profile.id} className="flex items-center gap-2.5 rounded-lg bg-field px-3 py-2">
                    <Avatar src={profile.avatarUrl} alt="" size={32} mediaId={profile.avatarMediaId} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-small font-semibold text-fg">
                        {profile.displayName}
                      </span>
                      <span className="block truncate text-caption1 text-text-4">@{profile.username}</span>
                    </span>
                    <button
                      type="button"
                      className="s-btn is-secondary min-h-8 px-3 text-footnote"
                      disabled={busyId === profile.id}
                      onClick={() => void unblock(profile)}
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                <Bell size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-small font-semibold text-fg">Muted accounts</p>
                <p className="text-footnote text-text-4">
                  {mutedList.length === 0
                    ? "You have not muted anyone."
                    : `${mutedList.length} ${mutedList.length === 1 ? "account" : "accounts"}`}
                </p>
              </div>
            </div>
            {mutedList.length > 0 ? (
              <ul className="mt-3 flex list-none flex-col gap-1">
                {mutedList.map((profile) => (
                  <li key={profile.id} className="flex items-center gap-2.5 rounded-lg bg-field px-3 py-2">
                    <Avatar src={profile.avatarUrl} alt="" size={32} mediaId={profile.avatarMediaId} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-small font-semibold text-fg">
                        {profile.displayName}
                      </span>
                      <span className="block truncate text-caption1 text-text-4">@{profile.username}</span>
                    </span>
                    <button
                      type="button"
                      className="s-btn is-secondary min-h-8 px-3 text-footnote"
                      disabled={busyId === profile.id}
                      onClick={() => void unmuteProfile(profile)}
                    >
                      Unmute
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <h2 className="s-settings-heading">Your data</h2>
        <div className="s-card mb-5">
          <SettingsRow
            icon={<DownloadSimple size={18} />}
            title="Export your data"
            sub="Download a JSON copy of your profile, posts and activity"
            right={
              <button
                type="button"
                className="s-btn min-h-8 px-3 text-footnote"
                disabled={exporting}
                onClick={() => void handleExport()}
              >
                {exporting ? "Preparing…" : "Download"}
              </button>
            }
          />
          <SettingsRow
            href="/archive"
            icon={<Clock size={18} />}
            title="Archive"
            sub="Everything you have shared, kept for your reference"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/activity"
            icon={<Heart size={18} />}
            title="Your activity"
            sub="Posts, replies, likes and media in one place"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/insights"
            icon={<ChartLineUp size={18} />}
            title="Insights"
            sub="How your posts are doing"
            right={<CaretRight size={16} />}
          />
        </div>

        <h2 className="s-settings-heading">More</h2>
        <div className="s-card mb-5">
          <SettingsRow
            href="/support"
            icon={<Lifebuoy size={18} />}
            title="Help & support"
            sub="Quick links, frequently asked questions and contact"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href="/ghost"
            icon={<Ghost size={18} />}
            title="Ghost mode"
            sub="A quiet browsing preference saved on this device"
            right={<CaretRight size={16} />}
          />
          <SettingsRow
            href={`/u/${me?.username ?? ""}`}
            icon={<User size={18} />}
            title="Your profile"
            sub="See how other people see you"
            right={<ArrowSquareOut size={16} />}
          />
          {isAdmin ? (
            <SettingsRow
              href="/admin"
              icon={<UsersThree size={18} />}
              title="Admin"
              sub="Reports, people and the audit log"
              right={<CaretRight size={16} />}
            />
          ) : null}
          <SettingsRow
            onClick={() => signOut()}
            icon={<SignOut size={18} />}
            title="Sign out"
            sub="End this browser session"
            danger
          />
        </div>
      </div>
    </>
  );
}
