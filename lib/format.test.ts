import { describe, expect, it } from "vitest";
import { compactCount, relativeTime } from "@/lib/format";

describe("compactCount", () => {
  it("passes small numbers through and compacts big ones", () => {
    expect(compactCount(0)).toBe("0");
    expect(compactCount(999)).toBe("999");
    expect(compactCount(1_000)).toBe("1.0k");
    expect(compactCount(12_345)).toBe("12k");
    expect(compactCount(2_500_000)).toBe("2.5m");
  });
});

describe("relativeTime", () => {
  const now = Date.now();
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it("buckets seconds/minutes/hours/days", () => {
    expect(relativeTime(ago(30_000))).toBe("just now");
    expect(relativeTime(ago(5 * 60_000))).toBe("5m");
    expect(relativeTime(ago(3 * 3_600_000))).toBe("3h");
    expect(relativeTime(ago(2 * 86_400_000))).toBe("2d");
  });

  it("falls back to an absolute date past a week", () => {
    const out = relativeTime(ago(10 * 86_400_000));
    expect(out).toMatch(/[A-Za-z]{3}\.? \d{1,2}/);
  });
});
