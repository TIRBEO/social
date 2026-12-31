/* Demo-grade password hashing. PBKDF2-SHA256 with a per-user salt keeps
   plaintext out of storage, but this runs in the browser against a local DB —
   it is NOT a security boundary and must never ship as real auth. A real
   deployment verifies Argon2id server-side (apps/api/features/auth/password.ts). */

import { pbkdf2Sha256 } from "./pbkdf2";

const ITERATIONS = 100_000;

function toHex(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  /* Web Crypto is missing outside secure contexts (plain HTTP on a LAN IP,
     e.g. testing on a phone), so fall back to the pure-JS PBKDF2 there. */
  const subtle = typeof crypto !== "undefined" ? crypto.subtle : undefined;
  if (!subtle) {
    return toHex(pbkdf2Sha256(enc.encode(password), salt, ITERATIONS));
  }
  const key = await subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return toHex(bits);
}

export async function verifyPassword(password: string, saltHex: string, expectedHex: string): Promise<boolean> {
  if (!saltHex || !expectedHex) return false;
  const got = await hashPassword(password, saltHex);
  // constant-ish compare; lengths match by construction
  if (got.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  return diff === 0;
}

export function randomToken(bytes = 24): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}
