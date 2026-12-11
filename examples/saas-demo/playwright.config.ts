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
 * A flow skips a profile only when that profile cannot emulate what it needs
 * (AGENTS.md, _Consumer harness_, lists each skip and why): the safe areas
 * outside Chromium, Safari's 200 % zoom on a phone, the mouse wheel on the
 * iPhone.
 */
const PROFILES = [
  { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
  { name: 'desktop-safari', use: { ...devices['Desktop Safari'] } },
  { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'iphone', use: { ...devices['iPhone 15'] } },
  { name: 'android', use: { ...devices['Pixel 7'] } },
];

/**
 * Playwright drives the built SaaS demo. scripts/consumer-e2e.sh — CI and
 * `pnpm test:e2e` — sets CI, builds the lib, installs the tarball `pnpm pack`
 * makes of it in a copy of this app outside the repository, builds the app
 * there (`vite build`) and has it served with `vite preview`: the same static
 * bundle a real deploy would serve, importing Pharos as npm would ship it.
 * Run directly without CI (`pnpm --filter @examples/saas-demo test:e2e`), it
 * falls back to the dev server for a fast loop, against the workspace's
 * dist/; the lib must then be built first (`pnpm build` at the repo root) and
 * the browsers installed on the host.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  // In CI a flow that fails is tried once more, so the report shows both
  // attempts — the failure with its message and trace, and the retry — but
  // a flow that passes only on that retry (flaky) still fails the check:
  // an intermittent failure is a failure to fix, not to hide (AGENTS.md,
  // _Consumer harness_).
  retries: isCI ? 1 : 0,
  failOnFlakyTests: isCI,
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
