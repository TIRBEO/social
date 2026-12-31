"use client";

import Link from "next/link";
import { TrendUp } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { useLoad } from "@/components/use-load";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";

export default function TrendingPage() {
  const trends = useLoad(() => getDataSource().trendingHashtags(40), []);
  const items = trends.data ?? [];

  return (
    <>
      <PageHeader title="Trending" subtitle="Hashtags rising across Nepal" />
      {trends.loading && items.length === 0 ? (
        <PageLoading label="Finding trends" />
      ) : trends.error && items.length === 0 ? (
        <PageError message={trends.error} onRetry={() => void trends.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<TrendUp size={28} />}
          title="Nothing trending yet"
          text="Hashtags from public posts will appear here as people start talking."
        />
      ) : (
        <ol className="list-none">
          {items.map((t, i) => (
            <li key={t.tag}>
              <Link href={`/tag/${encodeURIComponent(t.tag)}`} className="s-row">
                <span className="w-6 text-center text-small font-semibold text-text-4">{i + 1}</span>
                <span className="s-row-main">
                  <span className="s-row-title">#{t.tag}</span>
                  <span className="s-row-sub">
                    {t.count} {t.count === 1 ? "post" : "posts"}
                  </span>
                </span>
                <TrendUp size={17} className="text-accent-text" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
