"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Feed } from "@/components/feed";

type Tab = "discover" | "following";

export default function FeedPage() {
  const [tab, setTab] = useState<Tab>("discover");

  return (
    <>
      <PageHeader title="Home" subtitle="Your Tirbeo timeline" />
      <div className="s-tabs" role="tablist" aria-label="Timeline">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "discover"}
          className={`s-tab${tab === "discover" ? " is-active" : ""}`}
          onClick={() => setTab("discover")}
        >
          For you
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "following"}
          className={`s-tab${tab === "following" ? " is-active" : ""}`}
          onClick={() => setTab("following")}
        >
          Following
        </button>
      </div>
      <Feed tab={tab} />
    </>
  );
}
