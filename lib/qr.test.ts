import { describe, expect, it } from "vitest";
import { qrMatrix } from "./qr";

describe("qr (v1–v4, level L, mask 0)", () => {
  it("builds the right sizes per capacity step", () => {
    expect(qrMatrix("hi")?.length).toBe(21);            // v1: ≤17 bytes
    expect(qrMatrix("a".repeat(17))?.length).toBe(21);
    expect(qrMatrix("a".repeat(18))?.length).toBe(25);  // v2: ≤32
    expect(qrMatrix("a".repeat(60))?.length).toBe(33);  // v4: ≤78
  });

  it("refuses text beyond version 4", () => {
    expect(qrMatrix("x".repeat(90))).toBeNull();
  });

  it("draws the three finder eyes and the dark module", () => {
    const m = qrMatrix("HELLO WORLD")!;
    const n = m.length;
    const eye = (r: number, c: number) =>
      m[r][c] && m[r][c + 6] && m[r + 6][c] && m[r + 6][c + 6] && !m[r + 1][c + 1] && m[r + 2][c + 2];
    expect(eye(0, 0)).toBe(true);
    expect(eye(0, n - 7)).toBe(true);
    expect(eye(n - 7, 0)).toBe(true);
    expect(m[n - 8][8]).toBe(true); // always-dark module
  });

  it("keeps timing lanes alternating", () => {
    const m = qrMatrix("timing")!;
    for (let i = 8; i < m.length - 8; i++) {
      expect(m[6][i]).toBe(i % 2 === 0);
      expect(m[i][6]).toBe(i % 2 === 0);
    }
  });

  it("is deterministic for the same input", () => {
    expect(JSON.stringify(qrMatrix("same"))).toBe(JSON.stringify(qrMatrix("same")));
  });
});
