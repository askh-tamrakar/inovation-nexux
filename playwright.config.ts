import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  use: {
    baseURL: "http://127.0.0.1:4273",
    channel: process.env.BROWSER_CHANNEL || undefined,
  },
  webServer: [
    {
      command:
        "pnpm --filter public-web exec vite preview --port 4273 --host 127.0.0.1 --strictPort",
      url: "http://127.0.0.1:4273",
    },
    {
      command:
        "pnpm --filter admin-web exec vite preview --port 4274 --host 127.0.0.1 --strictPort",
      url: "http://127.0.0.1:4274",
    },
  ],
});
