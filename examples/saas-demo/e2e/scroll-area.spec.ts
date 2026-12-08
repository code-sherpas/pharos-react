import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';

// The Dashboard's recent activity is a zone of fixed height whose content
// scrolls inside it (ScrollArea). Without trying, the person sees on which
// side content remains — a shadow on that edge — and the keyboard and screen
// readers reach it as a named region. Driven through the built package, so a
// token missing from pharos-tokens/css or a class missing from styles.css
// fails here.

function activityZone(page: Page): Locator {
  return page.getByRole('region', { name: 'Recent activity' });
}

/** The shadow on one edge of the zone, by its stable attributes. */
function shadowOf(zone: Locator, edge: 'top' | 'bottom'): Locator {
  return zone.locator(
    `xpath=following-sibling::*[@data-pharos-slot="scroll-area-shadow"][@data-pharos-edge="${edge}"]`,
  );
}

async function expectShadows(zone: Locator, expected: { top: boolean; bottom: boolean }) {
  await expect(shadowOf(zone, 'top')).toHaveCSS('opacity', expected.top ? '1' : '0');
  await expect(shadowOf(zone, 'bottom')).toHaveCSS('opacity', expected.bottom ? '1' : '0');
  if (expected.top) await expect(zone).toHaveAttribute('data-pharos-overflow-top', '');
  else await expect(zone).not.toHaveAttribute('data-pharos-overflow-top');
  if (expected.bottom) await expect(zone).toHaveAttribute('data-pharos-overflow-bottom', '');
  else await expect(zone).not.toHaveAttribute('data-pharos-overflow-bottom');
}

/** Presses Tab until the element has the focus, as a keyboard user gets there. */
async function tabTo(page: Page, target: Locator, maxPresses = 20) {
  for (let press = 0; press < maxPresses; press += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`Tab did not reach the element in ${maxPresses} presses.`);
}

test.describe('Recent activity, a zone that scrolls inside the Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('shows a shadow only on the edge past which entries remain', async ({ page }) => {
    const zone = activityZone(page);
    await expect(zone).toBeVisible();
    await expect(zone).toHaveAttribute('data-pharos-scrollable', '');
    // The shadow is the token's, resolved from the published CSS.
    await expect(shadowOf(zone, 'bottom')).not.toHaveCSS('box-shadow', 'none');
    await expectShadows(zone, { top: false, bottom: true });

    await zone.evaluate((element) => {
      element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
    });
    await expectShadows(zone, { top: true, bottom: true });

    await zone.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expectShadows(zone, { top: true, bottom: false });

    // The shadows let clicks through to the entries under them.
    await zone.getByRole('link', { name: 'Ada Lovelace' }).last().click();
    await expect(page.getByRole('heading', { name: 'Ada Lovelace' })).toBeVisible();
  });

  test('is reached with Tab and scrolled with the keys a reader expects', async ({ page }) => {
    const zone = activityZone(page);
    await tabTo(page, zone);
    await expect(zone).toBeFocused();
    await expect(zone).toHaveCSS('outline-style', 'solid');

    await page.keyboard.press('End');
    await expectShadows(zone, { top: true, bottom: false });

    await page.keyboard.press('Home');
    await expectShadows(zone, { top: false, bottom: true });

    await page.keyboard.press('PageDown');
    await expectShadows(zone, { top: true, bottom: true });

    await page.keyboard.press('PageUp');
    await expectShadows(zone, { top: false, bottom: true });

    await page.keyboard.press('ArrowDown');
    await expect.poll(() => zone.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expectShadows(zone, { top: true, bottom: true });
  });

  test('never leaves a focused entry under a shadow', async ({ page }) => {
    const zone = activityZone(page);
    const links = zone.getByRole('link');
    const count = await links.count();
    expect(count).toBeGreaterThan(6);
    const shadowSize = await zone.evaluate((element) =>
      parseFloat(getComputedStyle(element).scrollPaddingBottom),
    );
    expect(shadowSize).toBeGreaterThanOrEqual(9);

    await tabTo(page, zone);
    for (let index = 0; index < count; index += 1) {
      const link = links.nth(index);
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect
        .poll(
          async () => {
            const [zoneBox, linkBox] = await Promise.all([zone.boundingBox(), link.boundingBox()]);
            if (zoneBox === null || linkBox === null) return false;
            const top = zoneBox.y + (index === 0 ? 0 : shadowSize);
            const bottom = zoneBox.y + zoneBox.height - (index === count - 1 ? 0 : shadowSize);
            return linkBox.y >= top - 1 && linkBox.y + linkBox.height <= bottom + 1;
          },
          `entry ${index + 1} clear of the shadows`,
        )
        .toBe(true);
    }
  });

  test('stays a reachable region when its entries hold no links', async ({ page }) => {
    // A viewer may not open member pages: the names are text, so the zone
    // itself is the only stop the keyboard has inside it.
    await signIn(page, 'grace@nimbus.io');

    const zone = activityZone(page);
    await expect(zone.getByRole('link')).toHaveCount(0);
    await tabTo(page, zone);
    await page.keyboard.press('End');
    await expectShadows(zone, { top: true, bottom: false });
  });
});
