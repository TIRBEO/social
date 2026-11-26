import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SuggestRail } from "./suggest-rail";
import { useT } from "@/lib/i18n";

const fakeStore = {
  suggestions: ["p1"],
  profilesById: {
    p1: {
      id: "p1",
      username: "you",
      displayName: "Me",
      avatarUrl: "https://example.com/avatar.png",
      avatarMediaId: null,
      followingIds: [],
      followerIds: [],
    },
  },
  me: {
    id: "me",
    username: "me",
    displayName: "Me",
    avatarUrl: "https://example.com/me.png",
    avatarMediaId: null,
    followingIds: [],
    followerIds: [],
  },
};

vi.mock("@/lib/i18n", () => ({
  useT: () => (key: string) => key,
}));

describe("SuggestRail", () => {
  it("renders a list of suggested profiles", () => {
    render(<SuggestRail />);
    expect(screen.getByText("you")).toBeInTheDocument();
    expect(screen.getByText("@you")).toBeInTheDocument();
  });
});
