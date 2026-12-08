// Setup file of the `visual` Vitest project (vitest.config.ts).
//
// addon-vitest turns every story into a test that renders it and runs its
// `play`, once per browser engine (Chromium, WebKit, Firefox: one Vitest
// project each). This hook runs after that test body and captures the story
// in that engine: for each of its modes the engine can render — and, in
// each mode, for each interaction state the story asks for — it renders the
// story again from scratch on a screen of that width (with reduced motion,
// or right to left, when the mode says so), puts it in that state, freezes
// animations, rests the pointer where it hovers nothing the story put there
// (or over the state's target), waits for fonts and images, crops to the
// story's content plus whatever overlays it opened, and compares the result
// with that engine's reference PNG in tests/visual/references/.
//
// References are only meaningful when generated in the pinned container
// (scripts/visual-tests.sh): run `pnpm test:visual` / `pnpm test:visual:update`.
import { afterEach, beforeAll, expect, recordArtifact } from 'vitest';
import type { TestContext } from 'vitest';
import { commands, page, server, userEvent } from 'vitest/browser';
import type { VisualFailureArtifact, VisualPlanArtifact } from './artifacts';
import {
  BASE_SCREEN,
  isVisualEngine,
  planVisualCapture,
  plannedCaptures,
  type SafeArea,
  type VisualCapture,
  type VisualEngine,
  type VisualPlan,
  type VisualState,
} from './parameters';

/** What a capture needs from the story's plan besides its mode and state. */
type CaptureOptions = Pick<
  Extract<VisualPlan, { kind: 'capture' }>,
  'target' | 'threshold' | 'ignore'
>;

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** tests/visual/commands.ts, registered in vitest.config.ts. */
    emulateReducedMotion: (reduce: boolean) => Promise<void>;
    emulateSafeArea: (safeArea: SafeArea | null) => Promise<void>;
    parkPointer: () => Promise<void>;
  }
}

/** The part of the composed story (addon-vitest puts it on the test context) this hook uses. */
interface ComposedStory {
  readonly id: string;
  readonly parameters: Record<string, unknown>;
  run(extraContext?: { canvasElement?: HTMLElement }): Promise<void>;
}

const FRAME_ATTRIBUTE = 'data-visual-capture-frame';

// Same technique as Storybook's own `pauseAnimations`, kept on until the
// capture is taken: cancel every CSS animation, restart it paused at its end
// (reverse + paused at 0), and drop transitions and the text caret.
const CANCEL_ANIMATIONS = '*, *::before, *::after { animation: none !important; }';
const FREEZE_MOTION = `*, *::before, *::after {
  animation-delay: 0s !important;
  animation-direction: reverse !important;
  animation-play-state: paused !important;
  transition: none !important;
  caret-color: transparent !important;
}`;

function addStyle(css: string): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  return style;
}

function freezeMotion(): HTMLStyleElement {
  const cancel = addStyle(CANCEL_ANIMATIONS);
  const freeze = addStyle(FREEZE_MOTION);
  // Force a style recalc so the cancel takes effect before it is lifted.
  void document.body.offsetHeight;
  cancel.remove();
  // Web Animations started from script are not CSS animations: finish them.
  for (const animation of document.getAnimations()) {
    if (animation instanceof CSSAnimation || animation instanceof CSSTransition) continue;
    const timing = animation.effect?.getComputedTiming();
    if (timing && timing.endTime !== Infinity) animation.finish();
  }
  return freeze;
}

function isTransparent(color: string): boolean {
  return color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);
}

/**
 * An empty <div> or <span> with no background, border, shadow or outline
 * paints nothing, so it must not widen the crop. The case that matters: the
 * invisible full-screen layer Base UI puts under a non-modal popup (Select,
 * Menu) to catch outside clicks, which would otherwise make every open popup
 * a full-screen capture. A modal's backdrop has a background and still counts.
 */
function isEmptyBoxThatPaintsNothing(element: Element): boolean {
  if (element.tagName !== 'DIV' && element.tagName !== 'SPAN') return false;
  if (element.childNodes.length > 0) return false;
  const style = getComputedStyle(element);
  return (
    isTransparent(style.backgroundColor) &&
    style.backgroundImage === 'none' &&
    style.boxShadow === 'none' &&
    style.outlineStyle === 'none' &&
    ['Top', 'Right', 'Bottom', 'Left'].every(function hasNoBorder(side) {
      return style.getPropertyValue(`border-${side.toLowerCase()}-style`) === 'none';
    })
  );
}

