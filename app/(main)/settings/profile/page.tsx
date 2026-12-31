"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  At,
  Camera,
  ChatCircle,
  LinkSimple,
  LockKey,
  MapPin,
} from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { MentionPolicy, ReplyPolicy } from "@/lib/data/types";
import { useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/page-header";
import { SettingsTabs } from "@/components/settings-tabs";
import { Avatar } from "@/components/avatar";
import { PageLoading } from "@/components/empty-state";

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export default function ProfileSettingsPage() {
  const { me } = useStore();
  const { refreshUser } = useSession();

  const [initialized, setInitialized] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [replyPolicy, setReplyPolicy] = useState<ReplyPolicy>("everyone");
  const [mentionPolicy, setMentionPolicy] = useState<MentionPolicy>("everyone");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarMediaId, setAvatarMediaId] = useState<string | undefined>(undefined);

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!me || initialized) return;
    setDisplayName(me.displayName);
    setUsername(me.username);
    setBio(me.bio);
    setLocation(me.location ?? "");
    setWebsite(me.website ?? "");
    setIsPrivate(me.isPrivate);
    setReplyPolicy(me.replyPolicy);
    setMentionPolicy(me.mentionPolicy);
    setAvatarUrl(me.avatarUrl);
    setAvatarMediaId(me.avatarMediaId);
    setInitialized(true);
  }, [me, initialized]);

  const currentUsername = me?.username ?? "";

  useEffect(() => {
    const value = username.trim().toLowerCase();
    if (!value || value === currentUsername) {
      setUsernameStatus("idle");
      return;
    }
    if (!USERNAME_RE.test(value)) {
      setUsernameStatus("invalid");
      return;
    }
    setUsernameStatus("checking");
    let alive = true;
    const timer = window.setTimeout(() => {
      void getDataSource()
        .checkUsername(value)
        .then((res) => {
          if (alive) setUsernameStatus(res.available ? "available" : "taken");
        })
        .catch(() => {
          if (alive) setUsernameStatus("idle");
        });
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [username, currentUsername]);

  async function handleAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || avatarBusy) return;
    setNotice(null);
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file for your profile photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Pick an image smaller than 5 MB.");
      return;
    }
    setAvatarBusy(true);
    try {
      const src = getDataSource();
      const mediaId = await src.uploadMedia(file);
      const saved = await src.updateProfile({ avatarMediaId: mediaId });
      setAvatarMediaId(saved.avatarMediaId ?? mediaId);
      setAvatarUrl(saved.avatarUrl);
      await refreshUser();
      setNotice("Profile photo updated.");
    } catch {
      setError("Could not upload that photo. Please try another image.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setNotice(null);
    setError(null);
    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      const saved = await getDataSource().updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        location: location.trim(),
        website: website.trim(),
        isPrivate,
        replyPolicy,
        mentionPolicy,
      });
      setDisplayName(saved.displayName);
      setBio(saved.bio);
      setLocation(saved.location ?? "");
      setWebsite(saved.website ?? "");
      setIsPrivate(saved.isPrivate);
      setReplyPolicy(saved.replyPolicy);
      setMentionPolicy(saved.mentionPolicy);
      await refreshUser();
      setNotice(
        username.trim().toLowerCase() !== currentUsername
          ? "Profile saved. Username changes are not supported yet, so your current @username stays."
          : "Profile saved.",
      );
    } catch {
      setError("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!initialized) {
    return (
      <>
        <PageHeader title="Profile" subtitle="How you appear to other people" back="/settings" />
        <SettingsTabs />
        <PageLoading label="Loading profile" />
      </>
    );
  }

  const usernameMessage =
    usernameStatus === "checking"
      ? "Checking availability…"
      : usernameStatus === "invalid"
        ? "3–20 characters: lowercase letters, numbers, underscores."
        : usernameStatus === "taken"
          ? "That username is taken."
          : usernameStatus === "available"
            ? "Available — changing usernames is not supported in this preview yet."
            : "Usernames cannot be changed in this preview yet.";

  return (
    <>
      <PageHeader title="Profile" subtitle="How you appear to other people" back="/settings" />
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

        <section className="s-card mb-5 p-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Avatar src={avatarUrl} alt="" size={76} mediaId={avatarMediaId} />
              <button
                type="button"
                className="absolute bottom-0 right-0 grid size-7 place-items-center rounded-full border border-border bg-card text-fg shadow-sm"
                aria-label="Change profile photo"
                disabled={avatarBusy}
                onClick={() => fileRef.current?.click()}
              >
                <Camera size={15} />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-small font-semibold text-fg">{displayName || "Your name"}</p>
              <p className="truncate text-footnote text-text-4">@{currentUsername}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="s-btn is-secondary min-h-8 px-3 text-footnote"
                  disabled={avatarBusy}
                  onClick={() => fileRef.current?.click()}
                >
                  {avatarBusy ? "Uploading…" : "Change photo"}
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void handleAvatar(event)}
              />
            </div>
          </div>
        </section>

        <form className="s-form" onSubmit={submit}>
          <section className="s-card p-5">
            <h2 className="mb-4 text-callout font-bold tracking-tight text-fg">Public details</h2>

            <div className="s-form">
              <label className="s-field">
                <span className="s-field-label">Display name</span>
                <input
                  className="s-input"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={50}
                  placeholder="Your name"
                />
              </label>

              <label className="s-field">
                <span className="s-field-label">Username</span>
                <input
                  className="s-input"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  maxLength={20}
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="username"
                />
                <span
                  className={`text-footnote ${
                    usernameStatus === "taken" || usernameStatus === "invalid"
                      ? "text-danger-text"
                      : usernameStatus === "available"
                        ? "text-success-text"
                        : "text-text-4"
                  }`}
                >
                  {usernameMessage}
                </span>
              </label>

              <label className="s-field">
                <span className="s-field-label">Bio</span>
                <textarea
                  className="s-textarea"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  maxLength={160}
                  placeholder="Tell people a little about yourself"
                />
                <span className="text-right text-footnote text-text-4">{bio.length}/160</span>
              </label>

              <label className="s-field">
                <span className="s-field-label">
                  <MapPin size={13} className="mr-1 inline" /> Location
                </span>
                <input
                  className="s-input"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  maxLength={80}
                  placeholder="City, Country"
                />
              </label>

              <label className="s-field">
                <span className="s-field-label">
                  <LinkSimple size={13} className="mr-1 inline" /> Website
                </span>
                <input
                  className="s-input"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  maxLength={120}
                  placeholder="example.com"
                />
              </label>
            </div>
          </section>

          <section className="s-card p-5">
            <h2 className="mb-2 text-callout font-bold tracking-tight text-fg">Privacy</h2>

            <div className="s-switch-row is-flush">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                <LockKey size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-semibold text-fg">Private account</span>
                <span className="mt-0.5 block text-footnote text-text-4">
                  Only approved followers can see your posts.
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isPrivate}
                aria-label="Private account"
                className={`s-switch${isPrivate ? " is-on" : ""}`}
                onClick={() => setIsPrivate((value) => !value)}
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="s-field">
                <span className="s-field-label">
                  <ChatCircle size={13} className="mr-1 inline" /> Who can reply
                </span>
                <select
                  className="s-select"
                  value={replyPolicy}
                  onChange={(event) => setReplyPolicy(event.target.value as ReplyPolicy)}
                >
                  <option value="everyone">Everyone</option>
                  <option value="followers">People you follow</option>
                  <option value="mentioned">People you mention</option>
                </select>
              </label>
              <label className="s-field">
                <span className="s-field-label">
                  <At size={13} className="mr-1 inline" /> Who can mention you
                </span>
                <select
                  className="s-select"
                  value={mentionPolicy}
                  onChange={(event) => setMentionPolicy(event.target.value as MentionPolicy)}
                >
                  <option value="everyone">Everyone</option>
                  <option value="followers">People you follow</option>
                  <option value="nobody">No one</option>
                </select>
              </label>
            </div>
          </section>

          <div className="flex justify-end gap-2">
            <button type="submit" className="s-btn" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
