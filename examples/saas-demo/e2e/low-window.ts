import { expect, test, type Locator, type Page } from '@playwright/test';

// What the low-window specs share: a layer whose header and footer are pinned
// while only its body scrolls (low-window-dialogs.spec.ts for Dialog and
// AlertDialog, low-window-sheets.spec.ts for Sheet and SidePanel's modal form,
// low-window-side-panel.spec.ts for SidePanel's inline form, whose scrolling
// element is its body).

/** The least room the pinned header and footer leave the body: 3rem (`spacing.12`). */
export const MIN_BODY = 48;

/**
 * How far past its edge the edge shadow darkens what lies under it, with
 * pharos-tokens 1.4.1 (`0 ±6px 8px -4px rgb(0 0 0 / 0.16)`) cast by the 12px
 * strip: measured in Chromium, 10px.
 */
export const SHADOW_REACH = 10;

/**
 * The top edge shadow {@link SHADOW_REACH} was measured with. A pharos-tokens
 * release that changes it may change the reach: measure it again, then move
 * this value and the margin with it.
 */
export const MEASURED_SHADOW_TOP = '0 6px 8px -4px rgb(0 0 0 / 0.16)';
export const MEASURED_SHADOW_BOTTOM = '0 -6px 8px -4px rgb(0 0 0 / 0.16)';

/** How far a focus ring reaches around its control (2px halo + 2px ring). */
export const FOCUS_RING = 4;

/**
 * How far a focused control is kept from a pinned edge (the panel's
 * `scroll-padding`, `spacing.4`): at least the shadow's reach plus the focus
 * ring, so the control and its ring are never under it (WCAG 2.4.11).
 */
export const CLEAR_OF_THE_SHADOW = 16;

/**
 * Waits for the layer's opening motion to end, and for the focus it moves in
 * to be placed.
 */
export async function settle(panel: Locator) {
  // The opening motion starts from a first frame that can stand still at its
  // starting style (a 0.96 scale) before there is any transition to wait
  // for (seen in WebKit): wait for it to start, then to end.
  await expect(panel).not.toHaveAttribute('data-starting-style');
  await panel.evaluate(function waitForMotion(node) {
    return Promise.all(node.getAnimations().map((animation) => animation.finished));
  });
  // Base UI moves the initial focus in the first frame after the layer
  // opens, and the panel places that control in the frame after (Pharos's
  // contract: a script scrolls the body after that frame). The wait above can
  // return before then — the motion may not exist yet when it asks — so a
  // flow that scrolled the body next had it scrolled back to the control, and
  // a key pressed with the focus still on the panel wrapped: Shift+Tab to the
  // last action. Two frames asked for now run after both.
  await afterTheFocusIsPlaced(panel.page());
}

/**
 * Two frames: what a focus that has just moved asks of the panel — placing
 * the control, in the next frame — is done by then. A script that scrolls
 * the body sooner has its scroll replaced.
 */
