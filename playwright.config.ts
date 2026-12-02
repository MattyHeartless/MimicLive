import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4317",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    launchOptions: { channel: "msedge" },
    trace: "retain-on-failure",
  },
  reporter: [["list"]],
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:4317",
    reuseExistingServer: process.env.MIMIC_TEST_REUSE_SERVER === "1",
    timeout: 15000,
  },
});
