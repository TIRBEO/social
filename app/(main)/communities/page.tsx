"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, UsersThree, X } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

export default function CommunitiesPage() {
  const list = useLoad(() => getDataSource().listCommunities(), []);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await getDataSource().createCommunity({ name: name.trim(), about: about.trim() });
      setName("");
      setAbout("");
      setCreating(false);
      await list.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create that community.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleJoin(id: string, joined: boolean) {
    if (rowBusy) return;
    setRowBusy(id);
    try {
      if (joined) await getDataSource().leaveCommunity(id);
      else await getDataSource().joinCommunity(id);
      await list.reload();
    } finally {
      setRowBusy(null);
    }
  }

  const items = list.data ?? [];

  return (
    <>
      <PageHeader
        title="Communities"
        subtitle="Spaces built around shared interests"
        action={
          <button type="button" className="s-btn min-h-9 px-3.5" onClick={() => setCreating((v) => !v)}>
            {creating ? <X size={16} /> : <Plus size={16} weight="bold" />}
            {creating ? "Cancel" : "New"}
          </button>
        }
      />

      {creating && (
        <form className="s-form border-b border-divider p-4" onSubmit={create}>
          <label className="s-field">
            <span className="s-field-label">Community name</span>
            <input
              className="s-input"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pokhara Photographers"
              required
            />
          </label>
          <label className="s-field">
            <span className="s-field-label">About</span>
            <textarea
              className="s-textarea min-h-[72px]"
              value={about}
              maxLength={240}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="What is this community for?"
            />
          </label>
          {error && <p className="s-notice is-error">{error}</p>}
          <div className="flex justify-end">
            <button type="submit" className="s-btn" disabled={busy || !name.trim()}>
              {busy ? "Creating…" : "Create community"}
            </button>
          </div>
        </form>
      )}

      {list.loading && items.length === 0 ? (
        <PageLoading label="Loading communities" />
      ) : list.error && items.length === 0 ? (
        <PageError message={list.error} onRetry={() => void list.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<UsersThree size={28} />}
          title="No communities yet"
          text="Create the first space for people who share your interests."
          action={
            <button type="button" className="s-cta" onClick={() => setCreating(true)}>
              <Plus size={16} weight="bold" /> New community
            </button>
          }
        />
      ) : (
        <ul className="grid list-none gap-3 p-4">
          {items.map((c) => (
            <li key={c.id} className="s-card p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-surface-2 text-accent-text">
                  <UsersThree size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/communities/${c.id}`} className="block truncate text-subhead font-semibold text-fg no-underline hover:underline">
                    {c.name}
                  </Link>
                  <p className="mt-0.5 text-footnote text-text-3">
                    {c.memberCount} {c.memberCount === 1 ? "member" : "members"}
                    {c.joined ? " · Joined" : ""}
                  </p>
                  {c.about && <p className="mt-2 text-small leading-relaxed text-text-2">{c.about}</p>}
                </div>
                <button
                  type="button"
                  className={`s-follow-btn${c.joined ? " is-following" : ""}`}
                  disabled={rowBusy === c.id}
                  onClick={() => void toggleJoin(c.id, c.joined)}
                >
                  {c.joined ? "Joined" : "Join"}
                </button>
              </div>
              <div className="mt-3 flex justify-end">
                <Link href={`/communities/${c.id}`} className="s-rail-link">
                  Open community →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