/**
 * An element hidden the screen-reader-only way — clipped to nothing — paints
 * nothing either. The case that matters: the form input Base UI keeps next to
 * a Select or Combobox, fixed at the top-left corner of the screen, which in
 * a right-to-left capture (the story on the right) would stretch the crop
 * across the whole screen.
 */
function isVisuallyHidden(element: Element): boolean {
  const style = getComputedStyle(element);
  return style.clipPath === 'inset(50%)' || style.clip === 'rect(0px, 0px, 0px, 0px)';
}

function isCapturable(element: Element): boolean {
  if (element.hasAttribute(FRAME_ATTRIBUTE)) return false;
  if (isEmptyBoxThatPaintsNothing(element)) return false;
  if (isVisuallyHidden(element)) return false;
  return element.checkVisibility({ visibilityProperty: true });
}

// Room kept around an overlay the story portalled out of its canvas, so its
// shadow is captured too. The canvas has its own padding for the same reason.
const OVERLAY_MARGIN = 16;

/**
 * The rectangle, in whole document pixels, that holds every visible element
 * the story rendered — its canvas and the overlays it portalled into <body>.
 * A modal's backdrop covers the screen, so a modal is captured full screen.
 * Rounded outwards, and kept inside the document, so a fractional layout
 * never changes the crop.
 */
function contentRectangle(canvas: HTMLElement): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const element of document.body.querySelectorAll('*')) {
    if (!isCapturable(element)) continue;
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const margin = canvas.contains(element) ? 0 : OVERLAY_MARGIN;
    left = Math.min(left, box.left - margin);
    top = Math.min(top, box.top - margin);
    right = Math.max(right, box.right + margin);
    bottom = Math.max(bottom, box.bottom + margin);
  }
  if (left === Infinity) {
    throw new Error(
      'The story rendered nothing visible to capture. Disable its capture with parameters.visual.disable.',
    );
  }
  const { scrollWidth, scrollHeight } = document.documentElement;
  const x = Math.max(0, Math.floor(left + window.scrollX));
  const y = Math.max(0, Math.floor(top + window.scrollY));
  return {
    left: x,
    top: y,
    width: Math.min(scrollWidth, Math.ceil(right + window.scrollX)) - x,
    height: Math.min(scrollHeight, Math.ceil(bottom + window.scrollY)) - y,
  };
}

/** An invisible box over the content: what the screenshot is taken of. */
function placeFrame(canvas: HTMLElement): HTMLElement {
  const { left, top, width, height } = contentRectangle(canvas);
  const frame = document.createElement('div');
  frame.setAttribute(FRAME_ATTRIBUTE, '');
  Object.assign(frame.style, {
    position: 'absolute',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    opacity: '0',
    pointerEvents: 'none',
    margin: '0',
    padding: '0',
    border: '0',
  });
  document.body.appendChild(frame);
  return frame;
}

async function settleAssets(): Promise<void> {
  await document.fonts.ready;
  await Promise.allSettled(Array.from(document.images, (image) => image.decode()));
}

/**
 * Rests the pointer on the bottom-left corner of the page
 * (tests/visual/commands.ts), so a hover left by the previous render does
 * not leak into the next one.
 */
async function parkPointer(): Promise<void> {
  await commands.parkPointer();
}

/** Where the parked pointer is, in the test page. */
function parkedElement(): Element | null {
  const element = document.elementFromPoint(0, window.innerHeight - 1);
  return element === document.body || element === document.documentElement ? null : element;
}

/** The deepest element under the pointer that the story rendered, or `null`. */
function hoveredElement(): Element | null {
  const hovered = document.body.querySelectorAll(':hover');
  return hovered.item(hovered.length - 1);
}

function describeElement(element: Element | null): string {
  if (element === null) return 'nothing';
  const id = element.id === '' ? '' : `#${element.id}`;
  return `<${element.tagName.toLowerCase()}${id}>`;
}

function nextTick(): Promise<void> {
  return new Promise(function afterAFrameOrSo(resolve) {
    setTimeout(resolve, 16);
  });
}

/** How long the browser may take to show the pointer where it was moved. */
const POINTER_SETTLE_TIMEOUT = 5_000;

/**
 * Waits until what is hovered is what the capture expects: the target for
 * `hover`; otherwise whatever is under the parked pointer, which is nothing
 * the story rendered or a backdrop or panel that covers the corner. A
 * browser may update `:hover` some time after the pointer moved — Firefox,
 * measured in the pinned container, painted captures with the previous
 * state — so the capture never trusts the move alone. Polled with timers,
 * not animation frames, which a page in the background gets few of. When the
 * pointer should be parked and what it hovers is not, it is parked again.
 */
