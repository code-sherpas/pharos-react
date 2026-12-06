import { expect, type Locator, type Page } from '@playwright/test';

// What the low-window specs share: a layer whose header and footer are pinned
// while only its body scrolls (low-window-dialogs.spec.ts for Dialog and
// AlertDialog, low-window-sheets.spec.ts for Sheet and SidePanel's modal form,
// low-window-side-panel.spec.ts for SidePanel's inline form, whose scrolling
// element is its body).

/** The least room the pinned header and footer leave the body: 3rem (`spacing.12`). */
export const MIN_BODY = 48;

/** Waits for the layer's opening motion to end. */
export async function settle(panel: Locator) {
  await panel.evaluate(function waitForMotion(node) {
    return Promise.all(node.getAnimations().map((animation) => animation.finished));
  });
}

/** Whether the centre of `target` is what the person sees at that point. */
export function isOnTop(target: Locator): Promise<boolean> {
  return target.evaluate(function seenAtItsCentre(node) {
    const box = node.getBoundingClientRect();
    const seen = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return seen !== null && (node === seen || node.contains(seen));
  });
}

export function scrollPanelBy(panel: Locator, by: number) {
  return panel.evaluate(function scroll(node, distance) {
    node.scrollTop += distance;
  }, by);
}

export function overflowOf(panel: Locator): Promise<number> {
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
export function focusInView(page: Page): Promise<true | string> {
  return page.evaluate(function checkFocus() {
    const node = document.activeElement as HTMLElement | null;
    if (node === null) return 'nothing has the focus';
    const panel = node.closest<HTMLElement>(
      '[role="dialog"], [role="alertdialog"], [data-pharos-slot="side-panel-body"]',
    );
    if (panel === null) return `${node.tagName} is outside the panel`;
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
export async function goAroundAndCheckFocus(page: Page, key: 'Tab' | 'Shift+Tab') {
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
