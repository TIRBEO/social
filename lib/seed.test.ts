import { describe, expect, it } from "vitest";
import {
  seedConversations,
  seedNotifications,
  seedPosts,
  seedUsers,
} from "./seed";

const userIds = new Set(seedUsers.map((user) => user.id));
const postIds = new Set(seedPosts.map((post) => post.id));

describe("seed data", () => {
  it("has unique ids", () => {
    expect(userIds.size).toBe(seedUsers.length);
    expect(postIds.size).toBe(seedPosts.length);
  });

  it("references existing authors and parents", () => {
    for (const post of seedPosts) {
      expect(userIds.has(post.authorId)).toBe(true);
      if (post.replyTo) expect(postIds.has(post.replyTo)).toBe(true);
    }
  });

  it("references existing actors and posts in notifications", () => {
    for (const notification of seedNotifications) {
      expect(userIds.has(notification.actorId)).toBe(true);
      if (notification.postId) expect(postIds.has(notification.postId)).toBe(true);
    }
  });

  it("references existing users in conversations", () => {
    for (const conversation of seedConversations) {
      expect(userIds.has(conversation.userId)).toBe(true);
    }
  });
});
