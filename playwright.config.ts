import { defineConfig } from "@playwright/test";
const baseURL = process.env.MIMIC_TEST_BASE_URL || "http://127.0.0.1:4317";
export default defineConfig({
  testDir: "./tests/browser",
  testIgnore: 'mobile-audio.spec.ts',
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    launchOptions: { channel: "msedge" },
    trace: "retain-on-failure",
  },
  reporter: [["list"]],
  webServer: process.env.MIMIC_TEST_BASE_URL
    ? undefined
    : {
        command: "npm run preview",
        url: "http://127.0.0.1:4317",
        reuseExistingServer: process.env.MIMIC_TEST_REUSE_SERVER === "1",
        timeout: 15000,
      },
});
