import { defineConfig, devices } from "@playwright/test";
import config from "./playwright.config";
export default defineConfig({
  ...config,
  testMatch: ["mobile-audio.spec.ts", "myinstants.spec.ts"],
  testIgnore: [],
  projects: [
    {
      name: "iPhone-WebKit",
      use: {
        ...devices["iPhone 13"],
        browserName: "webkit",
        launchOptions: {},
      },
    },
    {
      name: "Android-Chromium",
      use: {
        ...devices["Pixel 7"],
        browserName: "chromium",
        launchOptions: { channel: "msedge" },
      },
    },
  ],
});
