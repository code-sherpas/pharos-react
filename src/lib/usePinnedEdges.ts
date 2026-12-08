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
 *   become the panel's `scroll-padding`, which the browser honours when it
 *   reveals the focus, and a control that takes the focus is scrolled wholly
 *   into the body when it fits there.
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

      /** Which sides of the panel have content past what it shows. */
      function markOverflow(): boolean {
        const overflow = measureOverflow(panel);
        panel.toggleAttribute(SCROLLABLE, overflow.scrollable);
        panel.toggleAttribute(OVERFLOW_TOP, overflow.top);
        panel.toggleAttribute(OVERFLOW_BOTTOM, overflow.bottom);
        return overflow.scrollable;
      }

      function measure() {
        panel.style.setProperty(HEADER_SIZE, `${header?.offsetHeight ?? 0}px`);
        panel.style.setProperty(FOOTER_SIZE, `${footer?.offsetHeight ?? 0}px`);
        // Scrollable first: it decides the edges' look, and so their size.
        const scrollable = markOverflow();
        panel.toggleAttribute(UNPINNED, scrollable && leavesTooLittleRoom(panel, header, footer));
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
       * The browser reveals a control that takes the focus only as far as it
       * sees fit: for a textarea, only its caret, which can leave the rest of
       * the field under the pinned footer. Bring the whole control into the
       * body, clear of the edges and of their shadows (the scroll-padding),
       * when it fits there.
       */
      function revealFocusedControl(event: FocusEvent) {
        const target = event.target;
        if (
          !(target instanceof HTMLElement) ||
          target === panel ||
          typeof target.scrollIntoView !== 'function'
        ) {
          return;
        }
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        shareTheRoomLeft(target);
      }

      /**
       * A control that fits between the pinned edges, but not with the room
       * the scroll-padding asks for on both sides, is aligned by the browser
       * to the top of that room, which can leave its end under the footer.
       * Keep it wholly between the edges, with what room there is shared
       * above and below. A control in the header or the footer, or taller
       * than the body, is left where the browser put it.
       */
      function shareTheRoomLeft(control: HTMLElement) {
        if (panel.hasAttribute(UNPINNED)) return;
        if (header?.contains(control) || footer?.contains(control)) return;
        const box = control.getBoundingClientRect();
        const shown = panel.getBoundingClientRect();
        const top = header?.getBoundingClientRect().bottom ?? shown.top + panel.clientTop;
        const bottom =
          footer?.getBoundingClientRect().top ?? shown.top + panel.clientTop + panel.clientHeight;
        const room = bottom - top - box.height;
        if (room < 0 || (box.top >= top - 1 && box.bottom <= bottom + 1)) return;
        panel.scrollTop += box.top - (top + room / 2);
      }

      const content = new MutationObserver(observeLayout);
      content.observe(panel, { childList: true, subtree: true });
      panel.addEventListener('focusin', revealFocusedControl);
      panel.addEventListener('scroll', markOverflow, { passive: true });
      observeLayout();
      return function stopPinning() {
        panel.removeEventListener('focusin', revealFocusedControl);
        panel.removeEventListener('scroll', markOverflow);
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
