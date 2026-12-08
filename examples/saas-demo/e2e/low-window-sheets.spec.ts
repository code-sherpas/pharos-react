import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import {
  MIN_BODY,
  expectEdgeShadows,
  expectUnmoved,
  focusInView,
  goAroundAndCheckFocus,
  isOnTop,
  overflowOf,
  scrollPanelBy,
  settle,
  scrollUntil,
} from './low-window';

// In a low window — a phone turned sideways (844×390), a small laptop window
// (1038×485), 400 % zoom (320×256) — a Sheet taller than the window, opened
// from any of its four sides, keeps its header at the top and its footer at
// the bottom, in view, and only what lies between them scrolls. The same
// holds for a SidePanel in its modal form, below its breakpoint (64rem): at
// 1038×485 it is inline, which low-window-side-panel.spec.ts covers. A control the
// keyboard reaches is never covered by the pinned header or footer (WCAG
// 2.4.11). When they would leave the body less than 3rem (320×200 here),
// nothing is pinned and the whole panel scrolls, so every part of it stays
// reachable. While it scrolls, a shadow marks each side past which content
// remains, under the header or over the footer (or on the panel's own edge
// when nothing is pinned), and only that side. With room to spare the panel
// looks as it always did.
const LOW_WINDOWS = [
  { width: 844, height: 390 },
  { width: 1038, height: 485 },
  { width: 320, height: 256 },
];
const TALL = { width: 1280, height: 900 };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];
const SIDE_LABELS: Record<Side, string> = {
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
};
/** `breakpoint.panel`: from it up the SidePanel is inline. */
const PANEL_BREAKPOINT = 1024;

interface Layer {
  panel: Locator;
  header: Locator;
  footer: Locator;
  title: Locator;
  action: Locator;
}

