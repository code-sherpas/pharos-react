import { expect } from 'storybook/test';

/**
 * The room a panel with pinned edges (Dialog, AlertDialog, Sheet, SidePanel)
 * keeps between a control that takes the focus and its pinned header or
 * footer, in CSS pixels: `--pharos-spacing-4`, the reach of the edge shadow
 * cast under (over) them and the control's focus ring, which stays clear of it.
 */
function focusRoom(): number {
  // Read without touching the DOM: the check runs inside `waitFor`, which runs
  // it again on every DOM change.
  const root = getComputedStyle(document.documentElement);
  const token = root.getPropertyValue('--pharos-spacing-4').trim();
  const value = parseFloat(token);
  return token.endsWith('rem') ? value * parseFloat(root.fontSize) : value;
}

/**
 * A control revealed for the focus from above the body sits exactly that room
 * above the pinned footer: not under it (WCAG 2.4.11), not touching it, and in
 * the same place in every browser. Within a pixel, for the browser's rounding
 * of the scroll position.
 */
export function expectRevealedAboveFooter(control: Element, footer: Element): void {
  const gap = footer.getBoundingClientRect().top - control.getBoundingClientRect().bottom;
  expect(
    Math.abs(gap - focusRoom()),
    `${gap}px between the control and the footer`,
  ).toBeLessThanOrEqual(1);
}

/**
 * Resolves once the panel has placed the control that took the focus: it does
 * so in the frame after the focus moved, so a story that scrolls the panel
 * itself waits for that first, as any script must.
 */
export function afterTheFocusIsPlaced(): Promise<void> {
  return new Promise(function waitTwoFrames(resolve) {
    requestAnimationFrame(function firstFrame() {
      requestAnimationFrame(function secondFrame() {
        resolve();
      });
    });
  });
}
