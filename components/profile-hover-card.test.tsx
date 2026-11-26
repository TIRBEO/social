import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileHoverCard } from "./profile-hover-card";
import { useT } from "@/lib/i18n";

const fakeStore = {
  me: {
    id: "me",
    username: "me",
    displayName: "Me",
    avatarUrl: "https://example.com/me.png",
    avatarMediaId: null,
    followingIds: [],
    followerIds: [],
  },
  profilesById: {
    p1: {
      id: "p1",
      username: "you",
      displayName: "You",
      bio: "hello",
      avatarUrl: "https://example.com/av.png",
      avatarMediaId: null,
      followingIds: [],
      followerIds: [],
    },
  },
  toggleFollow: async () => {},
  source: null,
};

vi.mock("@/lib/i18n", () => ({
  useT: () => (key: string) => key,
}));

describe("ProfileHoverCard", () => {
  it("renders a profile name", () => {
    render(<ProfileHoverCard profileId="p1" />);
    expect(screen.getByText("You")).toBeInTheDocument();
  });
});
