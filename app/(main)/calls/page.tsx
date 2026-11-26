"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Phone, PhoneCall } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";

type CallTab = "all" | "missed";

export default function CallsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<CallTab>("all");

  return (
    <>
      <header className="topbar">
        <button
          type="button"
          className="topbar-icon"
          aria-label="Back"
          onClick={() => router.back()}
        >
          <ArrowLeft size={20} />
        </button>
        <h1>Calls</h1>
      </header>

      <div className="tabs follows-tabs" role="tablist" aria-label="Calls">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "all"}
          className={`tab ${tab === "all" ? "active" : ""}`}
          onClick={() => setTab("all")}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "missed"}
          className={`tab ${tab === "missed" ? "active" : ""}`}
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
          <Link href="/messages" className="btn-primary">
            Go to messages
          </Link>
        }
      />
    </>
  );
}
