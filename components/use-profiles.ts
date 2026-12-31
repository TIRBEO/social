"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getDataSource } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { Profile } from "@/lib/data/types";

/** Resolve profiles by id: the store cache first, then the data source. */
export function useProfiles(ids: (string | null | undefined)[]) {
  const { profilesById } = useStore();
  const requested = useRef(new Set<string>());
  const [extra, setExtra] = useState<Record<string, Profile>>({});

  const unique = useMemo(
    () => Array.from(new Set(ids.filter((id): id is string => Boolean(id)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(",")],
  );
  const key = unique.join(",");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const missing = key.split(",").filter((id) => !profilesById[id] && !requested.current.has(id));
    if (missing.length === 0) return;
    for (const id of missing) requested.current.add(id);
    void Promise.all(missing.map((id) => getDataSource().getProfileById(id).catch(() => null))).then((list) => {
      if (!alive) return;
      setExtra((prev) => {
        const next = { ...prev };
        for (const p of list) if (p) next[p.id] = p;
        return next;
      });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, profilesById]);

  return useMemo(() => ({ ...extra, ...profilesById }), [extra, profilesById]) as Record<string, Profile>;
}
