import path from "node:path";
import { defineConfig } from "vitest/config";

/* Unit tests for the pure parts of the local store: feed rules, merges,
   migrations, media validation. No DOM, no IndexedDB — reducers and selects
   take plain Dataset snapshots. */
export default defineConfig({
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: { "@": path.dirname(new URL(import.meta.url).pathname) },
  },
});
