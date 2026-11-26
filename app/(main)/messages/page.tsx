"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  EnvelopeSimple,
  MagnifyingGlass,
  PaperPlaneTilt,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { VerifiedBadge } from "@/components/verified-badge";
import { useSocial } from "@/lib/store";

export default function MessagesPage() {
  const { conversations, users, sendMessage } = useSocial();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((item) => item.id === activeId);
  const other = active
    ? users.find((user) => user.id === active.userId)
    : undefined;

  const sorted = [...conversations].sort((a, b) => {
    const aLast = a.messages[a.messages.length - 1]?.at ?? 0;
    const bLast = b.messages[b.messages.length - 1]?.at ?? 0;
    return bLast - aLast;
  });

  const lower = query.toLowerCase();
  const filtered = sorted.filter((conversation) => {
    const user = users.find((item) => item.id === conversation.userId);
    if (!lower) return true;
    return (
      user?.name.toLowerCase().includes(lower) ||
      user?.username.toLowerCase().includes(lower) ||
      conversation.messages.some((message) =>
        message.text.toLowerCase().includes(lower),
      )
    );
  });

  useEffect(() => {
    if (!activeId) return;
    bodyRef.current?.scrollTo({
      top: bodyRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeId, active?.messages.length]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!active || !draft.trim()) return;
    sendMessage(active.id, draft.trim());
    setDraft("");
  };

  return (
    <>
      <header className="topbar">
        <h1>Messages</h1>
      </header>

      <div className={`messages ${active ? "has-active" : ""}`}>
        <div className="conv-list">
          <div className="conv-search">
            <MagnifyingGlass size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search Direct Messages"
              aria-label="Search Direct Messages"
            />
          </div>

          <ul>
            {filtered.length === 0 ? (
              <li className="conv-empty">No conversations found.</li>
            ) : (
              filtered.map((conversation) => {
                const user = users.find(
                  (item) => item.id === conversation.userId,
                );
                const last =
                  conversation.messages[conversation.messages.length - 1];
                if (!user) return null;
                return (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      className={`conv-row ${conversation.id === activeId ? "active" : ""}`}
                      onClick={() => setActiveId(conversation.id)}
                    >
                      <Avatar src={user.avatar} alt={user.name} size={44} />
                      <span className="conv-meta">
                        <span className="conv-name">
                          {user.name}
                          {user.verified ? <VerifiedBadge size={14} /> : null}
                        </span>
                        <span className="conv-handle">@{user.username}</span>
                        <span className="conv-preview">
                          {last?.from === "me" ? "You: " : ""}
                          {last?.text ?? "Say hello"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        <div className="chat">
          {active && other ? (
            <>
              <div className="chat-head">
                <button
                  type="button"
                  className="chat-back"
                  aria-label="Back to conversations"
                  onClick={() => setActiveId(null)}
                >
                  <ArrowLeft size={20} />
                </button>
                <Avatar src={other.avatar} alt={other.name} size={36} />
                <span className="chat-title">
                  <span>
                    {other.name}
                    {other.verified ? <VerifiedBadge size={14} /> : null}
                  </span>
                  <span className="chat-handle">@{other.username}</span>
                </span>
              </div>

              <div className="chat-body" ref={bodyRef}>
                {active.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`bubble-row ${message.from}`}
                  >
                    <div className="bubble">{message.text}</div>
                    <RelativeTime
                      timestamp={message.at}
                      className="bubble-time"
                    />
                  </div>
                ))}
              </div>

              <form className="chat-compose" onSubmit={send}>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Start a new message"
                  aria-label="Message"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                >
                  <PaperPlaneTilt size={20} weight="fill" />
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty">
              <EnvelopeSimple size={34} />
              <h2>Your messages</h2>
              <p>Select a conversation to start chatting.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
