export type Id = string;

/* Keys like "u_a:u_b" encode a directed edge so a duplicate is impossible
   without scanning arrays. */
export type EdgeKey = `${string}:${string}`;

export type ReplyPolicy = "everyone" | "followers" | "mentioned";
export type MentionPolicy = "everyone" | "followers" | "nobody";

export type User = {
  id: Id;
  email: string;
  username: string;
  passHash: string;
  salt: string;
  verified: boolean;
  role: "user" | "admin";
  demo: boolean;
  deactivatedAt?: string;
  suspendedAt?: string;
};

export type Profile = {
  id: Id;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  /* Media ids point into the IndexedDB media store; avatarUrl stays for
     seeded/remote images and object-URL fallbacks. */
  avatarMediaId?: Id;
  location?: string;
  website?: string;
  joinedAt: string;
  isPrivate: boolean;
  replyPolicy: ReplyPolicy;
  mentionPolicy: MentionPolicy;
  followerIds: Id[];
  followingIds: Id[];
  /** Set once the first-run sheet was saved or skipped; null prompts it. */
  onboardedAt?: string | null;
};

export type PostVisibility = "public" | "followers";

export type Post = {
  id: Id;
  authorId: Id;
  text: string;
  imageUrl?: string;
  mediaIds: Id[];
  createdAt: string;
  editedAt?: string;
  deletedAt?: string;
  /** V1.1: community the post was shared to, if any. */
  communityId?: Id;
  visibility: PostVisibility;
  likeUserIds: Id[];
  commentIds: Id[];
  /* When set, this post is a repost (or quote-repost) of another. */
  repostOfId?: Id;
  quotedPostId?: Id;
  /* A reply-to-post (top-level thread continuation). */
  inReplyToId?: Id;
};

export type Comment = {
  id: Id;
  postId: Id;
  authorId: Id;
  text: string;
  createdAt: string;
  editedAt?: string;
  deletedAt?: string;
  parentId?: Id;
  /** V1.1 Comments v2: likes on comments (editedAt already exists above). */
  likeUserIds?: Id[];
};

export type FollowRequestStatus = "pending" | "approved" | "rejected";

export type FollowRequest = {
  key: EdgeKey;
  fromId: Id;
  toId: Id;
  status: FollowRequestStatus;
  at: string;
};

export type NotificationKind =
  | "follow"
  | "follow_request"
  | "follow_request_accepted"
  | "like"
  | "comment"
  | "reply"
  | "repost"
  | "mention";

export type AppNotification = {
  id: Id;
  /* Lamport clock at last write — cross-context merge order. */
  v?: number;
  kind: NotificationKind;
  actorId: Id;
  targetId: Id;
  postId?: Id;
  read: boolean;
  at: string;
};

export type ReportTargetType = "post" | "comment" | "account";
export type ReportReason =
  | "spam"
  | "harassment"
  | "hate_speech"
  | "impersonation"
  | "scam_fraud"
  | "threats"
  | "inappropriate"
  | "other";

export type Report = {
  id: Id;
  /* Lamport clock at last write — cross-context merge order. */
  v?: number;
  reporterId: Id;
  targetType: ReportTargetType;
  targetId: Id;
  reason: ReportReason;
  details?: string;
  status: "open" | "actioned" | "dismissed";
  at: string;
};

export type SessionRecord = {
  id: Id;
  /* Lamport clock at last write — cross-context merge order. */
  v?: number;
  userId: Id;
  token: string;
  label: string;
  createdAt: string;
  lastSeenAt: string;
};

export type AuditEntry = {
  id: Id;
  /* Lamport clock at last write — cross-context merge order. */
  v?: number;
  actorId: Id;
  action: string;
  detail: string;
  at: string;
};

export type MailItem = {
  id: Id;
  /* Lamport clock at last write — cross-context merge order. */
  v?: number;
  to: string;
  subject: string;
  body: string;
  link?: string;
  at: string;
  read: boolean;
};

export type Prefs = {
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyReplies: boolean;
  notifyFollows: boolean;
  notifyReposts: boolean;
  notifyMentions: boolean;
};

export type CurrentUser = Profile;

export type NewPostInput = {
  /** V1.1: post into a community you've joined. */
  communityId?: Id;
  text: string;
  imageUrl?: string;
  mediaIds?: Id[];
  visibility?: PostVisibility;
  inReplyToId?: Id;
};

/* ── DataSource vocabulary (lives here so types stay the single module) ── */

/* "foryou" is the legacy name of today's "discover" tab (public fresh
   content); kept in the union so stored datasets and older callers typecheck. */
export type FeedTab = "foryou" | "discover" | "following" | "liked" | "archive";

export type Page<T> = { items: T[]; nextCursor?: string };

export type AuthResult = { user: { id: Id; username: string; email: string }; session: SessionRecord };

export type RegisterInput = {
  email: string;
  username: string;
  displayName: string;
  password: string;
};

export type SearchResults = {
  people: Profile[];
  posts: Post[];
  hashtags: { tag: string; count: number }[];
};

export type AdminStats = {
  totalUsers: number;
  activeUsers: number;
  postsCreated: number;
  pendingReports: number;
  suspendedAccounts: number;
};


/* ── V1.1 surfaces: chats, communities, reels context ── */

export type ChatMessage = {
  id: Id;
  /* Conversations are keyed by the unordered pair of participants. */
  thread: EdgeKey;
  senderId: Id;
  text: string;
  at: string;
  readBy: Id[];
  v?: string;
};

export type Community = {
  id: Id;
  name: string;
  about: string;
  ownerId: Id;
  createdAt: string;
  avatarMediaId?: Id;
  v?: string;
};

/* Membership is an edge like follows: `${member}:${community}`. */
