"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/settings", label: "General" },
  { href: "/settings/account", label: "Account" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/sessions", label: "Sessions" },
];

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav className="s-settings-nav" aria-label="Settings">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link key={tab.href} href={tab.href} className={active ? "is-active" : undefined}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SettingsRow({
  icon,
  title,
  sub,
  right,
  href,
  onClick,
  danger,
}: {
  icon?: React.ReactNode;
  title: string;
  sub?: string;
  right?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  danger?: boolean;
}) {
  const body = (
    <>
      {icon ? <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className={`block text-small font-semibold ${danger ? "text-danger-text" : "text-fg"}`}>{title}</span>
        {sub ? <span className="mt-0.5 block text-footnote text-text-4">{sub}</span> : null}
      </span>
      {right ? <span className="shrink-0 text-footnote text-text-3">{right}</span> : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className="s-row-link">
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className="s-row-link w-full text-left">
      {body}
    </button>
  );
}
