import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pbkdf2Sha256 } from "./pbkdf2";

const enc = new TextEncoder();

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

describe("pbkdf2Sha256 fallback", () => {
  it("matches node crypto for the demo credentials", () => {
    const password = enc.encode("tirbeo-demo");
    const salt = Uint8Array.from(Buffer.from("00112233445566778899aabbccddeeff", "hex"));
    const expected = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
    expect(hex(pbkdf2Sha256(password, salt, 100_000))).toBe(expected.toString("hex"));
  });

  it("matches node crypto for a long password and short salt", () => {
    const password = enc.encode("correct horse battery staple ".repeat(4));
    const salt = enc.encode("salty");
    const expected = pbkdf2Sync(password, salt, 1_000, 32, "sha256");
    expect(hex(pbkdf2Sha256(password, salt, 1_000))).toBe(expected.toString("hex"));
  });
});
