import { defineConfig, devices } from "@playwright/test";

/**
 * Layout regression suite for the garage card rows.
 *
 * Runs against a deployed build, not a dev server: the thing that broke twice
 * was CSS ordering in the shipped bundle, which a local run can miss entirely.
 * Override the target with BASE_URL when testing a preview.
 */
const BASE = process.env.BASE_URL || "https://weedcommerce-kart.higgsfield.app";
const READY = "?unlock&cb=layout";

export default defineConfig({
  testDir: "./tests/layout",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: BASE,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "mobile-390", use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } },
      metadata: { expectedBasis: 132 } },
    { name: "tablet-820", use: { ...devices["iPad Mini"], viewport: { width: 820, height: 1180 } },
      metadata: { expectedBasis: 213 } },
    { name: "desktop-1920", use: { viewport: { width: 1920, height: 1080 } },
      metadata: { expectedBasis: 260 } },
  ],
});
