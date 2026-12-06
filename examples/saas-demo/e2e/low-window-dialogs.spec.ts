import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';

// In a low window — a phone turned sideways (844×390), a small laptop window
// (1038×485), 400 % zoom (320×256) — a Dialog and an AlertDialog taller than
// the window keep their header at the top and their footer at the bottom, in
// view, and only what lies between them scrolls. The centered panel stays
// centered. A control the keyboard reaches is never covered by the pinned
// header or footer (WCAG 2.4.11). When they would leave the body less than
// 3rem, nothing is pinned and the whole panel scrolls, so every part of it
// stays reachable. With room to spare the panel looks as it always did.
const LOW_WINDOWS = [
  { width: 844, height: 390 },
  { width: 1038, height: 485 },
  { width: 320, height: 256 },
];
const TALL = { width: 1280, height: 900 };
/** `breakpoint.compact`: below it the Dialog fills the screen. */
const COMPACT = 640;

async function settle(panel: Locator) {
  await panel.evaluate(function waitForMotion(node) {
    return Promise.all(node.getAnimations().map((animation) => animation.finished));
  });
}

async function openNewPillar(page: Page) {
  await signIn(page);
  await page.getByRole('button', { name: 'Taxonomy', exact: true }).click();
  await page.getByRole('button', { name: 'New pillar' }).click();
  const dialog = page.getByRole('dialog', { name: 'New pillar' });
  await expect(dialog).toBeVisible();
  await settle(dialog);
  return {
    panel: dialog,
    header: dialog.locator('[data-pharos-slot="dialog-header"]'),
    footer: dialog.locator('[data-pharos-slot="dialog-footer"]'),
    title: dialog.getByRole('heading', { name: 'New pillar' }),
    action: dialog.getByRole('button', { name: 'Create pillar' }),
  };
}

async function openLeave(page: Page) {
  await signIn(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Leave Nimbus' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Leave Nimbus?' });
  await expect(confirm).toBeVisible();
  await settle(confirm);
  return {
    panel: confirm,
    header: confirm.locator('[data-pharos-slot="alert-dialog-header"]'),
    footer: confirm.locator('[data-pharos-slot="alert-dialog-footer"]'),
    title: confirm.getByRole('heading', { name: 'Leave Nimbus?' }),
    action: confirm.getByRole('button', { name: 'Leave Nimbus' }),
  };
}

/** Whether the centre of `target` is what the person sees at that point. */
function isOnTop(target: Locator): Promise<boolean> {
  return target.evaluate(function seenAtItsCentre(node) {
    const box = node.getBoundingClientRect();
    const seen = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return seen !== null && (node === seen || node.contains(seen));
  });
}

function scrollPanelBy(panel: Locator, by: number) {
  return panel.evaluate(function scroll(node, distance) {
    node.scrollTop += distance;
  }, by);
}

function overflowOf(panel: Locator): Promise<number> {
  return panel.evaluate(function readOverflow(node) {
    return node.scrollHeight - node.clientHeight;
  });
}

/**
 * Whether the control with the focus is in view: a control in the header or
 * the footer is what the person sees at its centre; one between them, while
 * they are pinned, lies wholly between them when it fits there, and otherwise
 * shows the part that does (a textarea taller than the body shows its top).
 * Returns `true`, or what is wrong.
 */
function focusInView(page: Page): Promise<true | string> {
  return page.evaluate(function checkFocus() {
    const node = document.activeElement as HTMLElement | null;
    if (node === null) return 'nothing has the focus';
    const panel = node.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]');
    if (panel === null) return `${node.tagName} is outside the dialog`;
    const header = panel.querySelector('[data-pharos-slot$="-header"]')!;
    const footer = panel.querySelector('[data-pharos-slot$="-footer"]')!;
    const box = node.getBoundingClientRect();
    const where = `${node.tagName} «${node.getAttribute('aria-label') ?? node.textContent}» at ${box.top}–${box.bottom}`;
    function seenAt(y: number) {
      const seen = document.elementFromPoint(box.x + box.width / 2, y);
      return seen !== null && (node === seen || node!.contains(seen));
    }
    const inEdges = header.contains(node) || footer.contains(node);
    if (inEdges || panel.hasAttribute('data-pharos-unpinned')) {
      return seenAt(box.top + box.height / 2) ? true : `covered: ${where}`;
    }
    const top = header.getBoundingClientRect().bottom;
    const bottom = footer.getBoundingClientRect().top;
    const visibleTop = Math.max(box.top, top);
    const visibleBottom = Math.min(box.bottom, bottom);
    const body = `body ${top}–${bottom}`;
    if (visibleBottom - visibleTop < 1) return `hidden: ${where}, ${body}`;
    const fits = box.height <= bottom - top;
    if (fits && (box.top < top - 1 || box.bottom > bottom + 1)) {
      return `partly hidden: ${where}, ${body}`;
    }
    return seenAt((visibleTop + visibleBottom) / 2) ? true : `covered: ${where}, ${body}`;
  });
}

