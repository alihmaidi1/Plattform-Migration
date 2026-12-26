import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The tests of the layers start the real lint tools.
    testTimeout: 60_000,
  },
});
