import { defineConfig } from "@playwright/test";
import e2eConfig from "./playwright.config.js";

export default defineConfig({
  ...e2eConfig,
  testDir: "./tour-capture",
  outputDir: "../test-results/tour-capture",
});
