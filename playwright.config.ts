import { defineConfig } from "@playwright/test";
import {
  REQUEST_TIMEOUT,
  BEARER_AUTH_STATE_PATH,
  PETSTORE_AUTH_STATE_PATH,
} from "./utils/env";

export default defineConfig({
  testDir: "./tests",
  timeout: REQUEST_TIMEOUT,
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  workers: process.env["CI"] ? 4 : undefined,

  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],

  projects: [
    {
      name: "reqres-tests",
      testDir: "./tests/reqres",
    },
    {
      name: "bearer-setup",
      testDir: "./fixtures/bearer",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "bearer-tests",
      testDir: "./tests/bearer",
      dependencies: ["bearer-setup"],
      use: {
        storageState: BEARER_AUTH_STATE_PATH,
      },
    },
    {
      name: "petstore-setup",
      testDir: "./fixtures/petstore",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "petstore-tests",
      testDir: "./tests/petstore",
      dependencies: ["petstore-setup"],
      use: {
        storageState: PETSTORE_AUTH_STATE_PATH,
      },
    },
  ],
});
