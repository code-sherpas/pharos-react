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
 * For how long after the panel placed a focused control a small scroll is
 * still taken for the browser's own late reveal: until both this many
 * milliseconds and {@link LATE_REVEAL_FRAMES} frames have passed. Time, so a
 * 120Hz screen gets as long as a 60Hz one; frames, so a page that stops
 * painting for a while (a busy main thread) does not run out of it before
 * the browser has revealed anything.
 */
const LATE_REVEAL_MS = 100;
const LATE_REVEAL_FRAMES = 6;

/** The browser's default root font size (`medium`), when it cannot be read. */
const DEFAULT_ROOT_FONT_SIZE = 16;

/** A length from pharos-tokens (`rem` or `px`) in CSS pixels. */
function toPixels(length: string): number {
  const value = parseFloat(length);
  if (!length.endsWith('rem')) return value;
  const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return value * (Number.isFinite(rootFontSize) ? rootFontSize : DEFAULT_ROOT_FONT_SIZE);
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
 *   size, the focused control is revealed again against their new size.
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
      // The last control the panel placed, where, and the room it kept, for
      // a moment or until the person moves the body or the focus: see
      // `undoLateReveal`.
      let placed: {
        control: HTMLElement;
        scrollTop: number;
        room: number;
        at: number;
        frames: number;
      } | null = null;
      let frameCounter = 0;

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
        if (control === null) return;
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
       * scroll-padding beyond the edges' size) around it. A control that fits
       * between the edges but not with all that room gets as much of it as
       * there is, shared above and below; one taller than the body shows its
       * top. The body's position is computed here and rounded to a whole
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
          placed = null;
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
        placed = {
          control,
          scrollTop: panel.scrollTop,
          room: Math.max(roomTop, roomBottom),
          at: performance.now(),
          frames: 0,
        };
        countFrames(placed);
      }

      /** Counts the frames painted since `entry` was placed, up to the window's. */
      function countFrames(entry: NonNullable<typeof placed>) {
        if (typeof requestAnimationFrame !== 'function') return;
        cancelAnimationFrame(frameCounter);
        frameCounter = requestAnimationFrame(function countFrame() {
          entry.frames += 1;
          if (entry.frames < LATE_REVEAL_FRAMES) frameCounter = requestAnimationFrame(countFrame);
        });
      }

      /**
       * WebKit reveals a control reached with Tab on its own schedule, which
       * can come after the frame in which the panel placed it: its reveal then
       * moves the body by up to the room again (it keeps the scroll-padding
       * and a margin of its own). A scroll that moves the body that little
       * from where the panel placed the focused control, within
       * the window ({@link LATE_REVEAL_MS}), before the person has moved the body or the
       * focus, is that reveal: the body goes back. A larger scroll, a later
       * one, or any after the person's wheel, pointer, touch or key, is left
       * alone.
       */
      function undoLateReveal(): boolean {
        if (placed === null) return false;
        const { control, scrollTop, room, at, frames } = placed;
        const windowOver = performance.now() - at > LATE_REVEAL_MS && frames >= LATE_REVEAL_FRAMES;
        if (focusedControl() !== control || windowOver) {
          placed = null;
          return false;
        }
        const moved = Math.abs(panel.scrollTop - scrollTop);
        if (moved === 0) return false;
        placed = null;
        if (moved > room + 1) return false;
        panel.scrollTop = scrollTop;
        return true;
      }

      function rememberRestingScroll() {
        if (undoLateReveal()) return;
        restingScrollTop = panel.scrollTop;
      }

      /** The person moves the body or the focus: what they do next is theirs. */
      function forgetPlacement() {
        placed = null;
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
       * `revealInBody`). The
       * same focus then lands in the same place in every browser. A script
       * that wants the body elsewhere sets it after that frame: a scroll it
       * makes in the same frame as the focus is replaced.
       */
      function revealFocusedControl(event: FocusEvent) {
        const target = event.target;
        if (!(target instanceof HTMLElement) || target === panel) return;
        revealAfterTheBrowser(target, restingScrollTop);
      }

      function revealAfterTheBrowser(control: HTMLElement, from: number) {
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
      const personsInput = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const;
      for (const type of personsInput) {
        panel.addEventListener(type, forgetPlacement, { capture: true, passive: true });
      }
      observeLayout();
      // The focus can move in before this runs (a dialog's initial focus):
      // its `focusin` was missed, and the browser may have scrolled the
      // content for it. A panel opens at its top: place it from there.
      const focusedOnOpen = focusedControl();
      if (focusedOnOpen !== null) revealAfterTheBrowser(focusedOnOpen, 0);
      return function stopPinning() {
        if (typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(pendingReveal);
          cancelAnimationFrame(frameCounter);
        }
        panel.removeEventListener('scroll', rememberRestingScroll);
        panel.removeEventListener('focusin', revealFocusedControl);
        panel.removeEventListener('scroll', markOverflow);
        for (const type of personsInput) {
          panel.removeEventListener(type, forgetPlacement, { capture: true });
        }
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
