// Commands the capture hook (tests/visual/capture-stories.ts, in the test
// page) runs on the Playwright side, registered in vitest.config.ts. The test
// page cannot change what the browser reports about the person's preferences;
// Playwright can, for the whole page and the test iframe in it.
import type { CDPSession, Page } from 'playwright';
import type { BrowserCommand } from 'vitest/node';
import type { SafeArea } from './parameters';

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

/**
 * Rests the pointer on the bottom-left corner of the page, where no story's
 * control sits: the corner of the page itself, or of a backdrop or a panel
 * that covers it. Inside the page, not off it: Firefox, measured in the
 * pinned container, keeps an element hovered after the pointer moves off the
 * page, and hovers what is rendered later where the pointer last was.
 */
export const parkPointer: BrowserCommand<[]> = async function park(context) {
  if (context.provider.name !== 'playwright') {
    throw new Error(`parkPointer needs the playwright provider, not ${context.provider.name}.`);
  }
  const { page } = context;
  const height = page.viewportSize()?.height;
  if (height === undefined) throw new Error('parkPointer needs a page with a fixed viewport.');
  await page.mouse.move(0, height - 1);
};

/**
 * One DevTools session per page: an override lasts as long as the session that
 * set it, so the session is kept rather than opened for each command.
 */
const sessions = new WeakMap<Page, CDPSession>();

/**
 * Makes `env(safe-area-inset-*)` report the given areas — what an iPhone's
 * island and home bar take from an app that fills the screen — or 0 on every
 * edge (`null`), what a browser on a desktop reports. Chromium applies it to
 * the test iframe too. Only Chromium has the DevTools override it uses, so
 * the capture hook never asks for it elsewhere (`modeRunsIn`, parameters.ts).
 */
export const emulateSafeArea: BrowserCommand<[safeArea: SafeArea | null]> = async function emulate(
  context,
  safeArea,
) {
  if (context.provider.name !== 'playwright') {
    throw new Error(`emulateSafeArea needs the playwright provider, not ${context.provider.name}.`);
  }
  const { page } = context;
  const engine = page.context().browser()?.browserType().name();
  if (engine !== 'chromium') {
    throw new Error(
      `emulateSafeArea needs Chromium's DevTools, and this is ${engine ?? 'unknown'}.`,
    );
  }
  let session = sessions.get(page);
  if (session === undefined) {
    session = await page.context().newCDPSession(page);
    sessions.set(page, session);
  }
  await session.send('Emulation.setSafeAreaInsetsOverride', {
    insets: safeArea ?? { top: 0, right: 0, bottom: 0, left: 0 },
  });
};
