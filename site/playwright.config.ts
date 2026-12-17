import { defineConfig } from "@playwright/test";

/** Os testes rodam em modo demonstração (sem API), no Chrome instalado na máquina. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3480", channel: "chrome" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3480", reuseExistingServer: true, timeout: 120_000 },
});
