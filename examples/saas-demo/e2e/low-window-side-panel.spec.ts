import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import {
  CLEAR_OF_THE_SHADOW,
  MIN_BODY,
  afterTheFocusIsPlaced,
  expectEdgeShadows,
  expectUnmoved,
  focusInView,
  isOnTop,
  overflowOf,
  settle,
  scrollUntil,
} from './low-window';

// A SidePanel beside the content (inline, from its 64rem breakpoint up) in a
// low window — a small laptop window, 1038×485 — keeps its header at the top
// and its footer at the bottom, both in view under the app's top bar, and
// only the form between them scrolls. The report beside it scrolls the page
// on its own, and the panel stays in view while it does. A control the
// keyboard reaches is never covered by the pinned header or footer (WCAG
// 2.4.11). Crossing the breakpoint while it is open turns it into the modal
// Sheet, which keeps all this, and back. Lower still, when the header and the
// footer would leave the form less than 3rem, nothing is pinned and the whole
// body scrolls, so every part of it stays reachable. While it scrolls, a
// shadow marks each side past which content remains, under the header or
// over the footer, and only that side. With room to spare it looks as it
// always did.
const LOW = { width: 1038, height: 485 };
const PHONE_SIDEWAYS = { width: 844, height: 390 };
const TOO_LOW = { width: 1100, height: 240 };
const TALL = { width: 1280, height: 900 };

interface Panel {
  aside: Locator;
  body: Locator;
  header: Locator;
  footer: Locator;
  title: Locator;
  action: Locator;
}

function inlineParts(page: Page): Panel {
  const aside = page.getByRole('complementary', { name: 'New action' });
  return {
    aside,
    body: aside.locator('[data-pharos-slot="side-panel-body"]'),
    header: aside.locator('[data-pharos-slot="side-panel-header"]'),
    footer: aside.locator('[data-pharos-slot="side-panel-footer"]'),
    title: aside.getByRole('heading', { name: 'New action' }),
    action: aside.getByRole('button', { name: 'Save action' }),
  };
}

async function openNewAction(page: Page): Promise<Panel> {
  await signIn(page);
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByRole('button', { name: 'Add action' }).click();
  const panel = inlineParts(page);
  await expect(panel.aside).toHaveAttribute('data-pharos-mode', 'inline');
  // It grows from its first frame: wait for the growth to start, then to end.
  await expect(panel.aside).not.toHaveAttribute('data-starting-style');
  await settle(panel.aside);
  return panel;
}

/** The body's box lies wholly inside the viewport. */
async function bodyInViewport(page: Page, body: Locator) {
  const box = (await body.boundingBox())!;
  const viewport = page.viewportSize()!;
  // Subpixel layout: a body stuck to the top can sit a fraction above it.
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
}

/** Pinned: sticky edges, the title and the action on top. */
async function pinnedInView(page: Page, panel: Panel) {
  await expect(panel.body).toHaveAttribute('data-pharos-scrollable', '');
  await expect(panel.body).not.toHaveAttribute('data-pharos-unpinned');
  await expect(panel.header).toHaveCSS('position', 'sticky');
  await expect(panel.footer).toHaveCSS('position', 'sticky');
  await bodyInViewport(page, panel.body);
  expect(await isOnTop(panel.title)).toBe(true);
  expect(await isOnTop(panel.action)).toBe(true);
}

function scrollTopOf(element: Locator): Promise<number> {
  return element.evaluate((node) => node.scrollTop);
}

/** Scrolls the form so that the top half of `control` shows above the footer and the rest is under it. */
async function partlyUnderTheFooter(panel: Panel, control: Locator) {
  const footerTop = (await panel.footer.boundingBox())!.y;
  const box = (await control.boundingBox())!;
  const by = box.y + box.height / 2 - footerTop;
  await panel.body.evaluate(function scroll(node, distance) {
    node.scrollTop += distance;
  }, by);
  await expect
    .poll(async () => (await control.boundingBox())!.y + box.height / 2 - footerTop)
    .toBeCloseTo(0, 0);
}

/** How far the bottom of `control` is above the footer's top. */
async function gapAboveTheFooter(panel: Panel, control: Locator): Promise<number> {
  const footerTop = (await panel.footer.boundingBox())!.y;
  const box = (await control.boundingBox())!;
  return footerTop - (box.y + box.height);
}

/** Tabs from the first field to the action and back, checking each focused control. */
async function tabThroughTheForm(page: Page, panel: Panel) {
  await expect(panel.aside.getByLabel('Action')).toBeFocused();
  await expect.poll(() => focusInView(page)).toBe(true);
  for (let step = 0; step < 10; step += 1) {
    if (await panel.action.evaluate((node) => node === document.activeElement)) break;
    await page.keyboard.press('Tab');
    await expect.poll(() => focusInView(page)).toBe(true);
  }
  await expect(panel.action).toBeFocused();
  for (let step = 0; step < 10; step += 1) {
    await page.keyboard.press('Shift+Tab');
    await expect.poll(() => focusInView(page)).toBe(true);
    if (await panel.aside.getByLabel('Action').evaluate((node) => node === document.activeElement))
      break;
  }
  await expect(panel.aside.getByLabel('Action')).toBeFocused();
}

