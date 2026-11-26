"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getDataSource } from "@/lib/data";
import type { DataSource } from "@/lib/data/source";
import { isBareRepost } from "@/lib/data/local/select";
import { useSession } from "@/components/session-provider";
import type { Comment, FeedTab, Post, Profile } from "@/lib/data/types";

export type AppStore = {
  ready: boolean;
  me: Profile | null;
  tab: FeedTab;
  setTab: (t: FeedTab) => void;
  /* The active tab's page window: loaded items plus cursor pagination state.
     Repost rows live here even though they fold into their originals for
     display — the Undo affordance derives itself from them. */
  feed: Post[];
  nextCursor: string | undefined;
  loadingMore: boolean;
  feedError: string | null;
  loadMore: () => Promise<void>;
  profilesById: Record<string, Profile>;
  suggestions: Profile[];
  commentsByPost: Record<string, Comment[]>;
  source: DataSource;
  loadProfileByUsername: (username: string) => Promise<Profile | null>;
  loadComments: (postId: string) => Promise<void>;
  createPost: (text: string, mediaIds?: string[], visibility?: "public" | "followers", communityId?: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  addComment: (postId: string, text: string, parentId?: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  toggleFollow: (userId: string) => Promise<void>;
  repost: (postId: string, quoteText?: string) => Promise<void>;
  undoRepost: (repostId: string) => Promise<void>;
  editPost: (postId: string, text: string) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  refreshFeed: () => Promise<void>;
  commentsFor: (postId: string) => Comment[];
  commentsVersion: number;
};

const StoreContext = createContext<AppStore | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const store = useBuildStore();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): AppStore {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <DataProvider>");
  return ctx;
}

/* What a flat list should render: originals + quote-reposts only; a bare
   repost folds into its original's card (Undo state), never stacks a row. */
export function displayedFeed(items: Post[]): Post[] {
  return items.filter((p) => !isBareRepost(p));
}

const byNewest = (a: Post, b: Post) =>
  Date.parse(b.createdAt) - Date.parse(a.createdAt);

function useBuildStore(): AppStore {
  const source = useMemo(() => getDataSource(), []);
  const { user } = useSession();
  const userId = user?.id;
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Profile | null>(null);
  const [tab, setTab] = useState<FeedTab>("discover");
  const [posts, setPosts] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [suggestions, setSuggestions] = useState<Profile[]>([]);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  /* Bumped whenever a comment mutates anywhere: ReplyRow rows read like/edit
     state straight off the store's cached arrays, so they need a nudge. */
  const [commentsVersion, setCommentsVersion] = useState(0);
  const commentsCacheRef = useRef<Record<string, Comment[]>>({});
  commentsCacheRef.current = comments;
  const mounted = useRef(true);
  /* Reflected into async continuations so a stale response can't clobber a
     newer tab/user's page window. */
  const liveRef = useRef({ tab, userId });
  liveRef.current = { tab, userId };
  useEffect(() => {
    // StrictMode's dev double-mount runs cleanup once; re-arm or every
    // guarded setState below is dropped for the rest of the session.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const PAGE_SIZE = 20;

  /* First page for the active tab (or after any mutation elsewhere). */
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const { tab: t } = liveRef.current;
    async function load(id: string) {
      await source.init();
      source.setCurrentUser(id);
      const [page, sessionUser] = await Promise.all([
        source.listFeed(t, undefined, PAGE_SIZE),
        source.getSessionUser(),
      ]);
      if (cancelled || !mounted.current) return;
      const map: Record<string, Profile> = { [sessionUser.id]: sessionUser };
      setPosts(page.items);
      setNextCursor(page.nextCursor);
      setFeedError(null);
      setProfiles(map);
      setMe(sessionUser);
      setReady(true);
    }
    load(userId).catch((e) => {
      if (!cancelled && mounted.current) setFeedError(e instanceof Error ? e.message : "feed_load_failed");
    });
    return () => {
      cancelled = true;
    };
  }, [source, userId, tab]);

  /* Any mutation — this tab or another — re-reads the first page so every
     surface agrees without threading callbacks through every action. Loaded
     extra pages are dropped on refresh; infinite scroll re-walks them. */
  useEffect(() => {
    const off = source.onChange(() => {
      void (async () => {
        const t = liveRef.current.tab;
        try {
          const page = await source.listFeed(t, undefined, PAGE_SIZE);
          if (mounted.current && liveRef.current.tab === t) {
            setPosts(page.items);
            setNextCursor(page.nextCursor);
          }
          // Re-pull any thread this tab has open so likes/edits land.
          const ids = Object.keys(commentsCacheRef.current);
          if (ids.length > 0) {
            void Promise.all(ids.map(async (pid) => [pid, await source.listComments(pid)] as const)).then((pairs) => {
              if (!mounted.current) return;
              setComments(Object.fromEntries(pairs));
              setCommentsVersion((v) => v + 1);
            });
          }
        } catch {
          /* not signed in yet */
        }
      })();
    });
    return off;
  }, [source]);

  const loadMore = useCallback(async () => {
    const t = liveRef.current.tab;
    const id = liveRef.current.userId;
    if (!id || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await source.listFeed(t, nextCursor, PAGE_SIZE);
      if (!mounted.current || liveRef.current.tab !== t) return;
      setPosts((prev) => {
        const known = new Set(prev.map((p) => p.id));
        return [...prev, ...page.items.filter((p) => !known.has(p.id))];
      });
      setNextCursor(page.nextCursor);
      setFeedError(null);
    } catch (e) {
      if (mounted.current) setFeedError(e instanceof Error ? e.message : "feed_page_failed");
    } finally {
      if (mounted.current) setLoadingMore(false);
    }
  }, [source, nextCursor, loadingMore]);

  const rememberProfile = useCallback((profile: Profile) => {
    setProfiles((prev) => ({ ...prev, [profile.id]: profile }));
  }, []);

  const createPost = useCallback(
    async (text: string, mediaIds?: string[], visibility?: "public" | "followers", communityId?: string) => {
      const post = await source.createPost({ text, mediaIds, visibility, communityId: communityId ?? undefined });
      if (!mounted.current) return;
      setPosts((prev) => [...prev.filter((p) => p.id !== post.id), post]);
    },
    [source],
  );

  const toggleLike = useCallback(
    async (postId: string) => {
      const previous = posts;
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId || !me) return p;
          const liked = p.likeUserIds.includes(me.id);
          return {
            ...p,
            likeUserIds: liked
              ? p.likeUserIds.filter((id) => id !== me.id)
              : [...p.likeUserIds, me.id],
          };
        }),
      );
      try {
        const fresh = await source.toggleLike(postId);
        if (!mounted.current) return;
        setPosts((prev) =>
          [...prev.filter((p) => p.id !== postId), fresh].sort(byNewest),
        );
      } catch {
        setPosts(previous);
      }
    },
    [source, posts, me],
  );

  const addComment = useCallback(
    async (postId: string, text: string, parentId?: string) => {
      const comment = await source.addComment(postId, text, parentId);
      if (!mounted.current) return;
      setComments((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] ?? []), comment],
      }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, commentIds: [...p.commentIds, comment.id] } : p,
        ),
      );
    },
    [source],
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      await source.deleteComment(commentId);
      if (!mounted.current) return;
      setComments((prev) => {
        const next: Record<string, Comment[]> = {};
        for (const [pid, list] of Object.entries(prev)) next[pid] = list.filter((c) => c.id !== commentId);
        return next;
      });
    },
    [source],
  );

  const repost = useCallback(
    async (postId: string, quoteText?: string) => {
      const rp = await source.repost(postId, quoteText);
      if (!mounted.current) return;
      // Merge the repost row into the window directly — a refetch would race
      // with the onChange reload and could drop the row before PostCard reads it.
      setPosts((prev) => [...prev.filter((p) => p.id !== rp.id), rp].sort(byNewest));
    },
    [source],
  );

  const undoRepost = useCallback(
    async (repostId: string) => {
      await source.undoRepost(repostId);
      if (!mounted.current) return;
      // Keep the soft-deleted row in state: PostCard's Undo derivation skips
      // deletedAt rows, and removing it here can race the cross-tab fold back in.
      setPosts((prev) => prev.map((p) => (p.id === repostId ? { ...p, deletedAt: new Date().toISOString() } : p)));
    },
    [source],
  );

  const editPost = useCallback(
    async (postId: string, text: string) => {
      const fresh = await source.editPost(postId, text);
      if (!mounted.current) return;
      setPosts((prev) => prev.map((p) => (p.id === postId ? fresh : p)));
    },
    [source],
  );

  const deletePost = useCallback(
    async (postId: string) => {
      await source.deletePost(postId);
      if (!mounted.current) return;
      setPosts((prev) => prev.filter((p) => p.id !== postId && p.repostOfId !== postId && p.quotedPostId !== postId));
    },
    [source],
  );

  const refreshFeed = useCallback(async () => {
    const t = liveRef.current.tab;
    const page = await source.listFeed(t, undefined, PAGE_SIZE);
    if (!mounted.current || liveRef.current.tab !== t) return;
    setPosts(page.items);
    setNextCursor(page.nextCursor);
    setFeedError(null);
  }, [source]);

  const toggleFollow = useCallback(
    async (userId: string) => {
      const target = await source.toggleFollow(userId);
      if (!mounted.current) return;
      rememberProfile(target);
      const freshMe = await source.getSessionUser();
      if (!mounted.current) return;
      setMe(freshMe);
      rememberProfile(freshMe);
      setSuggestions((prev) =>
        freshMe.followingIds.includes(userId)
          ? prev.filter((p) => p.id !== userId)
          : prev,
      );
    },
    [source, rememberProfile],
  );

  const loadSuggestions = useCallback(async () => {
    if (suggestions.length > 0) return;
    const list = await source.listSuggestions();
    if (!mounted.current) return;
    setSuggestions(list);
    setProfiles((prev) => {
      const next = { ...prev };
      for (const p of list) next[p.id] = p;
      return next;
    });
  }, [source, suggestions.length]);

  useEffect(() => {
    if (ready) loadSuggestions();
  }, [ready, loadSuggestions]);

  const commentsFor = useCallback(
    (postId: string) => comments[postId] ?? [],
    [comments],
  );

  const loadProfileByUsername = useCallback(
    async (username: string): Promise<Profile | null> => {
      const cached = Object.values(profiles).find((p) => p.username === username);
      if (cached) return cached;
      const found = await source.getProfileByUsername(username);
      if (found && mounted.current) rememberProfile(found);
      return found;
    },
    [source, profiles, rememberProfile],
  );

  const ensureProfileLoaded = useCallback(
    async (id: string) => {
      if (profiles[id]) return;
      const p = await source.getProfileById(id);
      if (p && mounted.current) rememberProfile(p);
    },
    [source, profiles, rememberProfile],
  );

  useEffect(() => {
    for (const p of posts) ensureProfileLoaded(p.authorId);
  }, [posts, ensureProfileLoaded]);



  const loadComments = useCallback(
    async (postId: string) => {
      if (comments[postId]) return;
      const list = await source.listComments(postId);
      if (!mounted.current) return;
      setComments((prev) => ({ ...prev, [postId]: list }));
      for (const c of list) void ensureProfileLoaded(c.authorId);
    },
    [source, comments, ensureProfileLoaded],
  );


  return {
    ready,
    me,
    tab,
    setTab,
    feed: posts,
    nextCursor,
    loadingMore,
    feedError,
    loadMore,
    profilesById: profiles,
    suggestions,
    commentsByPost: comments,
    commentsVersion,
    source,
    loadProfileByUsername,
    loadComments,
    createPost,
    toggleLike,
    addComment,
    deleteComment,
    toggleFollow,
    repost,
    undoRepost,
    editPost,
    deletePost,
    refreshFeed,
    commentsFor,
  };
}
