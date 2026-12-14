import fs from "node:fs";
import { hashSync } from "@node-rs/argon2";
import { defineConfig } from "@playwright/test";

const PORT = 3200;
const E2E_PASSWORD = "e2e-test-password";
const DB = "data/e2e.db";

// Every run starts from an empty database.
for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(DB + suffix, { force: true });

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/sign-in`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      DATABASE_PATH: DB,
      APP_PASSWORD_HASH: Buffer.from(hashSync(E2E_PASSWORD)).toString("base64"),
      COOKIE_SECURE: "false",
    },
  },
});
