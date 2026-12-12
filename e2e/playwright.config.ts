import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// The tests start the app themselves, on their own ports and with a database of their own.
const frontendPort = 5190;
const backendPort = 8790;
const dbDir = mkdtempSync(join(tmpdir(), "support-e2e-"));

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${frontendPort}`, channel: "chrome" },
  webServer: {
    command: "node ../scripts/dev.mjs",
    url: `http://localhost:${frontendPort}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      FRONTEND_PORT: String(frontendPort),
      BACKEND_PORT: String(backendPort),
      SUPPORT_DB: join(dbDir, "e2e.db"),
    },
  },
});
