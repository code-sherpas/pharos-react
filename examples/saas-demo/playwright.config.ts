import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = !!process.env.CI;

/**
 * The five profiles every flow runs in: the three browser engines people use
 * on a desktop — Chromium (Chrome, Edge), WebKit (Safari) and Gecko
 * (Firefox) — and two phones emulated for real (size, touch, mobile
 * viewport, user agent): an iPhone in WebKit, the engine of every browser on
 * iOS, and an Android phone in Chromium. CI runs each one as its own check
 * (.github/workflows/ci.yml, job `consumer-e2e`) in the pinned container,
 * through scripts/consumer-e2e.sh; `pnpm test:e2e --project=<name>` runs one.
 * A flow skips a profile only when that profile cannot emulate what it needs:
 * today, the safe areas, which only Chromium can override (CDP).
 */
const PROFILES = [
  { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
  { name: 'desktop-safari', use: { ...devices['Desktop Safari'] } },
  { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'iphone', use: { ...devices['iPhone 15'] } },
  { name: 'android', use: { ...devices['Pixel 7'] } },
];

/**
 * Playwright drives the built SaaS demo. In CI the app is pre-built
 * (`vite build`) and served with `vite preview` — the same static bundle a
 * real deploy would serve, importing Pharos from `dist/`. Locally it falls
 * back to the dev server for a fast loop. Either way the lib must be built
 * first (`pnpm build` at the repo root) so the workspace `dist/` exists.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: PROFILES,
  webServer: {
    command: isCI ? 'pnpm preview' : 'pnpm dev',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