/** Presses `key` around the panel and checks every control that takes the focus is in view. */
async function goAroundAndCheckFocus(page: Page, key: 'Tab' | 'Shift+Tab') {
  const seen = new Set<string>();
  for (let step = 0; step < 30; step += 1) {
    await page.keyboard.press(key);
    // Base UI's focus guards hold the focus for a moment when it wraps.
    await expect.poll(() => focusInView(page)).toBe(true);
    const name = await page.evaluate(function describeFocus() {
      const node = document.activeElement as HTMLElement;
      return `${node.tagName}#${node.id}«${node.textContent}»`;
    });
    if (seen.has(name)) break;
    seen.add(name);
  }
  expect(seen.size).toBeGreaterThan(1);
}

for (const size of LOW_WINDOWS) {
  test.describe(`In a ${size.width}×${size.height} window`, () => {
    test.use({ viewport: size });

    test('a Dialog keeps its title and its action in view while its form scrolls', async ({
      page,
    }) => {
      const { panel, header, footer, title, action } = await openNewPillar(page);
      const mode = size.width < COMPACT ? 'fullscreen' : 'centered';
      await expect(panel).toHaveAttribute('data-pharos-mode', mode);
      if (mode === 'centered') {
        // Still centered: it does not fill the screen for being low (D3).
        const box = (await panel.boundingBox())!;
        expect(box.x + box.width / 2).toBeCloseTo(size.width / 2, 0);
        expect(box.y + box.height / 2).toBeCloseTo(size.height / 2, 0);
        expect(box.height).toBeLessThan(size.height);
      }
      await expect(panel).toHaveAttribute('data-pharos-scrollable', '');
      await expect(panel).not.toHaveAttribute('data-pharos-unpinned');
      await expect(header).toHaveCSS('position', 'sticky');
      await expect(footer).toHaveCSS('position', 'sticky');

      const headerBefore = (await header.boundingBox())!;
      const footerBefore = (await footer.boundingBox())!;
      const overflow = await overflowOf(panel);
      expect(overflow).toBeGreaterThan(0);
      // Scroll with the wheel, as a person does, to the very end.
      await panel.hover();
      await page.mouse.wheel(0, overflow + 100);
      await expect
        .poll(() => panel.evaluate((node) => node.scrollTop))
        .toBeGreaterThanOrEqual(overflow - 1);

      expect(await header.boundingBox()).toEqual(headerBefore);
      expect(await footer.boundingBox()).toEqual(footerBefore);
      expect(await isOnTop(title)).toBe(true);
      expect(await isOnTop(action)).toBe(true);
      // The end of the form is reachable, right above the pinned footer.
      const lastBottom = await footer.evaluate(function bottomOfWhatPrecedes(node) {
        return node.previousElementSibling!.getBoundingClientRect().bottom;
      });
      expect(lastBottom).toBeLessThanOrEqual((await footer.boundingBox())!.y + 1);
      expect(lastBottom).toBeGreaterThan((await header.boundingBox())!.y);
    });

    test('a Dialog: the control with the focus is never covered by the header or the footer', async ({
      page,
    }) => {
      const { panel } = await openNewPillar(page);
      await expect(panel.getByLabel('Name')).toBeFocused();
      await goAroundAndCheckFocus(page, 'Tab');
      await goAroundAndCheckFocus(page, 'Shift+Tab');
    });
  });
}

