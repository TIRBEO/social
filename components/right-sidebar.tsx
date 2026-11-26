"use client";

import { AccountsCard } from "@/features/accounts/accounts-card";
import { ProfileCard } from "@/features/profile/profile-card";
import { PeopleWorthKnowing } from "@/features/suggestions/people-worth-knowing";

export function RightSidebar() {
  return (
    <div className="x-right-wrap">
      <aside className="x-right" aria-label="Sidebar">
        <AccountsCard />
        <ProfileCard />
        <PeopleWorthKnowing />
        <p className="x-legal">
          <a href="#">Terms</a> · <a href="#">Privacy</a> · <a href="#">Cookies</a> · <a href="#">Accessibility</a>
        </p>
      </aside>
    </div>
  );
}
