"use client";

import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import { getDataSource } from "@/lib/data";

export function useLoad<T>(loader: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const seq = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loader();
      if (alive.current && seq.current === id) {
        setData(result);
        setLoading(false);
      }
    } catch (e) {
      if (alive.current && seq.current === id) {
        setError(e instanceof Error ? e.message : "Something went wrong");
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  /* Re-read whenever the data layer reports a mutation — in this tab or
     another — so lists stay in step without manual refreshes. */
  useEffect(() => {
    let off: (() => void) | undefined;
    try {
      off = getDataSource().onChange(() => {
        void reload();
      });
    } catch {
      /* no source yet */
    }
    return () => off?.();
  }, [reload]);

  return { data, setData, loading, error, reload };
}
