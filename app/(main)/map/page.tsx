"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlass, MapPin, UsersThree } from "@phosphor-icons/react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { Profile } from "@/lib/data/types";
import { PageHeader } from "@/components/page-header";
import { RealMap } from "@/components/real-map";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";

const DEFAULT_PLACE = "Kathmandu, Nepal";
const SUGGESTED_PLACES = ["Kathmandu, Nepal", "Pokhara, Nepal", "Mumbai, India", "London, UK"];

function MapInner() {
  const router = useRouter();
  const params = useSearchParams();
  const locParam = params.get("loc");
  const { me } = useStore();
  const [selected, setSelected] = useState(locParam || me?.location || DEFAULT_PLACE);
  const [draft, setDraft] = useState(locParam || me?.location || DEFAULT_PLACE);

  useEffect(() => {
    if (locParam) {
      setSelected(locParam);
      setDraft(locParam);
    }
  }, [locParam]);

  useEffect(() => {
    if (!locParam && me?.location) {
      setSelected(me.location);
      setDraft(me.location);
    }
  }, [locParam, me?.location]);

  const people = useLoad(async () => {
    const src = getDataSource();
    const [suggestions, following, followers] = await Promise.all([
      src.listSuggestions().catch(() => [] as Profile[]),
      me ? src.listFollowing(me.id).catch(() => [] as Profile[]) : Promise.resolve([] as Profile[]),
      me ? src.listFollowers(me.id).catch(() => [] as Profile[]) : Promise.resolve([] as Profile[]),
    ]);
    const map = new Map<string, Profile>();
    for (const list of [suggestions, following, followers]) {
      for (const p of list) map.set(p.id, p);
    }
    if (me) map.set(me.id, me);
    return Array.from(map.values()).filter((p) => Boolean(p.location?.trim()));
  }, [me?.id, me?.location]);

  const allPeople = people.data ?? [];

  const places = useMemo(() => {
    const counts = new Map<string, number>();
    for (const place of SUGGESTED_PLACES) counts.set(place, counts.get(place) ?? 0);
    for (const p of allPeople) {
      const loc = p.location?.trim();
      if (!loc) continue;
      counts.set(loc, (counts.get(loc) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name)
      .slice(0, 8);
  }, [allPeople]);

  const lower = selected.trim().toLowerCase();
  const nearby = lower
    ? allPeople.filter((p) => p.location?.toLowerCase().includes(lower))
    : allPeople;

  function go(place: string) {
    const value = place.trim();
    if (!value) return;
    setSelected(value);
    setDraft(value);
    router.replace(`/map?loc=${encodeURIComponent(value)}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    go(draft);
  }

  return (
    <>
      <PageHeader title="Map" subtitle="People and places on Tirbeo" back="/explore" />

      <div className="s-settings-page">
        <form className="s-search-wrap" role="search" onSubmit={submit}>
          <MagnifyingGlass className="s-search-icon" />
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search a city or country"
            aria-label="Search a place"
            className="s-search-input pr-24"
          />
          <button
            type="submit"
            className="s-btn absolute right-1 top-1/2 min-h-8 -translate-y-1/2 px-3.5 text-footnote"
            disabled={!draft.trim()}
          >
            Show
          </button>
        </form>

        <div className="s-chip-row mb-4">
          {places.map((place) => (
            <button
              key={place}
              type="button"
              className={`th-tag${selected.toLowerCase() === place.toLowerCase() ? " is-on" : ""}`}
              onClick={() => go(place)}
            >
              {place}
            </button>
          ))}
        </div>

        <div className="s-card mb-5 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3">
            <MapPin size={18} className="shrink-0 text-accent-text" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-small font-semibold text-fg">{selected}</p>
              <p className="text-caption1 text-text-4">Map preview · drag to explore nearby</p>
            </div>
          </div>
          <RealMap location={selected} height={340} zoom={11} />
        </div>

        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <h2 className="s-section-title m-0">People in {selected}</h2>
          <span className="text-footnote text-text-4">
            {people.loading && allPeople.length === 0
              ? "Loading…"
              : `${nearby.length} ${nearby.length === 1 ? "person" : "people"}`}
          </span>
        </div>

        {people.loading && allPeople.length === 0 ? (
          <PageLoading label="Finding people" />
        ) : nearby.length === 0 ? (
          <EmptyState
            icon={<UsersThree size={28} />}
            title="Nobody has shared this place yet"
            text="Try another city from the suggestions above, or add your own location from Settings → Profile."
            action={
              <Link href="/settings/profile" className="s-cta">
                Update your location
              </Link>
            }
          />
        ) : (
          <div className="s-card">
            {nearby.map((p) => (
              <Link key={p.id} href={`/u/${p.username}`} className="s-row-link">
                <Avatar src={p.avatarUrl} alt="" size={42} mediaId={p.avatarMediaId} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-semibold text-fg">{p.displayName}</span>
                  <span className="block truncate text-footnote text-text-4">@{p.username}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-caption1 text-text-3">
                  <MapPin size={13} /> {p.location}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading map" />}>
      <MapInner />
    </Suspense>
  );
}
