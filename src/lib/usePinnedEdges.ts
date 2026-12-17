import { useEffect } from 'react';
import { tokens } from '@code-sherpas/pharos-tokens';
import { measureOverflow, OVERFLOW_BOTTOM, OVERFLOW_TOP } from './overflow';

/** Where a panel's pinned header and footer are found. */
export interface PinnedEdgeSlots {
  /** Selector of the header that sticks to the panel's top edge. */
  header: string;
  /** Selector of the footer that sticks to the panel's bottom edge. */
  footer: string;
}

/**
 * Sizes of the pinned header and footer, read by the panel's CSS as its
 * `scroll-padding`.
 */
const HEADER_SIZE = '--pinned-header-size';
const FOOTER_SIZE = '--pinned-footer-size';

/** Present on the panel while its content is taller than the panel. */
const SCROLLABLE = 'data-pharos-scrollable';

/**
 * Present on the panel while the header and the footer would leave the body
 * less than {@link MIN_BODY_HEIGHT}: then nothing is pinned and the whole panel
 * scrolls, so all of its content stays reachable.
 */
const UNPINNED = 'data-pharos-unpinned';

/**
 * The least room the pinned header and footer must leave the scrolling body
 * (pharos-tokens `spacing.12`, 3rem). In a window lower than that — a long
 * title and actions that wrap, at 400 % zoom — pinning them would hide the
 * content between them for good.
 */
const MIN_BODY_HEIGHT = tokens.spacing['12'];

/**
 * How long the body is held where it rested once a control in a pinned edge
 * takes the focus: at least this many frames and milliseconds, and until the
 * panel's opening motion has ended. WebKit reveals such a control by
 * scrolling the body to where the sticky edge lies in the flow (its end, for
 * the footer), and it can do so in a later frame than the one the panel
 * placed the body in: measured in CI, 42 ms (about three frames) after.
 */
const HOLD_FRAMES = 6;
const HOLD_MS = 200;

/** The browser's default root font size (`medium`), when it cannot be read. */
const DEFAULT_ROOT_FONT_SIZE = 16;

/** A length from pharos-tokens (`rem` or `px`) in CSS pixels. */
function toPixels(length: string): number {
  const value = parseFloat(length);
  if (!length.endsWith('rem')) return value;
  const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return value * (Number.isFinite(rootFontSize) ? rootFontSize : DEFAULT_ROOT_FONT_SIZE);
}

/**
 * Whether the focus that `control` just took comes from pressing `pressed`
 * with a pointer, on the control itself or right beside it: the press landed
 * on the control (or inside it), or on a label that holds it, whose click
 * hands it the focus. A label that names a control elsewhere (`for`) hands
 * the focus to something that may be out of sight, and only once its click
 * is over: that focus is placed, as a script's would be.
 */
function isFocusOfThePress(control: HTMLElement, pressed: Element): boolean {
  if (control.contains(pressed)) return true;
  const label = pressed.closest('label');
  return label !== null && label.contains(control);
}

/**
 * The motions that move `panel` as a whole while they run — its opening
 * slide or scale, or an inline SidePanel growing around its body: the
 * finite animations and transitions running on it or on what holds it.
 */
function motionAround(panel: HTMLElement): Animation[] {
  const running: Animation[] = [];
  for (let node: Element | null = panel; node !== null; node = node.parentElement) {
    if (typeof node.getAnimations !== 'function') return running;
    for (const animation of node.getAnimations()) {
      const end = Number(animation.effect?.getComputedTiming().endTime ?? Infinity);
      if (animation.playState === 'running' && Number.isFinite(end)) running.push(animation);
    }
  }
  return running;
}

/** The panel's own scroll position, read and written past any watcher. */
interface ScrollPosition {
  get(): number;
  set(top: number): void;
}

/** The `scrollTop` accessor the panel inherits (Element's, in a browser). */
function scrollTopOf(panel: HTMLElement): ScrollPosition {
  let owner: object | null = Object.getPrototypeOf(panel) as object | null;
  let accessor: PropertyDescriptor | undefined;
  while (owner !== null && accessor === undefined) {
    accessor = Object.getOwnPropertyDescriptor(owner, 'scrollTop');
    owner = Object.getPrototypeOf(owner) as object | null;
  }
  const get = accessor?.get;
  const set = accessor?.set;
  return {
    get() {
      return get === undefined ? panel.scrollTop : (get.call(panel) as number);
    },
    set(top: number) {
      if (set === undefined) panel.scrollTop = top;
      else set.call(panel, top);
    },
  };
}