test.describe(`In a ${LOW.width}×${LOW.height} window`, () => {
  test.use({ viewport: LOW });

  test('the inline SidePanel keeps its title and its action in view while its form scrolls', async ({
    page,
  }) => {
    const panel = await openNewAction(page);
    // Under the top bar, the whole body fits in what is left of the window.
    expect((await panel.body.boundingBox())!.y).toBeGreaterThan(0);
    await pinnedInView(page, panel);

    // Scrolled to its end with the wheel: the edges do not move, and the end
    // of the form is reachable right above the footer.
    const headerBefore = (await panel.header.boundingBox())!;
    const footerBefore = (await panel.footer.boundingBox())!;
    const overflow = await overflowOf(panel.body);
    expect(overflow).toBeGreaterThan(0);
    // From the start, more lies below: the shadow over the footer only.
    await expect.poll(() => scrollTopOf(panel.body)).toBe(0);
    await expectEdgeShadows(panel.body, { top: false, bottom: true });
    await panel.body.hover();
    await scrollUntil(page, panel.body, overflow + 100, async function atTheEnd() {
      return (await scrollTopOf(panel.body)) >= overflow - 1;
    });
    await expectUnmoved(panel.header, headerBefore, 'header');
    await expectUnmoved(panel.footer, footerBefore, 'footer');
    // At the end, only what was read lies above: the shadow under the header only.
    await expectEdgeShadows(panel.body, { top: true, bottom: false });
    expect(await isOnTop(panel.title)).toBe(true);
    expect(await isOnTop(panel.action)).toBe(true);
    expect(await isOnTop(panel.aside.getByLabel('Notes'))).toBe(true);

    // The action still works: the step lands in the coaching plan.
    await panel.aside.getByLabel('Action').fill('Write the onboarding guide');
    await panel.action.click();
    await expect(panel.aside).toHaveCount(0);
    await expect(
      page.getByRole('list', { name: 'Coaching plan' }).getByText('Write the onboarding guide'),
    ).toBeVisible();
  });

  test('the report beside it scrolls the page on its own, and the panel stays in view', async ({
    page,
  }) => {
    const panel = await openNewAction(page);
    const formScroll = await scrollTopOf(panel.body);
    await page.getByRole('heading', { name: 'Assessment report' }).hover();
    await scrollUntil(page, page.locator('html'), 400, async function pageScrolled() {
      return (await page.evaluate(() => window.scrollY)) > 0;
    });
    // The body stuck to the top of the window and grew to its full height.
    await expect.poll(async () => (await panel.body.boundingBox())!.y).toBeCloseTo(0, 0);
    await pinnedInView(page, panel);
    expect((await panel.body.boundingBox())!.height).toBeCloseTo(LOW.height, 0);
    expect(await scrollTopOf(panel.body)).toBe(formScroll);
    // The report stays usable while the panel is open.
    await page.getByRole('checkbox', { name: 'Reviewed' }).click();
    await expect(page.getByRole('checkbox', { name: 'Reviewed' })).toBeChecked();
    await expect(panel.aside).toBeVisible();
  });

  test('the control with the focus is never covered by the header or the footer', async ({
    page,
  }) => {
    const panel = await openNewAction(page);
    await tabThroughTheForm(page, panel);
    // Scrolled to the end, the first field sits under the header: Shift+Tab
    // from the second field brings it back clear of it.
    await panel.aside.getByRole('combobox').focus();
    // After the panel has placed it: a scroll in the same frame is replaced.
    await afterTheFocusIsPlaced(page);
    await panel.body.evaluate((node) => (node.scrollTop = node.scrollHeight));
    const action = panel.aside.getByLabel('Action');
    expect(await isOnTop(action)).toBe(false);
    await page.keyboard.press('Shift+Tab');
    await expect(action).toBeFocused();
    await expect.poll(() => focusInView(page)).toBe(true);
  });

  // A control the person presses is under the pointer, and the panel leaves
  // it there: moving the form in the middle of the press would move what is
  // pressed away from the pointer, and the press would end on something else.
  // The same control reached with the keyboard is placed clear of the footer.
  test('a control pressed partly under the footer stays where it is and takes the press; reached with Tab, it is placed clear of the footer', async ({
    page,
  }, testInfo) => {
    const panel = await openNewAction(page);
    const share = panel.aside.getByRole('checkbox', { name: 'Share it with the person' });
    await partlyUnderTheFooter(panel, share);
    const scrolled = await scrollTopOf(panel.body);
    // On its part in sight, near its top: held as long as a person holds a
    // click, or tapped on a phone. By coordinates, as a person aims:
    // Playwright's `click()` would first scroll the checkbox into view itself.
    const box = (await share.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + 2 };
    if (testInfo.project.use.hasTouch === true) {
      await page.touchscreen.tap(point.x, point.y);
    } else {
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      // The panel places a control in the frame after it takes the focus:
      // a press this long spans several frames.
      await page.waitForTimeout(120);
      await page.mouse.up();
    }
    await expect(share).toBeChecked();
    await expect(share).toBeFocused();
    await afterTheFocusIsPlaced(page);
    expect(await scrollTopOf(panel.body)).toBe(scrolled);

    // From the field above it, Tab: the panel places it its room above the footer.
    await panel.aside.getByLabel('Notes').focus();
    await afterTheFocusIsPlaced(page);
    await partlyUnderTheFooter(panel, share);
    await page.keyboard.press('Tab');
    await expect(share).toBeFocused();
    await expect.poll(() => gapAboveTheFooter(panel, share)).toBeCloseTo(CLEAR_OF_THE_SHADOW, 0);
    await expect.poll(() => focusInView(page)).toBe(true);
  });

  test('crossing the breakpoint, it becomes the modal Sheet and keeps its edges in view, and back', async ({
    page,
  }) => {
    const panel = await openNewAction(page);
    await panel.aside.getByLabel('Action').fill('Write the onboarding guide');

    await page.setViewportSize(PHONE_SIDEWAYS);
    const dialog = page.getByRole('dialog', { name: 'New action' });
    await expect(dialog).toHaveAttribute('data-pharos-mode', 'modal');
    await settle(dialog);
    await expect(dialog).toHaveAttribute('data-pharos-scrollable', '');
    await expect(dialog).not.toHaveAttribute('data-pharos-unpinned');
    expect(await isOnTop(dialog.getByRole('heading', { name: 'New action' }))).toBe(true);
    expect(await isOnTop(dialog.getByRole('button', { name: 'Save action' }))).toBe(true);
    // The focus moved into the Sheet, in view; the draft is the page's.
    await expect.poll(() => focusInView(page)).toBe(true);
    await expect(dialog.getByLabel('Action')).toHaveValue('Write the onboarding guide');

    await page.setViewportSize(LOW);
    const back = inlineParts(page);
    await expect(back.aside).toHaveAttribute('data-pharos-mode', 'inline');
    await expect(back.aside).not.toHaveAttribute('data-starting-style');
    await settle(back.aside);
    await pinnedInView(page, back);
    await expect.poll(() => focusInView(page)).toBe(true);
    await expect(back.aside.getByLabel('Action')).toHaveValue('Write the onboarding guide');
  });
});