export function afterTheFocusIsPlaced(page: Page): Promise<void> {
  return page.evaluate(function waitTwoFrames() {
    return new Promise<void>(function twoFrames(resolve) {
      requestAnimationFrame(function firstFrame() {
        requestAnimationFrame(function secondFrame() {
          resolve();
        });
      });
    });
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

/**
 * Turns the mouse wheel where the pointer rests, as a person does, until
 * `reached` holds — one turn at a time, as many as it takes. Firefox scrolls
 * one wheel event by about a page at most, whatever its delta, where Chromium
 * and WebKit scroll the whole delta at once: a person turns the wheel again.
 * In the lowest windows (320×256) that page is the few pixels between the
 * pinned edges — 30px a turn, measured — so the end can take twenty turns
 * or more: the wait is long enough for them.
 */
export async function wheelUntil(page: Page, deltaY: number, reached: () => Promise<boolean>) {
  await expect
    .poll(
      async function turnTheWheel() {
        if (await reached()) return true;
        await page.mouse.wheel(0, deltaY);
        return reached();
      },
      { intervals: [250], timeout: 30_000 },
    )
    .toBe(true);
}

/**
 * Whether the profile has a mouse wheel Playwright can turn: every one but
 * the iPhone — a phone has none, and Playwright cannot turn one in mobile
 * WebKit.
 */
export function hasMouseWheel(page: Page): boolean {
  const engine = page.context().browser()!.browserType().name();
  return !(engine === 'webkit' && test.info().project.use.isMobile === true);
}

/**
 * Scrolls `scroller` by `deltaY` until `reached` holds, the way the profile's
 * person scrolls: the mouse wheel where the pointer rests (`wheelUntil`) where
 * there is one; on the iPhone, which has none, the scroll a swipe leaves, set
 * on `scroller` itself. What is checked afterwards — pinned edges, what is
 * seen — is then checked in mobile WebKit too.
 */
export async function scrollUntil(
  page: Page,
  scroller: Locator,
  deltaY: number,
  reached: () => Promise<boolean>,
) {
  if (hasMouseWheel(page)) {
    await wheelUntil(page, deltaY, reached);
    return;
  }
  await scroller.evaluate(function swipe(node, by) {
    node.scrollBy(0, by);
  }, deltaY);
  await expect.poll(reached).toBe(true);
}

type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;

/**
 * The element has not moved, to within half a pixel: once the content under
 * them scrolls, WebKit can place a pinned header or footer a fraction of a
 * pixel off (0.09 px), which nobody sees; a header or footer that is not
 * pinned moves by what scrolled.
 */
export async function expectUnmoved(target: Locator, before: Box, what: string) {
  const now = (await target.boundingBox())!;
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(now[key], `${what}: ${key}`).toBeCloseTo(before[key], 0);
  }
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
  return page.evaluate(
    function checkFocus({ clearOfTheShadow }) {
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
      // Where an edge shows its shadow, the control lands the scroll padding
      // away from it: its ring (4px) ends past the shadow's reach (10px),
      // never under it.
      const clear = clearOfTheShadow;
      const fitsClear = box.height + 2 * clear <= bottom - top;
      const ringClear = clear - 1;
      if (
        fitsClear &&
        panel.hasAttribute('data-pharos-overflow-top') &&
        box.top - top < ringClear
      ) {
        return `under the header's shadow: ${where}, ${body}`;
      }
      if (
        fitsClear &&
        panel.hasAttribute('data-pharos-overflow-bottom') &&
        bottom - box.bottom < ringClear
      ) {
        return `under the footer's shadow: ${where}, ${body}`;
      }
      return seenAt((visibleTop + visibleBottom) / 2) ? true : `covered: ${where}, ${body}`;
    },
    { clearOfTheShadow: CLEAR_OF_THE_SHADOW },
  );
}

/** The panel's edge shadows: whether each shows, and where its shadow starts. */
export function edgeShadowsOf(panel: Locator) {
  return panel.evaluate(function readEdgeShadows(node) {
    function read(edge: 'top' | 'bottom') {
      const shadow = node.querySelector<HTMLElement>(
        `:scope > [data-pharos-slot="scroll-edge-shadow"][data-pharos-edge="${edge}"]`,
      );
      if (shadow === null) return null;
      const box = shadow.getBoundingClientRect();
      return {
        // Painted: fully opaque and laid out (a reset that hides it leaves no box).
        shown: getComputedStyle(shadow).opacity === '1' && box.height > 0,
        // The top strip casts from its lower side, the bottom one from its upper side.
        at: edge === 'top' ? box.bottom : box.top,
      };
    }
    return { top: read('top'), bottom: read('bottom') };
  });
}

/**
 * Checks which sides of the panel show the edge shadow — the side past which
 * content remains, and only that one — and that each one shown sits on the
 * pinned edge, or on the panel's own edge where nothing is pinned.
 */
export async function expectEdgeShadows(
  panel: Locator,
  expected: { top: boolean; bottom: boolean },
) {
  if (expected.top) await expect(panel).toHaveAttribute('data-pharos-overflow-top', '');
  else await expect(panel).not.toHaveAttribute('data-pharos-overflow-top');
  if (expected.bottom) await expect(panel).toHaveAttribute('data-pharos-overflow-bottom', '');
  else await expect(panel).not.toHaveAttribute('data-pharos-overflow-bottom');
  await expect
    .poll(async function shownSides() {
      const shadows = await edgeShadowsOf(panel);
      return { top: shadows.top?.shown, bottom: shadows.bottom?.shown };
    })
    .toEqual(expected);
  const edges = await panel.evaluate(function readEdges(node) {
    const unpinned = node.hasAttribute('data-pharos-unpinned');
    const header = node.querySelector('[data-pharos-slot$="-header"]');
    const footer = node.querySelector('[data-pharos-slot$="-footer"]');
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      top:
        header !== null && !unpinned
          ? header.getBoundingClientRect().bottom
          : box.top + parseFloat(style.borderTopWidth),
      bottom:
        footer !== null && !unpinned
          ? footer.getBoundingClientRect().top
          : box.bottom - parseFloat(style.borderBottomWidth),
    };
  });
  const shadows = await edgeShadowsOf(panel);
  if (expected.top) expect(shadows.top!.at).toBeCloseTo(edges.top, 0);
  if (expected.bottom) expect(shadows.bottom!.at).toBeCloseTo(edges.bottom, 0);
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

export interface Point {
  x: number;
  y: number;
}

/**
 * Has the mouse Playwright drives in WebKit report how far each move went, as
 * Safari's does. Call it before the page loads.
 *
 * Safari gives every mouse move its movement (`movementX` / `movementY`: on
 * macOS WebKit builds each mouse event with the NSEvent's delta,
 * Source/WebKit/Shared/mac/WebEventFactory.mm), and the made-up move it sends
 * when the content moves under a still mouse has none. Playwright's WebKit
 * reports none for every move, real ones included (measured 2026-12-10 in the
 * pinned container, in desktop-safari and iphone; Chromium and Firefox report
 * it): the events Playwright injects carry no delta.
 * Base UI 1.7 and later ignores a move with no movement in WebKit — how it
 * tells Safari's made-up move from a real one (mui/base-ui#5265) — so without
 * this no move of Playwright's mouse would highlight an option in WebKit, and
 * a flow could not tell a real move from the made-up one. The movement given
 * is the distance from the previous move of the same kind: a made-up move,
 * at the same place, still has none.
 *
 * Each new document starts counting from the top-left corner, where
 * Playwright's mouse starts, though the mouse may be elsewhere by then: a
 * made-up move that came before any real one in that document would count as
 * real. That can only fail a flow, never pass one; the flows that use this
 * make a real move first. A flow in WebKit that needs the mouse to highlight
 * an option calls this too.
 */
export async function moveTheMouseAsSafariDoes(page: Page, browserName: string): Promise<void> {
  if (browserName !== 'webkit') return;
  await page.addInitScript(function reportTheMovement() {
    // Playwright's mouse starts at the top-left corner of the window.
    const lastPlace = new Map<string, { x: number; y: number }>([
      ['mousemove', { x: 0, y: 0 }],
      ['pointermove', { x: 0, y: 0 }],
    ]);
    // On the window, in the capture phase: before React and Pharos read it.
    function giveTheMovement(event: Event) {
      const move = event as MouseEvent;
      const last = lastPlace.get(move.type)!;
      Object.defineProperty(move, 'movementX', { value: move.clientX - last.x });
      Object.defineProperty(move, 'movementY', { value: move.clientY - last.y });
      lastPlace.set(move.type, { x: move.clientX, y: move.clientY });
    }
    window.addEventListener('mousemove', giveTheMovement, true);
    window.addEventListener('pointermove', giveTheMovement, true);
  });
}

export async function middleOf(surface: Locator): Promise<Point> {
  const box = (await surface.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Safari sends its made-up `mousemove` a moment after the content stops moving
 * under a still mouse: two frames, then 300ms, leave it time to arrive.
 */
export async function afterTheMadeUpMove(page: Page) {
  await page.evaluate(function twoFrames() {
    return new Promise(function waitTwoFrames(resolve) {
      requestAnimationFrame(function firstFrame() {
        requestAnimationFrame(resolve);
      });
    });
  });
  await page.waitForTimeout(300);
}