const SCRIPT_SCROLLS = ['scrollTo', 'scroll', 'scrollBy'] as const;

/**
 * Calls `scripted` the first time a script scrolls `panel` — through its
 * `scrollTop`, `scrollTo`, `scroll` or `scrollBy` — and then lets the scroll
 * happen. The browser's own scrolls (revealing the focus, anchoring) do not
 * go through them. Returns what stops watching, which puts the panel's own
 * members back.
 */
function watchScriptScrolls(
  panel: HTMLElement,
  position: ScrollPosition,
  scripted: () => void,
): () => void {
  Object.defineProperty(panel, 'scrollTop', {
    configurable: true,
    get() {
      return position.get();
    },
    set(top: number) {
      scripted();
      position.set(top);
    },
  });
  for (const name of SCRIPT_SCROLLS) {
    const inherited = panel[name] as ((...args: unknown[]) => void) | undefined;
    if (typeof inherited !== 'function') continue;
    Object.defineProperty(panel, name, {
      configurable: true,
      writable: true,
      value: function scrollByScript(...args: unknown[]) {
        scripted();
        inherited.apply(panel, args);
      },
    });
  }
  return function stopWatching() {
    Reflect.deleteProperty(panel, 'scrollTop');
    for (const name of SCRIPT_SCROLLS) Reflect.deleteProperty(panel, name);
  };
}

/** Whether pinning the header and the footer would leave the body too little room. */
function leavesTooLittleRoom(
  panel: HTMLElement,
  header: HTMLElement | null,
  footer: HTMLElement | null,
): boolean {
  const pinned = (header?.offsetHeight ?? 0) + (footer?.offsetHeight ?? 0);
  return panel.clientHeight - pinned < toPixels(MIN_BODY_HEIGHT);
}

/**
 * A panel whose header sticks to its top and whose footer sticks to its
 * bottom, so that only what lies between them scrolls (Dialog, AlertDialog,
 * Sheet on its four sides, SidePanel in its modal form, which is a Sheet, and
 * the scrolling body of SidePanel's inline form).
 *
 * - A control the keyboard reaches while it sits under the header or the
 *   footer is still inside the scrolling panel, so the browser would not
 *   scroll it into view and it would stay hidden (WCAG 2.4.11). Their sizes
 *   become the panel's `scroll-padding`, and a control that takes the focus
 *   is scrolled wholly into the body when it fits there, as little as it
 *   takes from where the body was, the same in every browser: see
 *   `revealFocusedControl`. When the header or the footer later changes
 *   size, the focused control is revealed again against their new size, and
 *   one placed while the panel still moves (its opening motion) is placed
 *   again once the motion ends, where WebKit's measures mid-motion were off.
 *   A control that takes the focus because a pointer pressed it (or the
 *   label that holds it) is left where it is: it is already in sight under the pointer,
 *   and moving the content in the middle of the press could make the press
 *   end on something else and lose its click. Any other focus is placed:
 *   the keyboard's, a layer's initial focus, a script's.
 * - While the content is taller than the panel it carries
 *   `data-pharos-scrollable`; with room to spare the panel looks as it always
 *   did. While some content lies above what it shows it carries
 *   `data-pharos-overflow-top`, and while some lies below,
 *   `data-pharos-overflow-bottom` — the same attributes and the same measure
 *   as ScrollArea — and the panel's edge shadow on that side shows
 *   (`LayerScrollEdgeShadow`): under the pinned header, over the pinned
 *   footer, or on the panel's own edge where nothing is pinned there.
 * - While it scrolls and the header and footer would leave the body less than
 *   3rem (`spacing.12`), it carries `data-pharos-unpinned`: nothing is pinned
 *   and the whole panel scrolls, so every part of it stays reachable.
 *   Whether the edges are pinned does not change their size, so the two
 *   states never flip back and forth.
 *
 * They are measured again whenever the panel scrolls, whenever the panel, its
 * children, the header or the footer change size, and whenever children mount
 * (a header or footer can mount after the panel opens).
 */
