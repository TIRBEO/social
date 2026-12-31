"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDataSource } from "@/lib/data";
import type { Profile } from "@/lib/data/types";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/follow-button";

export function PeopleWorthKnowing() {
  const [people, setPeople] = useState<Profile[]>([]);
  useEffect(() => {
    void getDataSource()
      .listSuggestions()
      .then((list) => setPeople(list.slice(0, 5)))
      .catch(() => undefined);
  }, []);

  return (
    <section className="s-rail-card">
      <div className="s-rail-head">
        <h2 className="s-rail-title">People worth knowing</h2>
        <Link href="/follows" className="s-rail-link">
          See all
        </Link>
      </div>
      {people.map((p) => (
        <div key={p.id} className="s-row">
          <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <Avatar src={p.avatarUrl} alt="" size={40} mediaId={p.avatarMediaId} />
            <span className="s-row-main">
              <span className="s-row-title">{p.displayName}</span>
              <span className="s-row-sub">@{p.username}</span>
            </span>
          </Link>
          <FollowButton targetId={p.id} small />
        </div>
      ))}
      {people.length === 0 && <p className="px-3.5 pb-3 text-footnote text-text-4">No suggestions right now.</p>}
    </section>
  );
}