async function untilPointerSettles(state: VisualState | undefined, target: string | undefined) {
  const deadline = performance.now() + POINTER_SETTLE_TIMEOUT;
  const element = state === 'hover' ? stateTarget(target) : null;
  for (;;) {
    const settled =
      element === null ? hoveredElement() === parkedElement() : element.matches(':hover');
    if (settled) break;
    if (performance.now() > deadline) {
      throw new Error(
        element === null
          ? `The pointer hovered ${describeElement(hoveredElement())} instead of ${describeElement(parkedElement())} once parked.`
          : `${describeElement(element)} was never hovered after the pointer was moved over it.`,
      );
    }
    if (element === null) await parkPointer();
    await nextTick();
  }
  // One more turn so the style of the settled state is the one painted.
  await nextTick();
}

/**
 * Where the story renders. The id is Storybook's, so .storybook/preview.css
 * gives it the same base typography as in the Storybook people browse. Like
 * Storybook's `padded` and `centered` layouts it keeps 1rem around the story,
 * room for focus rings and shadows; unlike them it shrinks to the story's
 * width, so the capture is cropped to the component and not to the screen.
 * A `fullscreen` story keeps the whole width, with no padding.
 */
function createCanvas(layout: unknown): HTMLElement {
  const canvas = document.createElement('div');
  canvas.id = 'storybook-root';
  if (layout !== 'fullscreen') {
    canvas.style.width = 'fit-content';
    canvas.style.padding = '1rem';
  }
  return canvas;
}

/**
 * The element a state is applied to: the story's `target` selector, or the
 * first element the story rendered that the keyboard reaches with Tab —
 * document order, `tabindex` 0 or more, not disabled, visible. A visually
 * hidden form input (Base UI keeps one next to its Checkbox / Switch button,
 * with `tabindex="-1"`) is not reachable, so the button is the one chosen.
 */
function stateTarget(target: string | undefined): HTMLElement {
  if (target !== undefined) {
    const element = document.body.querySelector(target);
    if (!(element instanceof HTMLElement)) {
      throw new Error(`parameters.visual.target "${target}" matched no element of the story.`);
    }
    return element;
  }
  for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
    if (element.tabIndex < 0) continue;
    if (element.matches(':disabled')) continue;
    if (!isCapturable(element)) continue;
    const box = element.getBoundingClientRect();
    if (box.width > 1 && box.height > 1) return element;
  }
  throw new Error(
    'The story rendered no element the keyboard can reach to hover or focus. Name one with parameters.visual.target.',
  );
}

/**
 * Puts the target in the state, the way a person would: the real pointer
 * over it for `hover`; for `focus`, a key press first, so the focus that
 * follows counts as keyboard focus and `:focus-visible` matches, as it does
 * after Tab.
 */
async function applyState(state: VisualState, target: string | undefined): Promise<void> {
  const element = stateTarget(target);
  if (state === 'hover') {
    await userEvent.hover(element);
    return;
  }
  await userEvent.keyboard('{Shift}');
  element.focus();
  if (!element.matches(':focus-visible')) {
    throw new Error(
      `The ${element.tagName.toLowerCase()} chosen for "focus" did not take keyboard focus (:focus-visible).`,
    );
  }
}

// What an ignored element is painted with: a flat colour no Pharos token
// uses, so a masked area is easy to tell apart in a capture.
const IGNORE_COLOR = '#ff00ff';

/**
 * Paints a flat box over every element of the story's `ignore` selectors, so
 * what they show is the same in every capture; their size and position still
 * count. Drawn on the page rather than through the screenshot's `mask`
 * option, which left the elements unmasked in this setup (an element inside
 * the test iframe). A selector that matches nothing fails the story: it is a
 * typo, or the element is gone and the selector should go too.
 */
