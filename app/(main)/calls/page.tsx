"use client";

import { useState } from "react";
import Link from "next/link";
import { Phone, PhoneCall } from "@phosphor-icons/react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

type CallTab = "all" | "missed";

export default function CallsPage() {
  const [tab, setTab] = useState<CallTab>("all");

  return (
    <>
      <PageHeader title="Calls" subtitle="Voice and video history" back="/feed" />

      <div className="s-tabs" role="tablist" aria-label="Calls">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "all"}
          className={`s-tab${tab === "all" ? " is-active" : ""}`}
          onClick={() => setTab("all")}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "missed"}
          className={`s-tab${tab === "missed" ? " is-active" : ""}`}
          onClick={() => setTab("missed")}
        >
          Missed
        </button>
      </div>

      <EmptyState
        icon={tab === "missed" ? <PhoneCall size={30} /> : <Phone size={30} />}
        title={tab === "missed" ? "No missed calls" : "No calls yet"}
        text="Start a voice or video call from a conversation and it will show up here."
        action={
          <Link href="/chats" className="s-cta">
            Go to messages
          </Link>
        }
      />
    </>
  );
}
