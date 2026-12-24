import { test, expect, type Page } from '@playwright/test';
import { answerRequests, holdRequests, signIn } from './helpers';

/**
 * Following a task that takes a while: exporting the workspace from Settings
 * shows a Progress, part by part, with «Cancel» beside it. The demo backend
 * holds each part until the test answers it, so every step is looked at
 * without racing a timer.
 */
async function startTheExport(page: Page, { includeArchived = false } = {}) {
  await holdRequests(page);
  await signIn(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Export workspace' }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the workspace' });
  await expect(sheet).toBeVisible();
  if (includeArchived)
    await sheet.getByRole('checkbox', { name: 'Include archived projects' }).check();
  await sheet.getByRole('button', { name: 'Start the export' }).click();
  await expect(sheet).toHaveCount(0);
  const bar = page.getByRole('progressbar', { name: 'Exporting the workspace' });
  await expect(bar).toBeVisible();
  return bar;
}

/** Answers the part the demo backend is holding, once it is holding one. */
async function sendAPart(page: Page) {
  await expect
    .poll(function partsHeld() {
      return page.evaluate(function countHeld() {
        return (
          (window as Window & { demoRequests?: { waiting: unknown[] } }).demoRequests?.waiting
            .length ?? 0
        );
      });
    })
    .toBeGreaterThan(0);
  await answerRequests(page);
}

function announcer(page: Page) {
  return page
    .locator('[data-pharos-status]')
    .filter({ has: page.getByRole('progressbar', { name: 'Exporting the workspace' }) })
    .getByRole('status');
}

test.describe('Progress', () => {
  test('follows the export part by part, stalls without a connection, carries on, and completes', async ({
    page,
    context,
  }) => {
    const bar = await startTheExport(page);
    await expect(bar).toHaveAttribute('aria-valuetext', '0 MB of 48 MB');
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();

    await sendAPart(page);
    await expect(bar).toHaveAttribute('aria-valuetext', '8 MB of 48 MB');
    await expect(bar).toHaveAttribute('aria-valuenow', '8');
    // The value moving is not announced.
    await expect(announcer(page)).toHaveText('');

    await context.setOffline(true);
    const root = page.locator('[data-pharos-status]').filter({ has: bar });
    await expect(root).toHaveAttribute('data-pharos-status', 'stalled');
    await expect(bar).toHaveAccessibleDescription(
      'No connection. The export carries on by itself when it is back.',
    );
    await expect(announcer(page)).toHaveText(
      'Exporting the workspace No connection. The export carries on by itself when it is back.',
    );
    await expect(bar).toHaveAttribute('aria-valuetext', '8 MB of 48 MB');

    await context.setOffline(false);
    await expect(root).toHaveAttribute('data-pharos-status', 'progressing');
    await expect(announcer(page)).toHaveText('Exporting the workspace Connection back.');

    for (let part = 0; part < 5; part += 1) await sendAPart(page);
    await expect(root).toHaveAttribute('data-pharos-status', 'complete');
    await expect(bar).toHaveAttribute('aria-valuenow', '48');
    await expect(announcer(page)).toHaveText(
      'Exporting the workspace Export ready. We emailed you the link.',
    );
    await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  });

  test('cancelling it removes it and puts the focus back on Export workspace', async ({ page }) => {
    const bar = await startTheExport(page);
    await sendAPart(page);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(bar).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Export workspace' })).toBeFocused();
  });

  test('an export that fails says so, keeps where it stopped, and Retry starts it again', async ({
    page,
  }) => {
    const bar = await startTheExport(page, { includeArchived: true });
    const root = page.locator('[data-pharos-status]').filter({ has: bar });
    for (let part = 0; part < 4; part += 1) await sendAPart(page);
    await expect(root).toHaveAttribute('data-pharos-status', 'failed');
    await expect(bar).toHaveAttribute('aria-valuetext', '24 MB of 48 MB');
    await expect(announcer(page)).toHaveText(
      'Exporting the workspace The export failed. Nothing was sent.',
    );

    await root.getByRole('button', { name: 'Retry' }).click();
    await expect(root).toHaveAttribute('data-pharos-status', 'progressing');
    await expect(bar).toHaveAttribute('aria-valuetext', '0 MB of 48 MB');
    for (let part = 0; part < 6; part += 1) await sendAPart(page);
    await expect(root).toHaveAttribute('data-pharos-status', 'complete');
  });

  test('stays inside a 320 px wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const bar = await startTheExport(page);
    const root = page.locator('[data-pharos-status]').filter({ has: bar });
    const box = await root.boundingBox();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
    expect(
      await page.evaluate(function scrollsSideways() {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      }),
    ).toBe(false);
  });
});
