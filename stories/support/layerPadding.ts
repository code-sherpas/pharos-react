import { expect } from 'storybook/test';

/** A length in CSS pixels, as the browser resolves it (a token, `0px`…). */
export function resolvedPixels(length: string): number {
  const probe = document.createElement('div');
  probe.style.paddingTop = length;
  document.body.appendChild(probe);
  const pixels = parseFloat(getComputedStyle(probe).paddingTop);
  probe.remove();
  return pixels;
}

/** Within half a pixel: the browsers round layout to fractions of a pixel. */
function expectAt(actual: number, expected: number, what: string): void {
  expect(Math.abs(actual - expected), `${what}: ${actual}px, expected ${expected}px`).toBeLessThan(
    0.5,
  );
}

/**
 * A layer's panel (Dialog, AlertDialog, Sheet, SidePanel) that a consumer
 * gave another padding through its public custom properties takes that
 * padding, and every part that reaches its sides — the edge shadows, the
 * pinned header and footer — spans exactly its width, never more: the panel
 * has nothing to scroll sideways, not even by script.
 */
export async function expectPaddingWithoutScrollingSideways(
  panel: HTMLElement,
  padding: { inline: number; block: number },
): Promise<void> {
  const style = getComputedStyle(panel);
  expectAt(parseFloat(style.paddingLeft), padding.inline, 'the panel’s left padding');
  expectAt(parseFloat(style.paddingRight), padding.inline, 'the panel’s right padding');

  await expect(panel.scrollWidth, 'what the panel holds is no wider than it').toBe(
    panel.clientWidth,
  );
  panel.scrollLeft = panel.clientWidth;
  await expect(panel.scrollLeft, 'a script cannot scroll the panel sideways').toBe(0);

  const box = panel.getBoundingClientRect();
  const left = box.left + panel.clientLeft;
  const right = left + panel.clientWidth;
  const spanning = panel.querySelectorAll<HTMLElement>(
    ':scope > [data-pharos-slot="scroll-edge-shadow"], [data-pharos-slot$="-header"], [data-pharos-slot$="-footer"]',
  );
  await expect(spanning.length, 'two edge shadows, a header and a footer').toBe(4);
  // The header that comes first and the footer that comes last carry the
  // panel's top and bottom padding.
  const header = panel.querySelector<HTMLElement>('[data-pharos-slot$="-header"]')!;
  const footer = panel.querySelector<HTMLElement>('[data-pharos-slot$="-footer"]')!;
  expectAt(parseFloat(getComputedStyle(header).paddingTop), padding.block, 'the header’s top');
  expectAt(
    parseFloat(getComputedStyle(footer).paddingBottom),
    padding.block,
    'the footer’s bottom',
  );
  for (const part of spanning) {
    const name = `${part.dataset.pharosSlot} ${part.dataset.pharosEdge ?? ''}`.trim();
    const partBox = part.getBoundingClientRect();
    expectAt(partBox.left, left, `the left side of the ${name}`);
    expectAt(partBox.right, right, `the right side of the ${name}`);
  }
}
