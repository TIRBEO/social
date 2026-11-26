"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getDataSource, isCurrentUserVerified, refreshCurrentUserFlag } from "@/lib/data";
import type { SessionRecord } from "@/lib/data/types";

export type SessionUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  provider: string;
};



type AuthError = { code: string };

type SessionState = {
  user: SessionUser | null;
  loading: boolean;
  session: SessionRecord | null;
  /** Demo shortcut for the login gate — signs in as the seeded local account. */
  signIn: (provider: string) => void;
  register: (input: { email: string; username: string; displayName: string; password: string }) => Promise<AuthError | null>;
  login: (identifier: string, password: string) => Promise<AuthError | null>;
  signOut: () => void;
  /** False until the mail-simulator link confirms this account's email. */
  verified: boolean;
  verifiedTick: number;
  refreshUser: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}

const SESSION_USER_KEY = "tirbeo.social.session.user";

/* Browser-local sessions: identity comes from LocalDataSource (IndexedDB),
   the user id mirror lives in sessionStorage so each browser context keeps
   its own acting user — same-context tabs still share it. */

function readSavedUserId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_USER_KEY);
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [session, setSession] = useState<SessionRecord | null>(null);


  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const source = getDataSource();
        await source.init();
        const savedUserId = readSavedUserId();
        if (savedUserId && !cancelled) {
          source.setCurrentUser(savedUserId);
          const p = await source.getProfileById(savedUserId);
          if (p) setUser({ id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl, provider: "local" });
          const sessions = await source.listSessions();
          if (!cancelled) setSession(sessions[0] ?? null);
        }
      } catch {
        /* corrupt state = signed out */
      }

      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const register = useCallback<SessionState["register"]>(async (input) => {
    try {
      const source = getDataSource();
      const res = await source.register(input);
      const p = await source.getProfileById(res.user.id);
      setUser(p ? { id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl, provider: "local" } : null);
      setSession(res.session);
      return null;
    } catch (e) {
      return { code: e instanceof Error ? e.message : "register_failed" };
    }
  }, []);

  const login = useCallback<SessionState["login"]>(async (identifier, password) => {
    try {
      const source = getDataSource();
      const res = await source.login(identifier, password);
      const p = await source.getProfileById(res.user.id);
      setUser(p ? { id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl, provider: "local" } : null);
      setSession(res.session);
      return null;
    } catch (e) {
      return { code: e instanceof Error ? e.message : "login_failed" };
    }
  }, []);

  const signIn = useCallback((provider: string) => {
    // The gate's demo button: create-or-sign-in the seeded local account.
    void (async () => {
      const source = getDataSource();
      await source.init();
      const fallback: SessionUser = { id: "u_you", username: "you", displayName: "You", avatarUrl: "/default-avatar.svg", provider };
      try {
        const res = await source.login("you", DEMO_GATE_PASSWORD);
        const p = await source.getProfileById(res.user.id);
        setUser(p ? { id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl, provider } : fallback);
        setSession(res.session);
      } catch {
        source.setCurrentUser(fallback.id);
        setUser(fallback);
      }
    })();
  }, []);

  const signOut = useCallback(() => {
    void getDataSource().logout(session?.id).catch(() => undefined);
    setUser(null);
    setSession(null);
  }, [session]);

  /* The verify banner lives at the shell level, so it needs to notice the
     flag flip when the link is opened on /mail. Data mutations already bump
     the cross-tab rev; this polls the source directly for the quieter case of
     verifying without any other write. */
  const [verifiedTick, setVerifiedTick] = useState(0);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const t = setInterval(() => {
      if (alive && !isCurrentUserVerified()) void refreshCurrentUserFlag().then(() => setVerifiedTick((n) => n + 1));
    }, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [user]);
  const verified = isCurrentUserVerified();

  const refreshUser = useCallback(async () => {
    const source = getDataSource();
    const savedUserId = readSavedUserId();
    if (!savedUserId) return;
    const p = await source.getProfileById(savedUserId);
    if (p) setUser({ id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl, provider: "local" });
  }, []);

  return (
    <SessionContext.Provider value={{ user, loading, session, verified, verifiedTick, signIn, register, login, signOut, refreshUser }}>
      {children}
    </SessionContext.Provider>
  );
}

/* Matches schema.DEMO_PASSWORD; kept literal here because importing schema
   into a client component pulls the seed data along with it. */
const DEMO_GATE_PASSWORD = "tirbeo-demo";
