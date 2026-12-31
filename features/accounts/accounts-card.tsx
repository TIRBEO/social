"use client";

import Link from "next/link";
import { useStore } from "@/lib/data/data-provider";
import { Avatar } from "@/components/avatar";

export function AccountsCard() {
  const { me } = useStore();
  if (!me) return null;
  return (
    <section className="s-rail-card">
      <div className="s-rail-head">
        <h2 className="s-rail-title">Your account</h2>
        <Link href="/settings" className="s-rail-link">
          Manage
        </Link>
      </div>
      <Link href={`/u/${me.username}`} className="s-row">
        <Avatar src={me.avatarUrl} alt="" size={40} mediaId={me.avatarMediaId} />
        <span className="s-row-main">
          <span className="s-row-title">{me.displayName}</span>
          <span className="s-row-sub">@{me.username}</span>
        </span>
      </Link>
    </section>
  );
}
