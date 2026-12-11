import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { settle } from './low-window';

// A layer's padding is public (`--pharos-dialog-padding-inline` / `-block`,
// and the same for AlertDialog, Sheet and SidePanel): the report gives its
// dialog and its panel 16 px of room on a phone, and the recording none at
// all (src/styles.css). Whatever the padding, the pinned header and footer and
// the edge shadows span exactly the panel's width, so the panel has nothing to
// scroll sideways: not with a finger, not by script.
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };
// The narrowest a page must reflow to (WCAG 1.4.10).
const NARROWEST_PHONE = { width: 320, height: 640 };

async function openReport(page: Page) {
  await signIn(page);
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Assessment report' })).toBeVisible();
}

async function openDialog(page: Page, trigger: string, name: string): Promise<Locator> {
  await page.getByRole('button', { name: trigger }).click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await settle(dialog);
  return dialog;
}

interface Geometry {
  padding: { left: number; right: number; top: number };
  scrollWidth: number;
  clientWidth: number;
  scrolledSideways: number;
  /** Each part that reaches the sides, and how far its sides are from the panel's. */
  parts: { name: string; left: number; right: number }[];
}

/** Measures the panel (the element that scrolls) and the parts that reach its sides. */
function measure(panel: Locator): Promise<Geometry> {
  return panel.evaluate(function measurePanel(node) {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const left = box.left + node.clientLeft;
    const right = left + node.clientWidth;
    node.scrollBy({ left: node.clientWidth, behavior: 'instant' });
    const scrolledSideways = node.scrollLeft;
    node.scrollLeft = 0;
    const header = node.querySelector('[data-pharos-slot$="-header"]');
    const parts = Array.from(
      node.querySelectorAll<HTMLElement>(
        ':scope > [data-pharos-slot="scroll-edge-shadow"], [data-pharos-slot$="-header"], [data-pharos-slot$="-footer"]',
      ),
      function sidesOf(part) {
        const partBox = part.getBoundingClientRect();
        return {
          name: `${part.dataset.pharosSlot} ${part.dataset.pharosEdge ?? ''}`.trim(),
          left: partBox.left - left,
          right: partBox.right - right,
        };
      },
    );
    return {
      padding: {
        left: parseFloat(style.paddingLeft),
        right: parseFloat(style.paddingRight),
        top: header === null ? 0 : parseFloat(getComputedStyle(header).paddingTop),
      },
      scrollWidth: node.scrollWidth,
      clientWidth: node.clientWidth,
      scrolledSideways,
      parts,
    };
  });
}

async function expectPaddingWithoutScrollingSideways(panel: Locator, padding: number) {
  const geometry = await measure(panel);
  expect(geometry.padding).toEqual({ left: padding, right: padding, top: padding });
  expect(geometry.scrollWidth, 'nothing in the panel is wider than it').toBe(geometry.clientWidth);
  expect(geometry.scrolledSideways, 'the panel does not scroll sideways').toBe(0);
  expect(geometry.parts.map((part) => part.name).sort()).toEqual(
    expect.arrayContaining(['scroll-edge-shadow bottom', 'scroll-edge-shadow top']),
  );
  expect(geometry.parts).toHaveLength(4);
  for (const part of geometry.parts) {
    expect(Math.abs(part.left), `the left side of the ${part.name}`).toBeLessThan(0.5);
    expect(Math.abs(part.right), `the right side of the ${part.name}`).toBeLessThan(0.5);
  }
}

/** Scrolls the panel's body halfway, so content remains on both sides. */
async function scrollHalfway(panel: Locator) {
  await panel.evaluate(function toTheMiddle(node) {
    node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
  });
  await expect(panel).toHaveAttribute('data-pharos-overflow-top');
  await expect(panel).toHaveAttribute('data-pharos-overflow-bottom');
}

test.describe('A recording that paints itself to the edges (no padding)', () => {
  for (const [label, viewport] of [
    ['on a desktop', DESKTOP],
    ['on a phone', PHONE],
  ] as const) {
    test(`${label}, the player spans the panel and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openReport(page);
      const dialog = await openDialog(page, 'Watch the review', 'Quarterly review');
      await expectPaddingWithoutScrollingSideways(dialog, 0);

      const player = (await dialog.getByRole('img', { name: "The review's video" }).boundingBox())!;
      const box = (await dialog.boundingBox())!;
      expect(player.x).toBeCloseTo(box.x, 0);
      expect(player.x + player.width).toBeCloseTo(box.x + box.width, 0);

      // Scrolled, both shadows show, and still span exactly the panel.
      await scrollHalfway(dialog);
      await expectPaddingWithoutScrollingSideways(dialog, 0);
      for (const shadow of await dialog
        .locator(':scope > [data-pharos-slot="scroll-edge-shadow"]')
        .all()) {
        await expect(shadow).toHaveCSS('opacity', '1');
      }

      await page.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Watch the review' })).toBeFocused();
    });
  }
});

test.describe('A dialog with 16 px of room on a phone', () => {
  for (const [label, viewport] of [
    ['375 px wide', PHONE],
    ['320 px wide', NARROWEST_PHONE],
  ] as const) {
    test(`at ${label}, it fills the screen and does not scroll sideways`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openReport(page);
      const dialog = await openDialog(page, 'How it was scored', 'How it was scored');
      await expect(dialog).toHaveAttribute('data-pharos-mode', 'fullscreen');
      await expectPaddingWithoutScrollingSideways(dialog, 16);
    });
  }

  test('from the compact width up, it keeps Pharos’s 24 px', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openReport(page);
    const dialog = await openDialog(page, 'How it was scored', 'How it was scored');
    await expect(dialog).toHaveAttribute('data-pharos-mode', 'centered');
    await expectPaddingWithoutScrollingSideways(dialog, 24);
  });
});

test.describe('A side panel with 16 px of room on a phone', () => {
  test('as the modal Sheet, it does not scroll sideways', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openReport(page);
    await page.getByRole('button', { name: 'Add action' }).click();
    const panel = page.getByRole('dialog', { name: 'New action' });
    await expect(panel).toHaveAttribute('data-pharos-mode', 'modal');
    await settle(panel);
    await expectPaddingWithoutScrollingSideways(panel, 16);
  });

  test('inline beside the report, it keeps Pharos’s 24 px', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openReport(page);
    await page.getByRole('button', { name: 'Add action' }).click();
    const aside = page.getByRole('complementary', { name: 'New action' });
    await expect.poll(async () => (await aside.boundingBox())!.width).toBe(384);
    await expectPaddingWithoutScrollingSideways(
      aside.locator('[data-pharos-slot="side-panel-body"]'),
      24,
    );
  });
});
