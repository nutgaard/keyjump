import { defineConfig } from "@playwright/test";

// Override with KEYJUMP_FIXTURE_PORT to run several checkouts side by side.
export const FIXTURE_PORT = Number(process.env.KEYJUMP_FIXTURE_PORT ?? 4317);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${FIXTURE_PORT}`,
  },
  webServer: {
    command: `bun e2e/serve-fixtures.ts ${FIXTURE_PORT}`,
    url: `http://localhost:${FIXTURE_PORT}/few-targets.html`,
    reuseExistingServer: !process.env.CI,
  },
});