// Lower still: the header and the footer would leave the form less than 3rem,
// so nothing is pinned and the whole body scrolls, and every part of it, and
// every control the keyboard reaches, is in view when it is reached.
test.describe(`In a ${TOO_LOW.width}×${TOO_LOW.height} window`, () => {
  test.use({ viewport: TOO_LOW });

  test('the inline SidePanel scrolls as a whole and everything in it is reachable', async ({
    page,
  }) => {
    const panel = await openNewAction(page);
    await expect(panel.body).toHaveAttribute('data-pharos-unpinned', '');
    const room = await panel.body.evaluate(function roomForTheForm(node) {
      const edges = ['header', 'footer'].map(
        (part) =>
          node.querySelector<HTMLElement>(`[data-pharos-slot="side-panel-${part}"]`)!.offsetHeight,
      );
      return node.clientHeight - edges[0]! - edges[1]!;
    });
    expect(room).toBeLessThan(MIN_BODY);
    await expect(panel.header).toHaveCSS('position', 'static');
    await expect(panel.footer).toHaveCSS('position', 'static');
    for (const part of [panel.title, panel.aside.getByLabel('Notes'), panel.action]) {
      await part.scrollIntoViewIfNeeded();
      expect(await isOnTop(part)).toBe(true);
    }
    await panel.body.evaluate((node) => (node.scrollTop = 0));
    await panel.aside.getByLabel('Action').focus();
    await tabThroughTheForm(page, panel);
  });
});

test.describe('In a tall window', () => {
  test.use({ viewport: TALL });

  // Nothing scrolls, so the panel looks as it always did: no shadow between
  // the edges and the form, and the header starts where the body does.
  test('the inline SidePanel that fits looks as before', async ({ page }) => {
    const panel = await openNewAction(page);
    await expect(panel.body).not.toHaveAttribute('data-pharos-scrollable');
    expect(await overflowOf(panel.body)).toBeLessThanOrEqual(1);
    await expectEdgeShadows(panel.body, { top: false, bottom: false });
    await expect(panel.header).toHaveCSS('border-bottom-width', '0px');
    await expect(panel.footer).toHaveCSS('border-top-width', '0px');
    expect((await panel.header.boundingBox())!.y).toBeCloseTo(
      (await panel.body.boundingBox())!.y,
      0,
    );
  });
});