async function openExport(page: Page, side: Side): Promise<Layer> {
  await signIn(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('radio', { name: SIDE_LABELS[side] }).click();
  await page.getByRole('button', { name: 'Export workspace' }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the workspace' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('data-pharos-side', side);
  await settle(sheet);
  return {
    panel: sheet,
    header: sheet.locator('[data-pharos-slot="sheet-header"]'),
    footer: sheet.locator('[data-pharos-slot="sheet-footer"]'),
    title: sheet.getByRole('heading', { name: 'Export the workspace' }),
    action: sheet.getByRole('button', { name: 'Start the export' }),
  };
}

async function openNewAction(page: Page): Promise<Layer> {
  await signIn(page);
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByRole('button', { name: 'Add action' }).click();
  const panel = page.getByRole('dialog', { name: 'New action' });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-pharos-mode', 'modal');
  await settle(panel);
  return {
    panel,
    header: panel.locator('[data-pharos-slot="side-panel-header"]'),
    footer: panel.locator('[data-pharos-slot="side-panel-footer"]'),
    title: panel.getByRole('heading', { name: 'New action' }),
    action: panel.getByRole('button', { name: 'Save action' }),
  };
}

/** Room the header and the footer leave the body, in CSS pixels. */
async function bodyRoom({ panel, header, footer }: Layer): Promise<number> {
  const shown = await panel.evaluate((node) => node.clientHeight);
  const headerHeight = await header.evaluate((node) => (node as HTMLElement).offsetHeight);
  const footerHeight = await footer.evaluate((node) => (node as HTMLElement).offsetHeight);
  return shown - headerHeight - footerHeight;
}

/**
 * Scrolls the panel with the wheel, as a person does, to the very end: the
 * header and the footer do not move, the title and the action stay on top,
 * and the end of the content is reachable right above the footer.
 */
async function scrollToTheEndKeepingEdges(page: Page, layer: Layer) {
  const { panel, header, footer, title, action } = layer;
  await expect(panel).toHaveAttribute('data-pharos-scrollable', '');
  await expect(panel).not.toHaveAttribute('data-pharos-unpinned');
  await expect(header).toHaveCSS('position', 'sticky');
  await expect(footer).toHaveCSS('position', 'sticky');

  const headerBefore = (await header.boundingBox())!;
  const footerBefore = (await footer.boundingBox())!;
  const overflow = await overflowOf(panel);
  expect(overflow).toBeGreaterThan(0);
  // From the start, more lies below: the shadow over the footer only.
  await scrollPanelBy(panel, -10_000);
  await expectEdgeShadows(panel, { top: false, bottom: true });
  await panel.hover();
  await scrollUntil(page, panel, overflow + 100, async function atTheEnd() {
    return (await panel.evaluate((node) => node.scrollTop)) >= overflow - 1;
  });

  await expectUnmoved(header, headerBefore, 'header');
  await expectUnmoved(footer, footerBefore, 'footer');
  // At the end, only what was read lies above: the shadow under the header only.
  await expectEdgeShadows(panel, { top: true, bottom: false });
  expect(await isOnTop(title)).toBe(true);
  expect(await isOnTop(action)).toBe(true);
  const lastBottom = await footer.evaluate(function bottomOfWhatPrecedes(node) {
    return node.previousElementSibling!.getBoundingClientRect().bottom;
  });
  expect(lastBottom).toBeLessThanOrEqual((await footer.boundingBox())!.y + 1);
  expect(lastBottom).toBeGreaterThan((await header.boundingBox())!.y);
}

/** Too low to pin them: the whole panel scrolls and every part is reachable. */
async function everyPartReachable(layer: Layer, parts: Locator[]) {
  const { panel, header, footer } = layer;
  await expect(panel).toHaveAttribute('data-pharos-unpinned', '');
  await expect(header).toHaveCSS('position', 'static');
  await expect(footer).toHaveCSS('position', 'static');
  for (const part of parts) {
    await part.scrollIntoViewIfNeeded();
    expect(await isOnTop(part)).toBe(true);
  }
}

for (const size of LOW_WINDOWS) {
  test.describe(`In a ${size.width}×${size.height} window`, () => {
    test.use({ viewport: size });

    for (const side of SIDES) {
      test(`a Sheet from the ${side} keeps its title and its action in view while its content scrolls`, async ({
        page,
      }) => {
        const layer = await openExport(page, side);
        // No taller than the window.
        const box = (await layer.panel.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(size.height + 1);
        // Pinned at every one of these sizes: at 320×256 the header and the
        // footer still leave the list more than 3rem. A header or footer that
        // grew would unpin them and fail here.
        await scrollToTheEndKeepingEdges(page, layer);
      });

      test(`a Sheet from the ${side}: the control with the focus is never covered`, async ({
        page,
      }) => {
        const { panel } = await openExport(page, side);
        // The focus starts on the checkbox at the end of the list, revealed.
        const archived = panel.getByRole('checkbox', { name: 'Include archived projects' });
        await expect(archived).toBeFocused();
        await expect.poll(() => focusInView(page)).toBe(true);
        // Back to the top, so the checkbox sits under the footer; Tab to
        // «Cancel» in the footer and Shift+Tab back: revealed clear of it.
        await scrollPanelBy(panel, -10_000);
        await page.keyboard.press('Tab');
        await expect(panel.getByRole('button', { name: 'Cancel' })).toBeFocused();
        await expect.poll(() => focusInView(page)).toBe(true);
        await page.keyboard.press('Shift+Tab');
        await expect(archived).toBeFocused();
        await expect.poll(() => focusInView(page)).toBe(true);
        await goAroundAndCheckFocus(page, 'Tab');
        await goAroundAndCheckFocus(page, 'Shift+Tab');
      });
    }

    if (size.width < PANEL_BREAKPOINT) {
      test('a SidePanel in its modal form keeps its title and its action in view while its form scrolls', async ({
        page,
      }) => {
        const layer = await openNewAction(page);
        await scrollToTheEndKeepingEdges(page, layer);
        // The action still works: the step lands in the coaching plan.
        await layer.panel.getByLabel('Action').fill('Write the onboarding guide');
        await layer.action.scrollIntoViewIfNeeded();
        await layer.action.click();
        await expect(layer.panel).toHaveCount(0);
        await expect(
          page.getByRole('list', { name: 'Coaching plan' }).getByText('Write the onboarding guide'),
        ).toBeVisible();
      });

      test('a SidePanel in its modal form: the control with the focus is never covered', async ({
        page,
      }) => {
        const { panel } = await openNewAction(page);
        await expect(panel.getByLabel('Action')).toBeFocused();
        await goAroundAndCheckFocus(page, 'Tab');
        await goAroundAndCheckFocus(page, 'Shift+Tab');
      });
    }
  });
}

// Lower still (320×200, beyond 400 % zoom): the header and the footer would
// leave the list less than 3rem, so nothing is pinned and the whole panel
// scrolls — on every side — and every part of it, and every control the
// keyboard reaches, is in view when it is reached.
test.describe('In a 320×200 window', () => {
  test.use({ viewport: { width: 320, height: 200 } });

  for (const side of SIDES) {
    test(`a Sheet from the ${side} scrolls as a whole and everything in it is reachable`, async ({
      page,
    }) => {
      const layer = await openExport(page, side);
      await expect(layer.panel).toHaveAttribute('data-pharos-scrollable', '');
      expect(await bodyRoom(layer)).toBeLessThan(MIN_BODY);
      // Nothing pinned: the shadow marks the panel's own edges, by side.
      await scrollPanelBy(layer.panel, -10_000);
      await expectEdgeShadows(layer.panel, { top: false, bottom: true });
      await scrollPanelBy(layer.panel, 40);
      await expectEdgeShadows(layer.panel, { top: true, bottom: true });
      await scrollPanelBy(layer.panel, 10_000);
      await expectEdgeShadows(layer.panel, { top: true, bottom: false });
      await everyPartReachable(layer, [
        layer.title,
        layer.panel.getByText('Every project, with its tasks and milestones'),
        layer.panel.getByRole('checkbox', { name: 'Include archived projects' }),
        layer.action,
      ]);
      await goAroundAndCheckFocus(page, 'Tab');
      await goAroundAndCheckFocus(page, 'Shift+Tab');
    });
  }
});

test.describe('In a tall window', () => {
  test.use({ viewport: TALL });

  // Nothing scrolls, so the Sheet looks as it always did: no shadow between
  // the pinned edges and the list, and starting the export works.
  for (const side of SIDES) {
    test(`a Sheet from the ${side} that fits looks as before`, async ({ page }) => {
      const { panel, header, footer, action } = await openExport(page, side);
      await expect(panel).not.toHaveAttribute('data-pharos-scrollable');
      expect(await overflowOf(panel)).toBeLessThanOrEqual(1);
      await expectEdgeShadows(panel, { top: false, bottom: false });
      await expect(header).toHaveCSS('border-bottom-width', '0px');
      await expect(footer).toHaveCSS('border-top-width', '0px');
      await action.click();
      await expect(panel).toHaveCount(0);
      await expect(page.getByText('Export started.')).toBeVisible();
    });
  }

  // The New project Sheet, short, in a tall window: the header took over the
  // panel's top padding, so it starts where the panel does, and there is no
  // shadow.
  test('the New project Sheet, which fits, looks as before', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'New project' }).click();
    const panel = page.getByRole('dialog', { name: 'New project' });
    await expect(panel).toBeVisible();
    await settle(panel);
    await expect(panel).not.toHaveAttribute('data-pharos-scrollable');
    const header = panel.locator('[data-pharos-slot="sheet-header"]');
    expect((await header.boundingBox())!.y).toBeCloseTo((await panel.boundingBox())!.y, 0);
    await expectEdgeShadows(panel, { top: false, bottom: false });
    await expect(header).toHaveCSS('border-bottom-width', '0px');
  });
});
