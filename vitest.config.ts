import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { emulateReducedMotion, emulateSafeArea, parkPointer } from './tests/visual/commands';
import { DEFAULT_THRESHOLD, VISUAL_ENGINES, type VisualEngine } from './tests/visual/parameters';

const rootDir = dirname(fileURLToPath(import.meta.url));

// The browser engines every story's interaction and axe run in, and every
// story is captured in.
const STORY_ENGINES = VISUAL_ENGINES;

// The page every capture is taken on: exactly the base screen. Vitest scales
// its test iframe down to fit a smaller page, which would shrink every
// capture (Playwright's default page is 1280×720).
const CAPTURE_PAGE = { viewport: { width: 1200, height: 900 } };

/**
 * The visual project's browser in one engine. Chromium is the full browser,
 * not the headless shell Playwright picks for headless by default: it renders
 * like the browser people use. WebKit and Firefox have only one build each.
 */
function captureEngine(browser: VisualEngine) {
  return {
    browser,
    provider: playwright({
      ...(browser === 'chromium' ? { launchOptions: { channel: 'chromium' } } : {}),
      contextOptions: CAPTURE_PAGE,
    }),
    // One stories file at a time, except in WebKit. Firefox's pages share
    // one window: a file beside another lost the focus or kept a stale hover
    // mid-capture. In Chromium, a capture taken while another file rendered
    // beside it came out with the edges of text and borders anti-aliased a
    // shade differently (SidePanel › LowWindowInline, 6 of 14 full runs; 0 of
    // 6 with one file at a time).
    ...(browser === 'webkit' ? {} : { fileParallelism: false }),
  };
}

// How different a capture may be from its reference. References are taken in
// one pinned container, where the same story renders the same pixels on every
// run, so the comparison can be strict:
//   • threshold — how far apart two colours may be (pixelmatch's YIQ distance,
//     0–1) before a pixel counts as different. One step of a Pharos colour
//     ramp is at least 0.012 apart (neutral-50 → neutral-100, the closest
//     pair) and primary-600 → primary-700 is 0.081, under Vitest's default of
//     0.1, which is why the default let that change through. 0.01 sees every
//     one-step token change.
//   • pixelmatch still ignores anti-aliased edge pixels (`includeAA: false`,
//     its default), so a sub-pixel shift of a glyph edge is not a failure.
//   • allowedMismatchedPixels: 0 — any pixel beyond the threshold fails.
// A story can set its own threshold (`parameters.visual.threshold`), which the
// capture hook passes over this one.
const VISUAL_COMPARATOR = {
  threshold: DEFAULT_THRESHOLD,
  includeAA: false,
  allowedMismatchedPixels: 0,
};

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [react()],
        test: {
          name: 'unit',
          include: [
            'tests/**/*.test.ts',
            'tests/**/*.test.tsx',
            'src/**/*.test.ts',
            'src/**/*.test.tsx',
          ],
          globals: false,
          environment: 'jsdom',
          setupFiles: ['./tests/setup.ts'],
        },
      },
      {
        plugins: [storybookTest({ configDir: join(rootDir, '.storybook') })],
        test: {
          name: 'storybook',
          // Every story's `play` and axe run in the three browser engines
          // people use: Chromium (Chrome, Edge, Chrome on Android), WebKit
          // (Safari, and every browser on iOS) and Gecko (Firefox). Each
          // engine is its own project — `storybook (chromium)`,
          // `storybook (webkit)`, `storybook (firefox)` — and its own CI
          // check, so a change that breaks one engine fails only that one.
          // They run in the pinned Playwright container, which carries the
          // three engines of the version pnpm-lock.yaml installs
          // (scripts/story-tests.sh, `pnpm test:storybook`).
          browser: {
            enabled: true,
            provider: playwright({}),
            headless: true,
            instances: STORY_ENGINES.map(function storyEngine(browser) {
              return { browser };
            }),
          },
          // No setupFiles: since Storybook 10.3 addon-vitest applies the
          // preview.ts annotations (token CSS, font loaders, a11y config)
          // automatically. A manual setProjectAnnotations here would only
          // conflict with that.
        },
      },
      {
        plugins: [storybookTest({ configDir: join(rootDir, '.storybook') })],
        test: {
          name: 'visual',
          setupFiles: './tests/visual/capture-stories.ts',
          // axe already runs in the `storybook` project; here it would only
          // double the time of every story.
          provide: { 'storybook/test-provided': { a11y: false } },
          browser: {
            enabled: true,
            // Every story is captured in the three engines, each compared
            // with its own references (`…__<engine>.png`): `visual
            // (chromium)`, `visual (webkit)`, `visual (firefox)`, each its own
            // CI check. The provider here only names the kind; each engine
            // brings its own (captureEngine).
            provider: playwright({ contextOptions: CAPTURE_PAGE }),
            headless: true,
            instances: VISUAL_ENGINES.map(captureEngine),
            // For the modes that capture with reduced motion, or with the
            // areas a phone's system takes from the screen (Chromium only).
            commands: { emulateReducedMotion, emulateSafeArea, parkPointer },
            expect: {
              toMatchScreenshot: {
                comparatorName: 'pixelmatch',
                comparatorOptions: VISUAL_COMPARATOR,
                resolveScreenshotPath: function referencePath({ arg, ext, root }) {
                  return `${root}/tests/visual/references/${arg}${ext}`;
                },
                // The captures of a failed comparison (`<reference>-actual`,
                // `-diff`, and `-reference` for a missing reference), flat and
                // named after the reference, where tests/visual/reporter.ts
                // collects them for the check's artifact.
                resolveDiffPath: function capturePath({ arg, ext, root, attachmentsDir }) {
                  return `${root}/${attachmentsDir}/visual/${arg}${ext}`;
                },
              },
            },
          },
        },
      },
    ],
  },
});
