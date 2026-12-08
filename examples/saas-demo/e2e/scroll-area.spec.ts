import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import {
  FOCUS_RING,
  MEASURED_SHADOW_BOTTOM,
  MEASURED_SHADOW_TOP,
  SHADOW_REACH,
} from './low-window';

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
    const clearOfTheShadow = await zone.evaluate((element) =>
      parseFloat(getComputedStyle(element).scrollPaddingBottom),
    );
    // The reach was measured with these shadows: another value needs measuring
    // again. Compared as the browser resolves them, since a build may minify
    // how the token is written (`rgb(0 0 0 / 0.16)` → `#00000029`).
    const shadows = await page.evaluate(
      function resolveEdgeShadows(measured) {
        function resolve(shadow: string) {
          const probe = document.createElement('div');
          probe.style.boxShadow = shadow;
          document.body.append(probe);
          const resolved = getComputedStyle(probe).boxShadow;
          probe.remove();
          return resolved;
        }
        return {
          tokens: [
            resolve('var(--pharos-shadow-scroll-edge-top)'),
            resolve('var(--pharos-shadow-scroll-edge-bottom)'),
          ],
          measured: measured.map(resolve),
        };
      },
      [MEASURED_SHADOW_TOP, MEASURED_SHADOW_BOTTOM],
    );
    expect(shadows.tokens).toEqual(shadows.measured);
    // The scroll padding keeps a focused entry and its ring past the shadow's reach.
    expect(clearOfTheShadow).toBeGreaterThanOrEqual(SHADOW_REACH + FOCUS_RING);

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
            const top = zoneBox.y + (index === 0 ? 0 : clearOfTheShadow);
            const bottom =
              zoneBox.y + zoneBox.height - (index === count - 1 ? 0 : clearOfTheShadow);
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

  test.describe('when activity arrives', () => {
    /** Sends an invite from the Dashboard, the action that adds an entry at the end. */
    async function sendInvite(page: Page, email: string) {
      await page.getByRole('button', { name: 'Invite teammate' }).click();
      const dialog = page.getByRole('dialog', { name: 'Invite teammate' });
      await dialog.getByLabel('Email').fill(email);
      await dialog.getByRole('button', { name: 'Send invite' }).click();
      await expect(dialog).toHaveCount(0);
      // Said where the person is looking: the entry may land out of view.
      await expect(page.getByText(`Invite sent to ${email}.`)).toBeVisible();
    }

    function scrolledBy(zone: Locator): Promise<number> {
      return zone.evaluate((element) => Math.round(element.scrollTop));
    }

    /** Whether the entry lies wholly below what the zone shows, or wholly within it. */
    async function whereIs(zone: Locator, entry: Locator): Promise<'below' | 'shown' | 'partly'> {
      const [zoneBox, entryBox] = await Promise.all([zone.boundingBox(), entry.boundingBox()]);
      if (zoneBox === null || entryBox === null)
        throw new Error('The zone or the entry is not laid out.');
      const zoneBottom = zoneBox.y + zoneBox.height;
      if (entryBox.y >= zoneBottom - 1) return 'below';
      if (entryBox.y >= zoneBox.y - 1 && entryBox.y + entryBox.height <= zoneBottom + 1) {
        return 'shown';
      }
      return 'partly';
    }

    test('shows the shadow below a person at the end, without moving them', async ({ page }) => {
      const zone = activityZone(page);
      await zone.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expectShadows(zone, { top: true, bottom: false });
      const atTheEnd = await scrolledBy(zone);

      await sendInvite(page, 'hedy@nimbus.io');

      const entry = zone.getByRole('listitem').last();
      await expect(entry).toHaveText('You invited hedy@nimbus.io as Editor');
      await expectShadows(zone, { top: true, bottom: true });
      expect(await scrolledBy(zone)).toBe(atTheEnd);
      // The new entry waits below what the person was reading.
      expect(await whereIs(zone, entry)).toBe('below');

      // Scrolling on reaches it, and the shadow below goes.
      await zone.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expectShadows(zone, { top: true, bottom: false });
      await expect.poll(() => whereIs(zone, entry)).toBe('shown');

      // What the person did is still there when they come back.
      await page.getByRole('button', { name: 'Team', exact: true }).click();
      await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
      await expect(activityZone(page).getByRole('listitem').last()).toHaveText(
        'You invited hedy@nimbus.io as Editor',
      );
    });

    test('keeps the shadow and the place of a person reading further up', async ({ page }) => {
      const zone = activityZone(page);
      await zone.evaluate((element) => {
        element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
      });
      await expectShadows(zone, { top: true, bottom: true });
      const furtherUp = await scrolledBy(zone);

      await sendInvite(page, 'hedy@nimbus.io');
      await sendInvite(page, 'barbara@nimbus.io');

      await expect(zone.getByRole('listitem').last()).toHaveText(
        'You invited barbara@nimbus.io as Editor',
      );
      await expectShadows(zone, { top: true, bottom: true });
      expect(await scrolledBy(zone)).toBe(furtherUp);
      await expect(zone).toHaveAttribute('tabindex', '0');
    });
  });
});
