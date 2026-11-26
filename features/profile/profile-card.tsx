"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/data/data-provider";
import { ProfileLinksMore } from "@/components/profile-links-more";
import { splitProfileLinks, linkHref, linkLabel } from "@/lib/format";

export function ProfileCard() {
  const router = useRouter();
  const store = useStore();
  const me = store.me;

  return (
      <div className="x-widget x-profile-card phc-card">
        <div className="phc-head">
          <button
            type="button"
            className="phc-avatar-btn"
            aria-label="Open your profile"
            onClick={() => router.push("/settings/profile")}
          >
            <img src="/default-avatar.svg" alt="" />
          </button>
          <div className="phc-id">
            <div className="phc-name">
              <button
                type="button"
                className="phc-display-name"
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }}
                onClick={() => router.push("/settings/profile")}
              >
                Bishnu Neupane
              </button>
            </div>
            <div className="phc-handle">@you</div>
          </div>
        </div>

        <p className="phc-bio">New here.</p>

        <div className="phc-stats">
          <span className="phc-stat"><b>-</b> Posts</span>
          <span className="phc-dot" aria-hidden="true" />
          <span className="phc-stat"><b>0</b> Following</span>
          <span className="phc-dot" aria-hidden="true" />
          <span className="phc-stat"><b>1</b> Follower</span>
        </div>

        <div className="phc-meta">
          <Link href="/map?loc=Kathmandu%2C%20Nepal" className="phc-meta-item phc-meta-loc">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            Kathmandu, Nepal
          </Link>
          {(() => {
            const links = splitProfileLinks("bishnuneupane13.com.np");
            const first = links[0];
            if (!first) return null;
            return (
              <>
                <a
                  href={linkHref(first)}
                  target="_blank"
                  rel="noopener me"
                  className="phc-meta-item"
                  style={{ color: "#1d9bf0" }}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2" />
                    <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2" />
                  </svg>
                  {linkLabel(first)}
                </a>
                {links.length > 1 && <ProfileLinksMore links={links.slice(1)} />}
              </>
            );
          })()}
        </div>

        <div className="phc-meta">
          <span className="phc-meta-item">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            Joined October 2026
          </span>
        </div>

        <div className="phc-actions">
          <button
            type="button"
            className="phc-follow"
            onClick={() => router.push("/settings/profile")}
          >
            Edit profile
          </button>
        </div>
      </div>
  );
}
