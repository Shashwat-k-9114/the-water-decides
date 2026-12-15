import { defineConfig, devices } from "@playwright/test";
const chrome = process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {};
export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e.json" }]],
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3100", trace: "off", ...chrome },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...chrome } },
    { name: "mobile", use: { ...devices["Pixel 7"], ...chrome } },
  ],
});
