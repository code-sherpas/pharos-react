// Commands the capture hook (tests/visual/capture-stories.ts, in the test
// page) runs on the Playwright side, registered in vitest.config.ts. The test
// page cannot change what the browser reports about the person's preferences;
// Playwright can, for the whole page and the test iframe in it.
import type { BrowserCommand } from 'vitest/node';

/**
 * Makes the browser report `prefers-reduced-motion: reduce` (`true`), or what
 * it reports by default (`false`).
 */
export const emulateReducedMotion: BrowserCommand<[reduce: boolean]> = async function emulate(
  context,
  reduce,
) {
  if (context.provider.name !== 'playwright') {
    throw new Error(
      `emulateReducedMotion needs the playwright provider, not ${context.provider.name}.`,
    );
  }
  await context.page.emulateMedia({ reducedMotion: reduce ? 'reduce' : null });
};
