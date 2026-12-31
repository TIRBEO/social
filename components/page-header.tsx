"use client";

import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react";

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string;
  subtitle?: string;
  /** href for a back link; true uses browser history */
  back?: string | true;
  action?: React.ReactNode;
}) {
  return (
    <header className="s-page-header">
      {back === true ? (
        <button type="button" className="s-back" aria-label="Back" onClick={() => window.history.back()}>
          <ArrowLeft size={20} />
        </button>
      ) : back ? (
        <Link href={back} className="s-back" aria-label="Back">
          <ArrowLeft size={20} />
        </Link>
      ) : null}
      <div className="s-page-title">
        {title}
        {subtitle ? <span className="s-page-sub">{subtitle}</span> : null}
      </div>
      {action}
    </header>
  );
}