// The long AlertDialog («Leave Nimbus?» on Settings) is pinned where its
// header and footer leave the list room: 844×390 and 1038×485.
for (const size of LOW_WINDOWS.slice(0, 2)) {
  test.describe(`In a ${size.width}×${size.height} window`, () => {
    test.use({ viewport: size });

    test('an AlertDialog stays centered, its question and actions in view while the list scrolls', async ({
      page,
    }) => {
      const { panel, header, footer, title, action } = await openLeave(page);
      const box = (await panel.boundingBox())!;
      expect(box.x + box.width / 2).toBeCloseTo(size.width / 2, 0);
      expect(box.y + box.height / 2).toBeCloseTo(size.height / 2, 0);
      await expect(panel).toHaveAttribute('data-pharos-scrollable', '');
      await expect(panel).not.toHaveAttribute('data-pharos-unpinned');
      await expect(header).toHaveCSS('position', 'sticky');
      await expect(footer).toHaveCSS('position', 'sticky');
      // Focus starts on «Stay in Nimbus», in the pinned footer, in view.
      const stay = panel.getByRole('button', { name: 'Stay in Nimbus' });
      await expect(stay).toBeFocused();
      expect(await isOnTop(stay)).toBe(true);

      const headerBefore = (await header.boundingBox())!;
      const overflow = await overflowOf(panel);
      await panel.hover();
      await page.mouse.wheel(0, overflow + 100);
      await expect
        .poll(() => panel.evaluate((node) => node.scrollTop))
        .toBeGreaterThanOrEqual(overflow - 1);
      expect(await header.boundingBox()).toEqual(headerBefore);
      expect(await isOnTop(title)).toBe(true);
      expect(await isOnTop(action)).toBe(true);
      expect(await isOnTop(panel.getByText('Billing and plan details, if you are an admin'))).toBe(
        true,
      );
    });

    test('an AlertDialog: the control with the focus is never covered', async ({ page }) => {
      const { panel } = await openLeave(page);
      // Back to the top, so the checkbox at the end of the list sits under the footer.
      await scrollPanelBy(panel, -10_000);
      const drafts = panel.getByRole('checkbox', { name: 'Also delete the drafts only I can see' });
      expect(await isOnTop(drafts)).toBe(false);
      // From «Stay in Nimbus», Shift+Tab goes back to it: revealed clear of the footer.
      await page.keyboard.press('Shift+Tab');
      await expect(drafts).toBeFocused();
      await expect.poll(() => focusInView(page)).toBe(true);
      await goAroundAndCheckFocus(page, 'Tab');
      await goAroundAndCheckFocus(page, 'Shift+Tab');
    });
  });
}

test.describe('In a 320×256 window (400 % zoom)', () => {
  test.use({ viewport: { width: 320, height: 256 } });

  // Header and footer together would leave the list less than 3rem: nothing
  // is pinned, the whole panel scrolls, and every part of it is reachable.
  test('a long AlertDialog scrolls as a whole and everything in it is reachable', async ({
    page,
  }) => {
    const { panel, header, footer, title, action } = await openLeave(page);
    await expect(panel).toHaveAttribute('data-pharos-unpinned', '');
    await expect(header).toHaveCSS('position', 'static');
    await expect(footer).toHaveCSS('position', 'static');
    for (const part of [
      title,
      panel.getByText('You stop reaching everything below straight away.'),
      panel.getByText('Billing and plan details, if you are an admin'),
      panel.getByRole('checkbox', { name: 'Also delete the drafts only I can see' }),
      action,
    ]) {
      await part.scrollIntoViewIfNeeded();
      expect(await isOnTop(part)).toBe(true);
    }
    // Every control the keyboard reaches is in view.
    await goAroundAndCheckFocus(page, 'Tab');
    await action.click();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('the confirmation to remove a member: its whole description is reachable', async ({
    page,
  }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Team', exact: true }).click();
    await page.getByRole('button', { name: 'Actions for Alan Turing' }).click();
    await page.getByRole('menuitem', { name: 'Remove from team' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Remove Alan Turing from the team?' });
    await expect(confirm).toBeVisible();
    await settle(confirm);
    // A long title and actions that wrap leave no room to pin them.
    await expect(confirm).toHaveAttribute('data-pharos-unpinned', '');

    const description = confirm.getByText(
      'They lose access to every project in Nimbus straight away.',
    );
    await description.scrollIntoViewIfNeeded();
    const box = (await description.boundingBox())!;
    const panel = (await confirm.boundingBox())!;
    // Wholly inside the panel, and nothing covers it.
    expect(box.y).toBeGreaterThanOrEqual(panel.y);
    expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
    expect(await isOnTop(description)).toBe(true);
    // Its actions are reachable too.
    for (const name of ['Keep Alan Turing on the team', 'Remove Alan Turing']) {
      const button = confirm.getByRole('button', { name });
      await button.scrollIntoViewIfNeeded();
      expect(await isOnTop(button)).toBe(true);
    }
  });
});

test.describe('In a tall window', () => {
  test.use({ viewport: TALL });

  // Nothing scrolls, so the confirmation looks as it always did: no rule
  // between the pinned edges and the list.
  test('an AlertDialog that fits looks as before', async ({ page }) => {
    const { panel, header, footer } = await openLeave(page);
    await expect(panel).not.toHaveAttribute('data-pharos-scrollable');
    expect(await overflowOf(panel)).toBeLessThanOrEqual(1);
    await expect(header).toHaveCSS('border-bottom-width', '0px');
    await expect(footer).toHaveCSS('border-top-width', '0px');
    const box = (await panel.boundingBox())!;
    expect(box.y + box.height / 2).toBeCloseTo(TALL.height / 2, 0);
  });
});
