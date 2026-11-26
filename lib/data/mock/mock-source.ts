import type { Comment, FeedTab, NewPostInput, Post, Profile } from "../types";
import type { DataSource } from "../source";
import { CURRENT_USER_ID, SEED_COMMENTS, SEED_POSTS, SEED_PROFILES } from "./seed";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function delay(): Promise<void> {
  const ms = 120 + Math.random() * 230;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function uid(prefix: string): string {
  // Web Crypto, not Math.random — an optimistic id that later gets echoed
  // back to a server should not be reproducible from the moment it was made.
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * In-memory data store for the prototype. Module-level state so every
 * consumer shares one store and mutations survive navigation.
 */
export class MockDataSource implements DataSource {
  private profiles: Profile[] = clone(SEED_PROFILES);
  private posts: Post[] = clone(SEED_POSTS);
  private comments: Comment[] = clone(SEED_COMMENTS);
  private currentUserId = CURRENT_USER_ID;

  async init(): Promise<void> {}

  onChange(_cb: () => void): () => void {
    return () => {};
  }

  /* The pure demo is read-only beyond the original mock surface; everything
     newer than the prototype era no-ops or returns empties (with the same
     fake latency so skeletons still show). */
  private tick = delay;

  async register(): Promise<never> { throw new Error("mock_register_unsupported"); }
  async login(): Promise<never> { throw new Error("mock_login_unsupported"); }
  async logout(): Promise<void> { await this.tick(); }
  async listSessions() { await this.tick(); return []; }
  async revokeSession(): Promise<void> { await this.tick(); }
  async requestEmailVerification(): Promise<void> { await this.tick(); }
  async verifyEmail() { await this.tick(); return { ok: false, error: "mock_verify_unsupported" }; }
  async requestPasswordReset(): Promise<void> { await this.tick(); }
  async resetPassword() { await this.tick(); return { ok: false, error: "mock_reset_unsupported" }; }
  async changePassword() { await this.tick(); return { ok: false, error: "mock_change_password_unsupported" }; }
  async changeEmail() { await this.tick(); return { ok: false, error: "mock_change_email_unsupported" }; }
  async outbox() { await this.tick(); return []; }
  async markMailRead(): Promise<void> { await this.tick(); }
  async updateProfile(patch: Partial<Pick<Profile, "displayName" | "bio" | "location" | "website" | "avatarMediaId" | "isPrivate" | "replyPolicy" | "mentionPolicy">>): Promise<Profile> {
    await this.tick();
    const me = this.profileById(this.currentUserId);
    if (!me) throw new Error("seed is missing the current user");
    Object.assign(me, patch);
    return clone(me);
  }
  async checkUsername(username: string) { await this.tick(); return { available: !this.profiles.some((p) => p.username === username.toLowerCase()) }; }
  async uploadMedia(): Promise<string> { throw new Error("mock_media_unsupported"); }
  async getMediaUrl(): Promise<string> { throw new Error("mock_media_unsupported"); }
  async listFollowers(userId: string) { await this.tick(); const p = this.profileById(userId); return p ? clone(p.followerIds.flatMap((id) => this.profiles.filter((x) => x.id === id))) : []; }
  async listFollowing(userId: string) { await this.tick(); const p = this.profileById(userId); return p ? clone(p.followingIds.flatMap((id) => this.profiles.filter((x) => x.id === id))) : []; }
  async sendFollowRequest(): Promise<void> { await this.tick(); }
  async cancelFollowRequest(): Promise<void> { await this.tick(); }
  async respondFollowRequest(): Promise<void> { await this.tick(); }
  async listIncomingRequests() { await this.tick(); return []; }
  async listOutgoingRequests() { await this.tick(); return []; }
  async block(): Promise<void> { await this.tick(); }
  async unblock(): Promise<void> { await this.tick(); }
  async mute(): Promise<void> { await this.tick(); }
  async unmute(): Promise<void> { await this.tick(); }
  async listBlocked() { await this.tick(); return []; }
  async listMuted() { await this.tick(); return []; }
  async report(): Promise<void> { await this.tick(); }
  async editPost(postId: string, text: string): Promise<Post> { await this.tick(); const p = this.postById(postId); if (!p) throw new Error(`post not found: ${postId}`); p.text = text.trim(); p.editedAt = new Date().toISOString(); return clone(p); }
  async repost(): Promise<Post> { throw new Error("mock_repost_unsupported"); }
  async hasRepostOf(): Promise<string | null> { return null; }
  async undoRepost(): Promise<void> { await this.tick(); }
  async deleteComment(): Promise<void> { await this.tick(); }
  async toggleCommentLike(commentId: string): Promise<Comment> {
    await this.tick();
    const c = this.comments.find((x) => x.id === commentId);
    if (!c) throw new Error("not_found");
    return clone(c);
  }
  async editComment(commentId: string, text: string): Promise<Comment> {
    await this.tick();
    const c = this.comments.find((x) => x.id === commentId);
    if (!c) throw new Error("not_found");
    c.text = text.trim();
    return clone(c);
  }
  async toggleBookmark(): Promise<boolean> { await this.tick(); return false; }
  async listBookmarks(): Promise<Post[]> { await this.tick(); return []; }
  async getProfileReplies(): Promise<Post[]> { await this.tick(); return []; }
  async getProfileReposts(): Promise<Post[]> { await this.tick(); return []; }
  async getProfileLikes(): Promise<Post[]> { await this.tick(); return []; }
  async search(q: string) { await this.tick(); const term = q.toLowerCase(); return { people: clone(this.profiles.filter((p) => p.username.includes(term) || p.displayName.toLowerCase().includes(term))), posts: clone(this.posts.filter((p) => p.text.toLowerCase().includes(term))), hashtags: [] }; }
  async trendingHashtags() { await this.tick(); return []; }
  /* V1.1 surfaces are local-store features; the demo source declines them
     honestly instead of faking data. */
  async listConversations() { await this.tick(); return []; }
  async listMessages() { await this.tick(); return []; }
  async sendMessage(): Promise<never> { await this.tick(); throw new Error("mock_chats_unsupported"); }
  async markThreadRead(): Promise<void> { await this.tick(); }
  async listCommunities() { await this.tick(); return []; }
  async createCommunity(): Promise<never> { await this.tick(); throw new Error("mock_communities_unsupported"); }
  async joinCommunity(): Promise<void> { await this.tick(); throw new Error("mock_communities_unsupported"); }
  async leaveCommunity(): Promise<void> { await this.tick(); }
  async listCommunityPosts() { await this.tick(); return []; }
  async listReels(): Promise<{ items: Post[]; nextCursor?: string }> {
    await this.tick();
    const withMedia = this.posts.filter((p) => p.mediaIds.length > 0 || p.imageUrl);
    return { items: clone(withMedia), nextCursor: undefined };
  }

  async listNotifications() { await this.tick(); return { items: [] }; }
  async unreadCount() { await this.tick(); return 0; }
  async markNotificationRead(): Promise<void> { await this.tick(); }
  async markAllNotificationsRead(): Promise<void> { await this.tick(); }
  async getPrefs() { await this.tick(); return { notifyLikes: true, notifyComments: true, notifyReplies: true, notifyFollows: true, notifyReposts: true, notifyMentions: true }; }
  async setPrefs(prefs: Awaited<ReturnType<MockDataSource["getPrefs"]>>) { await this.tick(); return prefs; }
  async deactivateAccount(): Promise<void> { await this.tick(); }
  async reactivateAccount(): Promise<void> { await this.tick(); }
  async deleteAccount(): Promise<void> { await this.tick(); }
  async exportData() { await this.tick(); return "{}"; }
  async adminStats() { await this.tick(); return { totalUsers: this.profiles.length, activeUsers: this.profiles.length, postsCreated: this.posts.length, pendingReports: 0, suspendedAccounts: 0 }; }
  async adminListUsers() { await this.tick(); return clone(this.profiles).map((p) => ({ ...p, email: `${p.username}@tirbeo.app`, verified: true })); }
  async adminSuspendUser(): Promise<void> { await this.tick(); }
  async adminRestoreUser(): Promise<void> { await this.tick(); }
  async adminRemovePost(postId: string): Promise<void> { await this.tick(); this.posts = this.posts.filter((p) => p.id !== postId); }
  async adminListReports() { await this.tick(); return []; }
  async adminResolveReport(): Promise<void> { await this.tick(); }
  async adminAuditLog() { await this.tick(); return []; }

  setCurrentUser(userId: string) {
    this.currentUserId = userId;
  }

  private profileById(id: string): Profile | undefined {
    return this.profiles.find((p) => p.id === id);
  }

  private postById(id: string): Post | undefined {
    return this.posts.find((p) => p.id === id);
  }

  async listFeed(tab: FeedTab = "discover", cursor?: string, limit = 20): Promise<{ items: Post[]; nextCursor?: string }> {
    await delay();
    const sorted = [...this.posts].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const start = cursor ? sorted.findIndex((p) => p.id === cursor) + 1 : 0;
    const size = Math.max(1, Math.min(limit, 100));
    const items = sorted.slice(start, start + size);
    const next = start + items.length < sorted.length ? items[items.length - 1].id : undefined;
    return { items: clone(items), nextCursor: next };
  }

  async getProfileByUsername(username: string): Promise<Profile | null> {
    await delay();
    const found = this.profiles.find((p) => p.username === username);
    return found ? clone(found) : null;
  }

  async getProfileById(id: string): Promise<Profile | null> {
    await delay();
    const found = this.profileById(id);
    return found ? clone(found) : null;
  }

  async getProfilePosts(username: string): Promise<Post[]> {
    await delay();
    const profile = this.profiles.find((p) => p.username === username);
    if (!profile) return [];
    return clone(
      this.posts
        .filter((p) => p.authorId === profile.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    );
  }

  async createPost(input: NewPostInput): Promise<Post> {
    await delay();
    const post: Post = {
      id: uid("p"),
      authorId: this.currentUserId,
      text: input.text.trim(),
      imageUrl: input.imageUrl,
      mediaIds: input.mediaIds ?? [],
      visibility: "public",
      createdAt: new Date().toISOString(),
      likeUserIds: [],
      commentIds: [],
    };
    this.posts.push(post);
    return clone(post);
  }

  async deletePost(postId: string): Promise<void> {
    await delay();
    this.posts = this.posts.filter((p) => p.id !== postId);
    this.comments = this.comments.filter((c) => c.postId !== postId);
  }

  async toggleLike(postId: string): Promise<Post> {
    await delay();
    const post = this.postById(postId);
    if (!post) throw new Error(`post not found: ${postId}`);
    const i = post.likeUserIds.indexOf(this.currentUserId);
    if (i >= 0) post.likeUserIds.splice(i, 1);
    else post.likeUserIds.push(this.currentUserId);
    return clone(post);
  }

  async listComments(postId: string): Promise<Comment[]> {
    await delay();
    return clone(
      this.comments
        .filter((c) => c.postId === postId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    );
  }

  async getPost(postId: string): Promise<Post | null> {
    await delay();
    const found = this.postById(postId);
    return found ? clone(found) : null;
  }

  async addComment(postId: string, text: string): Promise<Comment> {
    await delay();
    const post = this.postById(postId);
    if (!post) throw new Error(`post not found: ${postId}`);
    const comment: Comment = {
      id: uid("c"),
      postId,
      authorId: this.currentUserId,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    this.comments.push(comment);
    post.commentIds.push(comment.id);
    return clone(comment);
  }

  async toggleFollow(userId: string): Promise<Profile> {
    await delay();
    const me = this.profileById(this.currentUserId);
    const target = this.profileById(userId);
    if (!me || !target) throw new Error(`profile not found: ${userId}`);
    const i = me.followingIds.indexOf(userId);
    if (i >= 0) {
      me.followingIds.splice(i, 1);
      const j = target.followerIds.indexOf(this.currentUserId);
      if (j >= 0) target.followerIds.splice(j, 1);
    } else {
      me.followingIds.push(userId);
      target.followerIds.push(this.currentUserId);
    }
    return clone(target);
  }

  async listSuggestions(): Promise<Profile[]> {
    await delay();
    const me = this.profileById(this.currentUserId);
    if (!me) return [];
    return clone(
      this.profiles.filter((p) => p.id !== me.id && !me.followingIds.includes(p.id)),
    );
  }

  async getSessionUser(): Promise<Profile> {
    await delay();
    const me = this.profileById(this.currentUserId);
    if (!me) throw new Error("seed is missing the current user");
    return clone(me);
  }
}
