"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChatCircleDots, MagnifyingGlass, PaperPlaneTilt } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { Profile } from "@/lib/data/types";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";
import { AUTH_MESSAGES } from "@/lib/mail/outbox";

export function ChatsView({ peer, basePath = "/chats" }: { peer?: string; basePath?: string }) {
  const { me } = useStore();
  const convs = useLoad(() => getDataSource().listConversations(), []);
  const suggestions = useLoad(() => getDataSource().listSuggestions(), []);
  const [query, setQuery] = useState("");
  const [activePeer, setActivePeer] = useState<Profile | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  useEffect(() => {
    if (!peer) {
      setActivePeer(null);
      setResolveError(null);
      return;
    }
    let alive = true;
    const src = getDataSource();
    void (async () => {
      const p =
        (await src.getProfileByUsername(peer).catch(() => null)) ??
        (await src.getProfileById(peer).catch(() => null));
      if (!alive) return;
      if (p) {
        setActivePeer(p);
        setResolveError(null);
        void src.markThreadRead(p.id).catch(() => undefined);
      } else {
        setActivePeer(null);
        setResolveError("That account could not be found.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [peer]);

  const list = convs.data ?? [];
  const ids = useMemo(
    () => [
      ...list.map((c) => c.peerId),
      ...(suggestions.data ?? []).map((p) => p.id),
      activePeer?.id,
    ],
    [list, suggestions.data, activePeer],
  );
  const profiles = useProfiles(ids);

  const lower = query.trim().toLowerCase();
  const filtered = list.filter((c) => {
    if (!lower) return true;
    const p = profiles[c.peerId];
    return (
      (p?.displayName ?? "").toLowerCase().includes(lower) ||
      (p?.username ?? "").toLowerCase().includes(lower) ||
      c.lastText.toLowerCase().includes(lower)
    );
  });

  const activeId = activePeer?.id;
  const existingIds = new Set(list.map((c) => c.peerId));
  const fresh = (suggestions.data ?? []).filter((p) => p.id !== me?.id && !existingIds.has(p.id));

  return (
    <div className={`s-chat-layout${activePeer ? " has-peer" : ""}`}>
      <section className="s-chat-list" aria-label="Conversations">
        <div className="s-page-header" style={{ position: "static" }}>
          <div className="s-page-title">
            Messages
            <span className="s-page-sub">Direct messages</span>
          </div>
        </div>
        <div className="p-3">
          <div className="s-search-wrap mb-0">
            <MagnifyingGlass className="s-search-icon" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search messages"
              aria-label="Search messages"
              className="s-search-input"
            />
          </div>
        </div>

        {convs.loading && list.length === 0 ? (
          <PageLoading label="Loading conversations" />
        ) : convs.error && list.length === 0 ? (
          <PageError message={convs.error} onRetry={() => void convs.reload()} />
        ) : filtered.length === 0 ? (
          <div className="px-4 py-6 text-center text-footnote text-text-4">
            {query.trim() ? "No conversations match your search." : "No conversations yet — start one below."}
          </div>
        ) : (
          <ul className="list-none">
            {filtered.map((c) => {
              const p = profiles[c.peerId];
              const active = c.peerId === activeId;
              return (
                <li key={c.peerId}>
                  <Link
                    href={`${basePath}/${p?.username ?? c.peerId}`}
                    className={`s-row${active ? " bg-hover" : ""}`}
                  >
                    <Avatar src={p?.avatarUrl ?? ""} alt="" size={44} mediaId={p?.avatarMediaId} />
                    <span className="s-row-main">
                      <span className="flex items-center gap-1.5">
                        <span className="s-row-title">{p?.displayName ?? "Unknown"}</span>
                        {c.unread > 0 && <span className="s-nav-badge ml-0">{c.unread > 9 ? "9+" : c.unread}</span>}
                        <span className="ml-auto shrink-0 text-caption1 text-text-4">
                          <RelativeTime iso={c.lastAt} />
                        </span>
                      </span>
                      <span className="s-row-sub">@{p?.username ?? c.peerId} · {c.lastText || "Say hello"}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {fresh.length > 0 && (
          <div className="border-t border-divider pt-2">
            <p className="s-section-title px-4 pt-2">Start a chat</p>
            {fresh.slice(0, 5).map((p) => (
              <Link key={p.id} href={`${basePath}/${p.username}`} className="s-row">
                <Avatar src={p.avatarUrl} alt="" size={36} mediaId={p.avatarMediaId} />
                <span className="s-row-main">
                  <span className="s-row-title">{p.displayName}</span>
                  <span className="s-row-sub">@{p.username}</span>
                </span>
                <ChatCircleDots size={18} className="text-text-4" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="s-chat-thread" aria-label="Conversation">
        {resolveError ? (
          <EmptyState
            icon={<ChatCircleDots size={26} />}
            title="Conversation not found"
            text={resolveError}
            action={
              <Link href={basePath} className="s-cta">
                Back to messages
              </Link>
            }
          />
        ) : activePeer ? (
          <ChatThread key={activePeer.id} peer={activePeer} backHref={basePath} />
        ) : peer ? (
          <PageLoading label="Opening conversation" />
        ) : (
          <EmptyState
            icon={<ChatCircleDots size={26} />}
            title="Your messages"
            text="Choose a conversation from the list, or start a new one with someone you follow."
          />
        )}
      </section>
    </div>
  );
}

function ChatThread({ peer, backHref }: { peer: Profile; backHref: string }) {
  const { me } = useStore();
  const msgs = useLoad(() => getDataSource().listMessages(peer.id), [peer.id]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const count = msgs.data?.length ?? 0;

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, peer.id]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      await getDataSource().sendMessage(peer.id, value);
      setText("");
      await msgs.reload();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(AUTH_MESSAGES[code] ?? "Could not send that message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="s-page-header" style={{ position: "static" }}>
        <Link href={backHref} className="s-back md:hidden" aria-label="Back to conversations">
          <ArrowLeft size={20} />
        </Link>
        <Link href={`/u/${peer.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <Avatar src={peer.avatarUrl} alt="" size={36} mediaId={peer.avatarMediaId} />
          <span className="min-w-0">
            <span className="block truncate text-small font-semibold text-fg">{peer.displayName}</span>
            <span className="block truncate text-caption1 text-text-4">@{peer.username}</span>
          </span>
        </Link>
      </header>

      <div className="s-chat-messages" ref={bodyRef}>
        {msgs.loading && count === 0 ? (
          <PageLoading label="Loading messages" />
        ) : msgs.error && count === 0 ? (
          <PageError message={msgs.error} onRetry={() => void msgs.reload()} />
        ) : count === 0 ? (
          <div className="m-auto text-center text-footnote text-text-4">
            No messages yet — say hello to {peer.displayName}.
          </div>
        ) : (
          (msgs.data ?? []).map((m) => {
            const mine = !!me && m.senderId === me.id;
            return (
              <div key={m.id} className={`s-bubble ${mine ? "is-me" : "is-them"}`}>
                {m.text}
                <span className="s-bubble-time">
                  <RelativeTime iso={m.at} />
                </span>
              </div>
            );
          })
        )}
      </div>

      {error && <p className="s-notice is-error mx-3 mb-2">{error}</p>}

      <form className="s-chat-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Message @${peer.username}`}
          aria-label="Message"
          maxLength={500}
          className="s-chat-input"
        />
        <button
          type="submit"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-solid text-white disabled:opacity-40"
          disabled={!text.trim() || busy}
          aria-label="Send message"
        >
          <PaperPlaneTilt size={18} weight="fill" />
        </button>
      </form>
    </>
  );
}
