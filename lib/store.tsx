"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ME_ID,
  seedConversations,
  seedFollowing,
  seedNews,
  seedNotifications,
  seedPosts,
  seedTrends,
  seedUsers,
} from "./seed";
import type {
  Conversation,
  NewsItem,
  Post,
  SocialNotification,
  SocialUser,
  Trend,
} from "./types";

type Theme = "dark" | "light";

type Persisted = {
  posts: Post[];
  notifications: SocialNotification[];
  conversations: Conversation[];
  following: string[];
  liked: string[];
  reposted: string[];
  bookmarked: string[];
};

type SocialContextValue = Persisted & {
  users: SocialUser[];
  trends: Trend[];
  news: NewsItem[];
  me: SocialUser;
  theme: Theme;
  hydrated: boolean;
  unread: number;
  addPost: (text: string, images?: string[]) => string;
  addReply: (postId: string, text: string) => string;
  deletePost: (id: string) => void;
  toggleLike: (id: string) => void;
  toggleRepost: (id: string) => void;
  toggleBookmark: (id: string) => void;
  toggleFollow: (userId: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  sendMessage: (conversationId: string, text: string) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  reset: () => void;
};

const STORAGE_KEY = "tirbeo.x.data.v2";
const THEME_KEY = "tirbeo.x.theme";

const SocialContext = createContext<SocialContextValue | null>(null);

function initialData(): Persisted {
  return {
    posts: [...seedPosts],
    notifications: [...seedNotifications],
    conversations: seedConversations.map((c) => ({
      ...c,
      messages: [...c.messages],
    })),
    following: [...seedFollowing],
    liked: [],
    reposted: [],
    bookmarked: [],
  };
}

function uniqueStrings(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  return value.filter((item): item is string => typeof item === "string");
}

export function SocialProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Persisted>(initialData);
  const [theme, setThemeState] = useState<Theme>("dark");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Persisted>;
        setData({
          posts: Array.isArray(parsed.posts) ? parsed.posts : [...seedPosts],
          notifications: Array.isArray(parsed.notifications)
            ? parsed.notifications
            : [...seedNotifications],
          conversations: Array.isArray(parsed.conversations)
            ? parsed.conversations
            : initialData().conversations,
          following: uniqueStrings(parsed.following, seedFollowing),
          liked: uniqueStrings(parsed.liked, []),
          reposted: uniqueStrings(parsed.reposted, []),
          bookmarked: uniqueStrings(parsed.bookmarked, []),
        });
      }
      const storedTheme = window.localStorage.getItem(THEME_KEY);
      if (storedTheme === "light" || storedTheme === "dark") {
        setThemeState(storedTheme);
      }
    } catch {
      // Corrupt storage — keep the seeded demo data.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage can be unavailable in private mode.
    }
  }, [data, hydrated]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage failures.
    }
  }, [theme]);

  const addPost = useCallback((text: string, images?: string[]) => {
    const id = `p_${Date.now().toString(36)}${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const post: Post = {
      id,
      authorId: ME_ID,
      text,
      createdAt: Date.now(),
      likes: 0,
      reposts: 0,
      replies: 0,
      views: 1,
      ...(images && images.length > 0 ? { images } : {}),
    };
    setData((current) => ({ ...current, posts: [post, ...current.posts] }));
    return id;
  }, []);

  const addReply = useCallback((postId: string, text: string) => {
    const id = `p_${Date.now().toString(36)}${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const reply: Post = {
      id,
      authorId: ME_ID,
      text,
      createdAt: Date.now(),
      likes: 0,
      reposts: 0,
      replies: 0,
      views: 1,
      replyTo: postId,
    };
    setData((current) => ({
      ...current,
      posts: [
        reply,
        ...current.posts.map((post) =>
          post.id === postId ? { ...post, replies: post.replies + 1 } : post,
        ),
      ],
    }));
    return id;
  }, []);

  const deletePost = useCallback((id: string) => {
    setData((current) => ({
      ...current,
      posts: current.posts.filter(
        (post) => post.id !== id && post.replyTo !== id,
      ),
      notifications: current.notifications.filter(
        (notification) => notification.postId !== id,
      ),
      liked: current.liked.filter((postId) => postId !== id),
      reposted: current.reposted.filter((postId) => postId !== id),
      bookmarked: current.bookmarked.filter((postId) => postId !== id),
    }));
  }, []);

  const toggleInList = useCallback((key: "liked" | "reposted" | "bookmarked", id: string) => {
    setData((current) => {
      const list = current[key];
      return {
        ...current,
        [key]: list.includes(id)
          ? list.filter((item) => item !== id)
          : [...list, id],
      };
    });
  }, []);

  const toggleLike = useCallback(
    (id: string) => toggleInList("liked", id),
    [toggleInList],
  );
  const toggleRepost = useCallback(
    (id: string) => toggleInList("reposted", id),
    [toggleInList],
  );
  const toggleBookmark = useCallback(
    (id: string) => toggleInList("bookmarked", id),
    [toggleInList],
  );

  const toggleFollow = useCallback((userId: string) => {
    setData((current) => ({
      ...current,
      following: current.following.includes(userId)
        ? current.following.filter((item) => item !== userId)
        : [...current.following, userId],
    }));
  }, []);

  const markRead = useCallback((id: string) => {
    setData((current) => ({
      ...current,
      notifications: current.notifications.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification,
      ),
    }));
  }, []);

  const markAllRead = useCallback(() => {
    setData((current) => ({
      ...current,
      notifications: current.notifications.map((notification) => ({
        ...notification,
        read: true,
      })),
    }));
  }, []);

  const sendMessage = useCallback((conversationId: string, text: string) => {
    const message = {
      id: `m_${Date.now().toString(36)}`,
      from: "me" as const,
      text,
      at: Date.now(),
    };
    setData((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: [...conversation.messages, message],
            }
          : conversation,
      ),
    }));
  }, []);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((current) => (current === "dark" ? "light" : "dark")),
    [],
  );
  const reset = useCallback(() => setData(initialData()), []);

  const me = useMemo(
    () => seedUsers.find((user) => user.id === ME_ID) ?? seedUsers[0],
    [],
  );

  const unread = useMemo(
    () => data.notifications.filter((notification) => !notification.read).length,
    [data.notifications],
  );

  const value = useMemo<SocialContextValue>(
    () => ({
      ...data,
      users: seedUsers,
      trends: seedTrends,
      news: seedNews,
      me,
      theme,
      hydrated,
      unread,
      addPost,
      addReply,
      deletePost,
      toggleLike,
      toggleRepost,
      toggleBookmark,
      toggleFollow,
      markRead,
      markAllRead,
      sendMessage,
      setTheme,
      toggleTheme,
      reset,
    }),
    [
      data,
      theme,
      hydrated,
      unread,
      me,
      addPost,
      addReply,
      deletePost,
      toggleLike,
      toggleRepost,
      toggleBookmark,
      toggleFollow,
      markRead,
      markAllRead,
      sendMessage,
      setTheme,
      toggleTheme,
      reset,
    ],
  );

  return (
    <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
  );
}

export function useSocial(): SocialContextValue {
  const context = useContext(SocialContext);
  if (!context) {
    throw new Error("useSocial must be used inside SocialProvider");
  }
  return context;
}
