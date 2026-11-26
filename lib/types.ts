export type SocialUser = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  bio: string;
  location?: string;
  website?: string;
  joined: string;
  verified?: boolean;
  org?: boolean;
  followers: number;
  following: number;
};

export type Post = {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
  likes: number;
  reposts: number;
  replies: number;
  views: number;
  images?: string[];
  replyTo?: string;
};

export type NotificationType = "like" | "repost" | "follow" | "reply" | "mention";

export type SocialNotification = {
  id: string;
  type: NotificationType;
  actorId: string;
  postId?: string;
  createdAt: number;
  read: boolean;
};

export type Trend = {
  id: string;
  topic: string;
  category: string;
  posts: number;
};

export type NewsItem = {
  id: string;
  title: string;
  meta: string;
  avatarIds: string[];
  query: string;
};

export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
  at: number;
};

export type Conversation = {
  id: string;
  userId: string;
  messages: ChatMessage[];
};
