import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  retries: 0,
  workers: 2,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3010",
    channel: process.env.PW_CHANNEL ?? "chrome",
  },
  webServer: {
    command: "npm run start",
    url: "http://127.0.0.1:3010",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