function paintOverIgnored(selectors: readonly string[]): HTMLElement[] {
  const elements = selectors.flatMap(function elementsOf(selector) {
    const found = Array.from(document.body.querySelectorAll(selector));
    if (found.length === 0) {
      throw new Error(`parameters.visual.ignore "${selector}" matched no element of the story.`);
    }
    return found;
  });
  return elements.map(function paintOver(element) {
    const box = element.getBoundingClientRect();
    const cover = document.createElement('div');
    cover.setAttribute(FRAME_ATTRIBUTE, '');
    Object.assign(cover.style, {
      position: 'absolute',
      left: `${box.left + window.scrollX}px`,
      top: `${box.top + window.scrollY}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      background: IGNORE_COLOR,
      zIndex: '2147483647',
      pointerEvents: 'none',
      margin: '0',
      padding: '0',
      border: '0',
    });
    document.body.appendChild(cover);
    return cover;
  });
}

async function captureOne(
  story: ComposedStory,
  capture: VisualCapture,
  options: CaptureOptions,
): Promise<void> {
  await page.viewport(capture.settings.width, BASE_SCREEN.height);
  await parkPointer();
  window.scrollTo(0, 0);
  const canvas = createCanvas(story.parameters.layout);
  document.body.appendChild(canvas);
  const leftovers: Element[] = [canvas];
  // `finally`, not a result: whatever happens to this capture, the next one —
  // and the next story — must start from a page without this one's canvas,
  // frame, frozen motion, direction, emulated preference or safe area.
  const reducedMotion = capture.settings.reducedMotion === true;
  const { safeArea } = capture.settings;
  const documentDirection = document.documentElement.getAttribute('dir');
  try {
    if (capture.settings.direction === 'rtl') document.documentElement.setAttribute('dir', 'rtl');
    if (reducedMotion) {
      await commands.emulateReducedMotion(true);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        throw new Error('The browser did not take the reduced-motion preference.');
      }
    }
    if (safeArea !== undefined) await commands.emulateSafeArea(safeArea);
    await story.run({ canvasElement: canvas });
    await settleAssets();
    if (capture.state !== undefined) await applyState(capture.state, options.target);
    await untilPointerSettles(capture.state, options.target);
    leftovers.push(freezeMotion());
    const frame = placeFrame(canvas);
    leftovers.push(frame, ...paintOverIgnored(options.ignore));
    // Through a locator, not the element: Vitest compares a locator's
    // screenshot once, while an element is retried until the hook times out.
    // Merged over the project's comparison settings (vitest.config.ts).
    await expect
      .element(page.elementLocator(frame))
      .toMatchScreenshot(
        capture.reference,
        options.threshold === undefined
          ? undefined
          : { comparatorName: 'pixelmatch', comparatorOptions: { threshold: options.threshold } },
      );
  } finally {
    for (const leftover of leftovers) leftover.remove();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (documentDirection === null) document.documentElement.removeAttribute('dir');
    else document.documentElement.setAttribute('dir', documentDirection);
    if (reducedMotion) await commands.emulateReducedMotion(false);
    if (safeArea !== undefined) await commands.emulateSafeArea(null);
  }
}

beforeAll(async function prepareThePage() {
  // The test page's default 8px body margin is not part of any story.
  addStyle('body { margin: 0; }');
  // Fonts load lazily, on first use; load every declared face up front so no
  // capture can paint with a fallback font while one is still arriving.
  await Promise.allSettled(Array.from(document.fonts, (face) => face.load()));
  await document.fonts.ready;
});

/** The engine this project captures in (vitest.config.ts, one instance per engine). */
function currentEngine(): VisualEngine {
  const engine = server.browser;
  if (!isVisualEngine(engine)) {
    throw new Error(`The visual tests do not capture in "${engine}".`);
  }
  return engine;
}

function failureMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

afterEach(async function captureStory(context: TestContext & { story?: ComposedStory }) {
  const { story, task } = context;
  if (!story) return;
  const plan = planVisualCapture(story.id, story.parameters.visual);
  const captures = plannedCaptures(story.id, plan, currentEngine());
  const options: CaptureOptions = plan.kind === 'capture' ? plan : { ignore: [] };
  // Before anything can fail: the reporter needs every story's references,
  // also those of a story whose test failed, to tell orphans from the rest.
  await recordArtifact(task, {
    type: 'pharos-visual:plan',
    references: captures.map((capture) => capture.reference),
  } satisfies VisualPlanArtifact);
  if (task.result?.state === 'fail') return;
  // Every capture is taken even after one fails, so the check reports — and
  // the artifacts carry — every difference at once, not one per push.
  const failures: string[] = [];
  for (const capture of captures) {
    const [outcome] = await Promise.allSettled([captureOne(story, capture, options)]);
    if (outcome.status === 'fulfilled') continue;
    const message = failureMessage(outcome.reason);
    const what =
      capture.state === undefined
        ? `Mode "${capture.mode}" in ${capture.engine}`
        : `Mode "${capture.mode}", ${capture.state}, in ${capture.engine}`;
    failures.push(`${what} (${capture.reference}):\n${message}`);
    await recordArtifact(task, {
      type: 'pharos-visual:failure',
      reference: capture.reference,
      storyId: story.id,
      engine: capture.engine,
      mode: capture.mode,
      ...(capture.state === undefined ? {} : { state: capture.state }),
      message,
    } satisfies VisualFailureArtifact);
  }
  if (failures.length > 0) {
    throw new Error(failures.join('\n\n'));
  }
});
