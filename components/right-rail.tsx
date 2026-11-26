"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DotsThree, MagnifyingGlass } from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar";
import { useSocial } from "@/lib/store";

const happening = [
  { id: "h1", context: "Trending in Nepal", topic: "#EishaSingh" },
  { id: "h2", context: "Trending in Nepal", topic: "Hinduism" },
  { id: "h3", context: "Trending in Nepal", topic: "#BalenShah" },
  { id: "h4", context: "Trending in Nepal", topic: "Kathmandu" },
];

export function RightRail() {
  const router = useRouter();
  const { me, users, following, toggleFollow } = useSocial();
  const [query, setQuery] = useState("");

  const search = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/explore?q=${encodeURIComponent(value)}` : "/explore");
  };

  const suggestions = users.filter((user) => user.id !== me.id).slice(0, 3);

  return (
    <>
      <div className="rail-inner">
        <form className="search" onSubmit={search} role="search">
          <MagnifyingGlass size={18} className="search-icon" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            aria-label="Search"
          />
        </form>

        <section className="card">
          <div className="card-head">
            <h2>What&apos;s happening</h2>
          </div>
          <ul className="whats-list">
            {happening.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/explore?q=${encodeURIComponent(item.topic)}`}
                  className="whats-item"
                >
                  <span className="whats-main">
                    <span className="whats-context">{item.context}</span>
                    <span className="whats-topic">{item.topic}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="whats-more"
                  aria-label={`More options for ${item.topic}`}
                >
                  <DotsThree size={18} weight="bold" />
                </button>
              </li>
            ))}
          </ul>
          <Link href="/explore" className="card-link">
            Show more
          </Link>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Who to follow</h2>
          </div>
          <ul className="who-list">
            {suggestions.map((user) => (
              <li key={user.id} className="follow-row">
                <Link
                  href={`/u/${user.username}`}
                  className="follow-user"
                  aria-label={`${user.name} on Tirbeo`}
                >
                  <Avatar src={user.avatar} alt={user.name} size={40} />
                  <span className="follow-meta">
                    <span className="follow-name">
                      {user.name}
                      {user.verified ? (
                        <span className="verified">✓</span>
                      ) : null}
                    </span>
                    <span className="follow-handle">@{user.username}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className={`btn-follow ${following.includes(user.id) ? "following" : ""}`}
                  onClick={() => toggleFollow(user.id)}
                >
                  {following.includes(user.id) ? "Following" : "Follow"}
                </button>
              </li>
            ))}
          </ul>
          <Link href="/explore" className="card-link">
            Show more
          </Link>
        </section>
      </div>

    </>
  );
}