export function usePinnedEdges(popup: HTMLElement | null, slots: PinnedEdgeSlots): void {
  const { header: headerSelector, footer: footerSelector } = slots;
  useEffect(
    function pinEdges() {
      if (
        popup === null ||
        typeof ResizeObserver === 'undefined' ||
        typeof MutationObserver === 'undefined'
      ) {
        return;
      }
      const panel = popup;
      const page = panel.ownerDocument;
      let header: HTMLElement | null = null;
      let footer: HTMLElement | null = null;

      // The sizes last given to the scroll padding (-1: not measured yet).
      let headerSize = -1;
      let footerSize = -1;
      // Where the body rested before the focus moved: the last position a
      // scroll event reported. The browser's own scroll for the focus has not
      // reported yet when `focusin` arrives.
      let restingScrollTop = panel.scrollTop;
      let pendingReveal = 0;
      // What a pointer is pressing inside the panel, from its `pointerdown`
      // until its release has done what it does (null: no press), and with
      // which kind of pointer.
      let pressed: Element | null = null;
      let pressedWith = '';
      let pressEnd = 0;
      // The control whose focus the panel placed: the one it places again
      // when the edges change size. A control focused by a pointer is never
      // placed.
      let placedControl: HTMLElement | null = null;
      // How many times the panel has placed a control: a placement waiting
      // for the motion to end gives way to any later one.
      let placements = 0;
      let stopped = false;
      // Ends the hold of the body for a control in a pinned edge, if any.
      let stopHolding = function notHolding() {};

      /** Which sides of the panel have content past what it shows. */
      function markOverflow(): boolean {
        const overflow = measureOverflow(panel);
        panel.toggleAttribute(SCROLLABLE, overflow.scrollable);
        panel.toggleAttribute(OVERFLOW_TOP, overflow.top);
        panel.toggleAttribute(OVERFLOW_BOTTOM, overflow.bottom);
        return overflow.scrollable;
      }

      function measure() {
        // Scrollable first: it decides the edges' look, and so their size,
        // read below with that look applied.
        const scrollable = markOverflow();
        const nextHeaderSize = header?.offsetHeight ?? 0;
        const nextFooterSize = footer?.offsetHeight ?? 0;
        panel.style.setProperty(HEADER_SIZE, `${nextHeaderSize}px`);
        panel.style.setProperty(FOOTER_SIZE, `${nextFooterSize}px`);
        panel.toggleAttribute(UNPINNED, scrollable && leavesTooLittleRoom(panel, header, footer));
        const edgesResized =
          headerSize !== -1 && (nextHeaderSize !== headerSize || nextFooterSize !== footerSize);
        headerSize = nextHeaderSize;
        footerSize = nextFooterSize;
        // A control revealed against edges that have since grown (they take
        // their scrolling look once the body is found to scroll, which can
        // come after the focus) could now sit under them: reveal it again.
        if (edgesResized) revealAgain();
      }

      /** Whether `control` lies in the header or the footer. */
      function isInPinnedEdge(control: HTMLElement): boolean {
        return (header?.contains(control) ?? false) || (footer?.contains(control) ?? false);
      }

      /** The control inside the panel that has the focus, if any. */
      function focusedControl(): HTMLElement | null {
        const active = panel.ownerDocument.activeElement;
        return active instanceof HTMLElement && active !== panel && panel.contains(active)
          ? active
          : null;
      }

      /**
       * After the edges changed size: reveal the focused control again, but
       * only if it is still in sight in the panel. One the person scrolled
       * away from stays where they left it.
       */
      function revealAgain() {
        const control = focusedControl();
        if (control === null || control !== placedControl || pressed !== null) return;
        const view = panel.getBoundingClientRect();
        const box = control.getBoundingClientRect();
        const inSight = box.bottom > view.top && box.top < view.bottom;
        // Only the body moves: anything around it (the page, beside an
        // inline SidePanel) stays where the person left it.
        if (inSight) revealInBody(control, panel.scrollTop, false);
      }

      /**
       * Scrolls the body, from `from`, as little as it takes to bring the
       * whole of `control` between the pinned edges, with their room (the
       * scroll-padding beyond the edges' size, `spacing.4` in the layers'
       * CSS: the edge shadow's reach and the focus ring) around it. A control
       * that fits between the edges but not with all that room gets as much
       * of it as there is, shared above and below; one taller than the body
       * shows its top. The body's position is computed here and rounded to a whole
       * pixel, rather than left to `scrollIntoView`, which each browser
       * rounds and places its own way; it is computed in the panel's own
       * pixels, so a panel still scaled by its opening animation lands the
       * control where an unscaled one would. A control in the pinned header
       * or footer is already in view and scrolls nothing (WebKit used to
       * scroll the content for it). `aroundToo` lets `scrollIntoView` first
       * scroll what lies around the panel, for a control that just took the
       * focus.
       */
      function revealInBody(control: HTMLElement, from: number, aroundToo = true) {
        panel.scrollTop = from;
        const pinned = !panel.hasAttribute(UNPINNED);
        if (pinned && isInPinnedEdge(control)) {
          restingScrollTop = panel.scrollTop;
          holdBodyAt(control, panel.scrollTop);
          return;
        }
        // First for anything around the panel, or inside it around the
        // control, that must scroll too; then the body is put back and
        // placed here.
        if (aroundToo && typeof control.scrollIntoView === 'function') {
          control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          panel.scrollTop = from;
        }
        const style = getComputedStyle(panel);
        const view = panel.getBoundingClientRect();
        const scale =
          panel.offsetHeight > 0 && view.height > 0 ? view.height / panel.offsetHeight : 1;
        const headerEdge = pinned ? Math.max(0, headerSize) : 0;
        const footerEdge = pinned ? Math.max(0, footerSize) : 0;
        // In the panel's own pixels, from the top of what it shows.
        const edgeTop = headerEdge;
        const edgeBottom = panel.clientHeight - footerEdge;
        let roomTop = Math.max(0, (parseFloat(style.scrollPaddingTop) || 0) - headerEdge);
        let roomBottom = Math.max(0, (parseFloat(style.scrollPaddingBottom) || 0) - footerEdge);
        const box = control.getBoundingClientRect();
        const boxTop = (box.top - view.top) / scale - panel.clientTop;
        const boxHeight = box.height / scale;
        const spare = edgeBottom - edgeTop - boxHeight;
        if (spare >= 0 && roomTop + roomBottom > spare) {
          const share = spare / (roomTop + roomBottom);
          roomTop *= share;
          roomBottom *= share;
        }
        const viewTop = edgeTop + roomTop;
        const viewBottom = edgeBottom - roomBottom;
        let distance = 0;
        if (spare < 0 || boxTop < viewTop) distance = boxTop - viewTop;
        else if (boxTop + boxHeight > viewBottom) distance = boxTop + boxHeight - viewBottom;
        panel.scrollTop = Math.round(from + distance);
        // Where the body rests now: the scroll event that reports it comes a
        // frame later, and a focus moving again before then starts from here.
        restingScrollTop = panel.scrollTop;
        placeAgainOnceStill(control);
      }

      /**
       * While the panel moves — its opening slide or scale — WebKit reads a
       * running transition afresh at every measure, even within one frame,
       * so the panel's box and the control's, read one after the other, come
       * from two moments of the motion: a Sheet sliding up from the bottom
       * moved its control up to 3px off its place. A control placed while
       * the panel moves is placed again once the motion ends, from where it
       * was placed, unless something moved since: the focus, a press, the
       * person's scroll or a later placement. Where the measures were exact
       * (Chromium, Firefox) that moves nothing.
       */
      function placeAgainOnceStill(control: HTMLElement) {
        placements += 1;
        const motion = motionAround(panel);
        if (motion.length === 0) return;
        const placement = placements;
        const placedAt = panel.scrollTop;
        /** Whether nothing moved since the control was placed. */
        function untouched() {
          return (
            !stopped &&
            placement === placements &&
            control === placedControl &&
            focusedControl() === control &&
            pressed === null &&
            panel.scrollTop === placedAt
          );
        }
        // A motion cancelled or redirected midway (a style change retargets
        // a transition) settles without finishing while the panel may still
        // move: once every one has settled, what still runs is waited for.
        function waitForStillness(running: Animation[]) {
          Promise.allSettled(
            running.map(function motionEnds(animation) {
              return animation.finished;
            }),
          ).then(function placeOnceStill() {
            if (!untouched()) return;
            const stillRunning = motionAround(panel);
            if (stillRunning.length > 0) {
              waitForStillness(stillRunning);
              return;
            }
            revealInBody(control, placedAt, false);
          });
        }
        waitForStillness(motion);
      }

      /**
       * A control in a pinned edge is in view wherever the body is, so the
       * body stays where it rested. WebKit still scrolls the body for it, to
       * where the sticky edge lies in the flow, and not always before the
       * frame in which the panel put the body back: in CI, up to 42 ms after
       * it, and a Dialog that opened with the focus on its footer's button
       * then showed the end of its text instead of its start. So, for a few
       * frames after such a focus and until the opening motion ends, a
       * scroll the browser makes on its own is undone. The person's scroll
       * ends the hold (a wheel, a touch, a key or a press), and so does a
       * script's: it goes through the panel's `scrollTop`, `scrollTo`,
       * `scroll` or `scrollBy`, which the browser's own reveal does not, so
       * while the hold lasts those are watched on the panel itself.
       */
      function holdBodyAt(control: HTMLElement, at: number) {
        stopHolding();
        placements += 1;
        const placement = placements;
        const since = performance.now();
        let frames = 0;
        let frame = 0;
        const position = scrollTopOf(panel);
        function held(): boolean {
          return (
            !stopped &&
            placement === placements &&
            control === placedControl &&
            focusedControl() === control &&
            pressed === null &&
            !panel.hasAttribute(UNPINNED)
          );
        }
        function putBack() {
          if (!held()) {
            release();
            return;
          }
          if (position.get() !== at) {
            position.set(at);
            restingScrollTop = at;
          }
        }
        function countFrame() {
          frames += 1;
          const done =
            frames >= HOLD_FRAMES &&
            performance.now() - since >= HOLD_MS &&
            motionAround(panel).length === 0;
          if (done || !held()) {
            release();
            return;
          }
          frame = requestAnimationFrame(countFrame);
        }
        const stopWatchingScripts = watchScriptScrolls(panel, position, release);
        function release() {
          stopWatchingScripts();
          panel.removeEventListener('scroll', putBack);
          panel.removeEventListener('wheel', release);
          panel.removeEventListener('touchstart', release);
          page.removeEventListener('keydown', release, { capture: true });
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
          stopHolding = function notHolding() {};
        }
        if (typeof requestAnimationFrame !== 'function') {
          release();
          return;
        }
        panel.addEventListener('scroll', putBack, { passive: true });
        panel.addEventListener('wheel', release, { passive: true });
        panel.addEventListener('touchstart', release, { passive: true });
        page.addEventListener('keydown', release, { capture: true });
        stopHolding = release;
        frame = requestAnimationFrame(countFrame);
      }

      function rememberRestingScroll() {
        restingScrollTop = panel.scrollTop;
      }

      const sizes = new ResizeObserver(measure);

      function observeLayout() {
        header = panel.querySelector<HTMLElement>(headerSelector);
        footer = panel.querySelector<HTMLElement>(footerSelector);
        sizes.disconnect();
        sizes.observe(panel);
        for (const child of Array.from(panel.children)) sizes.observe(child);
        if (header !== null) sizes.observe(header);
        if (footer !== null) sizes.observe(footer);
        measure();
      }

      /**
       * Browsers reveal a control that takes the focus each their own way:
       * Chromium and Firefox centre it before `focusin` and stop at the end
       * of the body; WebKit scrolls after `focusin`, for a Tab and for a
       * script's `focus()` on a control in a pinned edge, and not at all for
       * a script's `focus()` elsewhere; for a textarea only its caret is
       * revealed, which can leave the rest of the field under the pinned
       * footer. So the panel places it itself in the next frame, after the
       * browser's scroll and before the paint: from where the body rested
       * before the focus moved, as little as it takes to bring the whole
       * control into the body, clear of the edges and of their shadows (see
       * `revealInBody`). The same focus then lands in the same place in every
       * browser. A script that wants the body elsewhere sets it after that
       * frame: a scroll it makes in the same frame as the focus is replaced.
       */
      function revealFocusedControl(event: FocusEvent) {
        const target = event.target;
        if (!(target instanceof HTMLElement) || target === panel) return;
        if (pressed !== null && isFocusOfThePress(target, pressed)) {
          // Under the pointer, in the middle of its press: moving the content
          // now would move what is being pressed, and the press could end
          // elsewhere and lose its click. It is already in sight.
          cancelPendingReveal();
          placedControl = null;
          return;
        }
        revealAfterTheBrowser(target, restingScrollTop);
      }

      function cancelPendingReveal() {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(pendingReveal);
      }

      /**
       * A press starts inside the panel. It lasts until what its release
       * does has been handled — the click, and the focus a label hands its
       * control after the click event — or until it is cancelled, the
       * keyboard is used or another press starts. A mouse or a pen gives the
       * focus as it goes down and clicks as it comes up, in the same task as
       * `pointerup`; a finger gives both after it lifts, so a touch lasts
       * until its click (or `contextmenu`, for a long press).
       */
      function pressStarts(event: PointerEvent) {
        window.clearTimeout(pressEnd);
        pressed = event.target instanceof Element ? event.target : null;
        pressedWith = event.pointerType;
      }

      function pressIsReleased(event: PointerEvent) {
        if (pressed !== null && pressedWith !== 'touch' && event.pointerType !== 'touch') {
          pressEndsOnceHandled();
        }
      }

      function pressEnds() {
        window.clearTimeout(pressEnd);
        pressed = null;
      }

      function pressEndsOnceHandled() {
        window.clearTimeout(pressEnd);
        pressEnd = window.setTimeout(pressEnds, 0);
      }

      function revealAfterTheBrowser(control: HTMLElement, from: number) {
        placedControl = control;
        if (typeof requestAnimationFrame !== 'function') {
          revealInBody(control, from);
          return;
        }
        cancelAnimationFrame(pendingReveal);
        pendingReveal = requestAnimationFrame(function revealFromRest() {
          if (focusedControl() !== control) return;
          revealInBody(control, from);
        });
      }

      const content = new MutationObserver(observeLayout);
      content.observe(panel, { childList: true, subtree: true });
      panel.addEventListener('scroll', rememberRestingScroll, { passive: true });
      panel.addEventListener('focusin', revealFocusedControl);
      panel.addEventListener('scroll', markOverflow, { passive: true });
      // Capture: a press is known before anything inside handles it, and its
      // end even when a handler stops the event.
      panel.addEventListener('pointerdown', pressStarts, { capture: true });
      page.addEventListener('pointerup', pressIsReleased, { capture: true });
      page.addEventListener('click', pressEndsOnceHandled, { capture: true });
      page.addEventListener('auxclick', pressEndsOnceHandled, { capture: true });
      page.addEventListener('contextmenu', pressEndsOnceHandled, { capture: true });
      page.addEventListener('pointercancel', pressEnds, { capture: true });
      page.addEventListener('keydown', pressEnds, { capture: true });
      observeLayout();
      // The focus can move in before this runs (a dialog's initial focus):
      // its `focusin` was missed, and the browser may have scrolled the
      // content for it. A panel opens at its top: place it from there.
      const focusedOnOpen = focusedControl();
      if (focusedOnOpen !== null) revealAfterTheBrowser(focusedOnOpen, 0);
      return function stopPinning() {
        stopped = true;
        stopHolding();
        cancelPendingReveal();
        window.clearTimeout(pressEnd);
        panel.removeEventListener('scroll', rememberRestingScroll);
        panel.removeEventListener('focusin', revealFocusedControl);
        panel.removeEventListener('scroll', markOverflow);
        panel.removeEventListener('pointerdown', pressStarts, { capture: true });
        page.removeEventListener('pointerup', pressIsReleased, { capture: true });
        page.removeEventListener('click', pressEndsOnceHandled, { capture: true });
        page.removeEventListener('auxclick', pressEndsOnceHandled, { capture: true });
        page.removeEventListener('contextmenu', pressEndsOnceHandled, { capture: true });
        page.removeEventListener('pointercancel', pressEnds, { capture: true });
        page.removeEventListener('keydown', pressEnds, { capture: true });
        content.disconnect();
        sizes.disconnect();
        panel.style.removeProperty(HEADER_SIZE);
        panel.style.removeProperty(FOOTER_SIZE);
        panel.removeAttribute(SCROLLABLE);
        panel.removeAttribute(OVERFLOW_TOP);
        panel.removeAttribute(OVERFLOW_BOTTOM);
        panel.removeAttribute(UNPINNED);
      };
    },
    [popup, headerSelector, footerSelector],
  );
}
