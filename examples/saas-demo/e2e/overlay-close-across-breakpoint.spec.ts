import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';

// An overlay closed while the window crosses the breakpoint that changes its
// form — a phone turned, a laptop window narrowed — finishes closing, and the
// page behind it can be used again. The Dialog changes between centered and
// full screen at `breakpoint.compact` (40rem); the SidePanel between inline
// and the modal Sheet at `breakpoint.panel` (64rem). The crossing happens
// during the closing motion, before it ends.
const ABOVE_COMPACT = { width: 700, height: 800 };
const BELOW_COMPACT = { width: 620, height: 800 };
const ABOVE_PANEL = { width: 1280, height: 800 };
const BELOW_PANEL = { width: 800, height: 900 };

async function openNewPillar(page: Page) {
  await signIn(page);
  await page.getByRole('button', { name: 'Taxonomy', exact: true }).click();
  await page.getByRole('button', { name: 'New pillar' }).click();
  const dialog = page.getByRole('dialog', { name: 'New pillar' });
  await expect(dialog).toBeVisible();
  await settle(dialog);
  return dialog;
}

/** The opening motion has ended: what follows is only the closing one. */
function settle(overlay: Locator) {
  return overlay.evaluate(function openingMotionEnded(node) {
    return Promise.all(node.getAnimations().map((animation) => animation.finished));
  });
}

/** The trigger answers a click: nothing left over the page takes it. */
async function expectPageUsable(page: Page, trigger: string) {
  await page.getByRole('button', { name: trigger }).click({ timeout: 2_000 });
}

test.describe('Dialog closed while the window crosses breakpoint.compact', () => {
  for (const [from, to] of [
    [ABOVE_COMPACT, BELOW_COMPACT],
    [BELOW_COMPACT, ABOVE_COMPACT],
  ] as const) {
    test(`from ${from.width} to ${to.width}px: it finishes closing and the page can be used`, async ({
      page,
    }) => {
      await page.setViewportSize(from);
      const dialog = await openNewPillar(page);

      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await page.setViewportSize(to);

      await expect(page.locator('[data-pharos-slot="dialog-content"]')).toHaveCount(0);
      await expect(page.locator('[data-ending-style]')).toHaveCount(0);
      await expectPageUsable(page, 'New pillar');
      await expect(page.getByRole('dialog', { name: 'New pillar' })).toBeVisible();
    });
  }
});

test.describe('SidePanel closed while the window crosses breakpoint.panel', () => {
  async function openAddAction(page: Page) {
    await signIn(page);
    await page.getByRole('button', { name: 'Report', exact: true }).click();
    await page.getByRole('button', { name: 'Add action' }).click();
    await expect(page.getByLabel('Action', { exact: true })).toBeFocused();
  }

  for (const [from, to] of [
    [BELOW_PANEL, ABOVE_PANEL],
    [ABOVE_PANEL, BELOW_PANEL],
  ] as const) {
    test(`from ${from.width} to ${to.width}px: it finishes closing and the page can be used`, async ({
      page,
    }) => {
      await page.setViewportSize(from);
      await openAddAction(page);
      await settle(page.locator('[data-pharos-slot="side-panel-content"]'));

      await page.keyboard.press('Escape');
      await page.setViewportSize(to);

      await expect(page.locator('[data-pharos-slot="side-panel-content"]')).toHaveCount(0);
      await expect(page.locator('[data-ending-style]')).toHaveCount(0);
      await expectPageUsable(page, 'Add action');
    });
  }
});
