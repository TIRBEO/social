import type {
  AdminStats,
  AppNotification,
  AuditEntry,
  AuthResult,
  ChatMessage,
  Comment,
  Community,
  FeedTab,
  FollowRequest,
  Id,
  MailItem,
  NewPostInput,
  Page,
  Post,
  Prefs,
  Profile,
  RegisterInput,
  Report,
  ReportReason,
  ReportTargetType,
  SearchResults,
  SessionRecord,
} from "./types";

/* Every read returns plain clones; every mutation is awaited so callers can
   optimistic-update and roll back on rejection. A future ApiDataSource
   implements this same contract against apps/api unchanged. */

export type { FeedTab, Page, AuthResult, RegisterInput, SearchResults, AdminStats } from "./types";

export interface DataSource {
  /* ── boot / identity ── */
  init(): Promise<void>;
  setCurrentUser(userId: Id): void;
  getSessionUser(): Promise<Profile>;
  /** Re-fires after any mutation in this tab or another. Mock source no-ops. */
  onChange(cb: () => void): () => void;

  /* ── auth (demo-grade, browser-local) ── */
  register(input: RegisterInput): Promise<AuthResult>;
  login(identifier: string, password: string): Promise<AuthResult>;
  logout(sessionId?: Id): Promise<void>;
  listSessions(): Promise<SessionRecord[]>;
  revokeSession(sessionId: Id): Promise<void>;
  requestEmailVerification(userId?: Id): Promise<void>;
  verifyEmail(token: string): Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; error?: string }>;
  changePassword(oldPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }>;
  changeEmail(newEmail: string, password: string): Promise<{ ok: boolean; error?: string }>;
  outbox(): Promise<MailItem[]>;
  markMailRead(id: Id): Promise<void>;

  /* ── profiles & graph ── */
  getProfileByUsername(username: string): Promise<Profile | null>;
  getProfileById(id: Id): Promise<Profile | null>;
  updateProfile(patch: Partial<Pick<Profile, "displayName" | "bio" | "location" | "website" | "avatarMediaId" | "isPrivate" | "replyPolicy" | "mentionPolicy" | "onboardedAt">>): Promise<Profile>;
  checkUsername(username: string): Promise<{ available: boolean }>;
  uploadMedia(blob: Blob): Promise<Id>;
  getMediaUrl(mediaId: Id): Promise<string>;
  listFollowers(userId: Id): Promise<Profile[]>;
  listFollowing(userId: Id): Promise<Profile[]>;
  toggleFollow(userId: Id): Promise<Profile>;
  sendFollowRequest(userId: Id): Promise<void>;
  cancelFollowRequest(userId: Id): Promise<void>;
  respondFollowRequest(fromId: Id, accept: boolean): Promise<void>;
  listIncomingRequests(): Promise<FollowRequest[]>;
  listOutgoingRequests(): Promise<FollowRequest[]>;
  block(userId: Id): Promise<void>;
  unblock(userId: Id): Promise<void>;
  mute(userId: Id): Promise<void>;
  unmute(userId: Id): Promise<void>;
  listBlocked(): Promise<Profile[]>;
  listMuted(): Promise<Profile[]>;
  report(input: { targetType: ReportTargetType; targetId: Id; reason: ReportReason; details?: string }): Promise<void>;

  /* ── content ── */
  listFeed(tab: FeedTab, cursor?: string, limit?: number): Promise<Page<Post>>;
  getPost(postId: Id): Promise<Post | null>;
  createPost(input: NewPostInput): Promise<Post>;
  editPost(postId: Id, text: string): Promise<Post>;
  deletePost(postId: Id): Promise<void>;
  repost(postId: Id, quoteText?: string): Promise<Post>;
  /** Live (non-deleted) repost id of `userId` for this post, or null. */
  hasRepostOf(postId: Id, userId?: Id): Promise<Id | null>;
  undoRepost(repostId: Id): Promise<void>;
  toggleLike(postId: Id): Promise<Post>;
  listComments(postId: Id): Promise<Comment[]>;
  addComment(postId: Id, text: string, parentId?: Id): Promise<Comment>;
  deleteComment(commentId: Id): Promise<void>;
  toggleCommentLike(commentId: Id): Promise<Comment>;
  editComment(commentId: Id, text: string): Promise<Comment>;
  toggleBookmark(postId: Id): Promise<boolean>;
  listBookmarks(): Promise<Post[]>;
  getProfilePosts(username: string): Promise<Post[]>;
  getProfileReplies(username: string): Promise<Post[]>;
  getProfileReposts(username: string): Promise<Post[]>;
  getProfileLikes(username: string): Promise<Post[]>;

  /* ── discovery ── */
  search(q: string): Promise<SearchResults>;
  trendingHashtags(limit?: number): Promise<{ tag: string; count: number }[]>;
  listSuggestions(): Promise<Profile[]>;

  /* ── V1.1: chats, communities, reels ── */
  listConversations(): Promise<{ peerId: Id; lastText: string; lastAt: string; unread: number }[]>;
  listMessages(peerId: Id): Promise<ChatMessage[]>;
  sendMessage(peerId: Id, text: string): Promise<ChatMessage>;
  markThreadRead(peerId: Id): Promise<void>;
  listCommunities(): Promise<(Community & { memberCount: number; joined: boolean })[]>;
  createCommunity(input: { name: string; about: string }): Promise<Community>;
  joinCommunity(id: Id): Promise<void>;
  leaveCommunity(id: Id): Promise<void>;
  listCommunityPosts(id: Id): Promise<Post[]>;
  /** Posts carrying media, newest first — the Reels stream (local blobs only). */
  listReels(cursor?: string, limit?: number): Promise<Page<Post>>;

  /* ── notifications & prefs ── */
  listNotifications(cursor?: string, limit?: number): Promise<Page<AppNotification>>;
  unreadCount(): Promise<number>;
  markNotificationRead(id: Id): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getPrefs(): Promise<Prefs>;
  setPrefs(patch: Partial<Prefs>): Promise<Prefs>;

  /* ── account lifecycle ── */
  deactivateAccount(): Promise<void>;
  reactivateAccount(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  exportData(): Promise<string>;

  /* ── admin (local moderation) ── */
  adminStats(): Promise<AdminStats>;
  adminListUsers(): Promise<(Profile & { email: string; verified: boolean; demo?: boolean; suspendedAt?: string })[]>;
  adminSuspendUser(userId: Id): Promise<void>;
  adminRestoreUser(userId: Id): Promise<void>;
  adminRemovePost(postId: Id, reason: string): Promise<void>;
  adminListReports(): Promise<Report[]>;
  adminResolveReport(reportId: Id, action: "actioned" | "dismissed"): Promise<void>;
  adminAuditLog(): Promise<AuditEntry[]>;
}
