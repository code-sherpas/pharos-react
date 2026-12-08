'use client';

import {
  useCallback,
  useEffect,
  useState,
  type ComponentPropsWithoutRef,
  type FocusEvent,
} from 'react';
import { cn } from '../lib/cn';
import styles from './ScrollArea.module.css';

/**
 * Either `aria-label` or `aria-labelledby` is required at the type level: while
 * it overflows the zone is a region, and an unnamed region cannot be told apart
 * from the rest of the page.
 */
type ScrollAreaRequiredName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-label'?: never; 'aria-labelledby': string };

export type ScrollAreaProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'aria-label' | 'aria-labelledby' | 'role' | 'tabIndex'
> &
  ScrollAreaRequiredName;

/** Where the zone's content lies past what it shows. */
interface Overflow {
  /** The content is taller than the zone. */
  readonly scrollable: boolean;
  /** Some content lies above what is shown. */
  readonly top: boolean;
  /** Some content lies below what is shown. */
  readonly bottom: boolean;
}

const FITS: Overflow = { scrollable: false, top: false, bottom: false };

/**
 * How far, in CSS pixels, the content must run past an edge to count. Zoom
 * and fractional layouts leave the scroll position a fraction short of the
 * end; that is not content left to read.
 */
const TOLERANCE = 1;

/** Where the content of the scrolling element lies past what it shows. */
function measureOverflow(viewport: HTMLElement): Overflow {
  const hidden = viewport.scrollHeight - viewport.clientHeight;
  if (hidden <= TOLERANCE) return FITS;
  return {
    scrollable: true,
    top: viewport.scrollTop > TOLERANCE,
    bottom: hidden - viewport.scrollTop > TOLERANCE,
  };
}

function sameOverflow(a: Overflow, b: Overflow): boolean {
  return a.scrollable === b.scrollable && a.top === b.top && a.bottom === b.bottom;
}

/**
 * Keeps the zone's {@link Overflow} up to date: when it scrolls, when it or
 * its content change size (a window resized, zoom, an image loaded) and when
 * children mount.
 */
function useOverflow(viewport: HTMLElement | null): Overflow {
  const [overflow, setOverflow] = useState<Overflow>(FITS);

  useEffect(
    function trackOverflow() {
      if (viewport === null) return;
      const zone = viewport;

      function measure() {
        const next = measureOverflow(zone);
        setOverflow(function keepWhenUnchanged(current) {
          return sameOverflow(current, next) ? current : next;
        });
      }

      const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);

      function observeSizes() {
        if (sizes !== null) {
          sizes.disconnect();
          sizes.observe(zone);
          for (const child of Array.from(zone.children)) sizes.observe(child);
        }
        measure();
      }

      const content =
        typeof MutationObserver === 'undefined' ? null : new MutationObserver(observeSizes);
      content?.observe(zone, { childList: true, subtree: true, characterData: true });
      zone.addEventListener('scroll', measure, { passive: true });
      observeSizes();
      return function stopTracking() {
        zone.removeEventListener('scroll', measure);
        content?.disconnect();
        sizes?.disconnect();
      };
    },
    [viewport],
  );

  return overflow;
}

/**
 * The browser reveals a control that takes the focus only as far as it sees
 * fit, which can leave it under an edge's shadow. Bring the whole control
 * clear of the shadows (the zone's `scroll-padding`) when it fits there.
 */
function revealFocusedControl(event: FocusEvent<HTMLDivElement>) {
  const target = event.target;
  if (target === event.currentTarget || typeof target.scrollIntoView !== 'function') return;
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/**
 * A zone of limited height whose content scrolls inside it, without moving the
 * page — a conversation, a list, a long text — that shows, without the person
 * having to try, that there is more content and on which side.
 *
 * - **The system's scrollbar stays.** Pharos never hides it nor draws one of
 *   its own: it says how much content there is and where the person is, in the
 *   size and the behaviour the person's system and settings give it (always
 *   shown on Windows or when macOS is set so, high contrast). That is why this
 *   atom is not built on Base UI `ScrollArea`, which always replaces it.
 * - **A shadow on each edge past which content remains** (pharos-tokens
 *   `shadow.scroll-edge-top` / `shadow.scroll-edge-bottom`), only while some
 *   remains on that side: for macOS and phones, where the bar is hidden until
 *   the person scrolls. It is painted over the content, lets clicks through,
 *   fades in and out by its opacity — nothing moves — and is not announced:
 *   the content is all in the DOM.
 * - **The keyboard and screen readers reach it while it overflows.** Then the
 *   scrolling element takes `tabindex="0"` (arrows, Page Up, Page Down, Home
 *   and End scroll it), a visible focus ring, `role="region"` and the name the
 *   consumer gives it — required by the type, so an unnamed zone does not
 *   compile. While its content fits, it is a plain `div`: nothing to reach.
 * - **A control focused near an edge is never left under the shadow**
 *   (WCAG 2.4.11): the zone's `scroll-padding` is the shadow's size, and the
 *   control is scrolled clear of it.
 *
 * Its state is exposed on the scrolling element with stable attributes, the
 * same ones Dialog, AlertDialog, Sheet and SidePanel use:
 * `data-pharos-scrollable` while the content is taller than the zone,
 * `data-pharos-overflow-top` while some lies above what is shown and
 * `data-pharos-overflow-bottom` while some lies below. They are measured again
 * whenever the zone scrolls, or the zone or its content change size.
 *
 * The zone's height is the consumer's (a `height` or `max-height` through
 * `className` or `style`). Following the end as content arrives, a "go to the
 * end" control or announcing new messages belong to a conversation, not to
 * this atom.
 *
 * @example
 * <ScrollArea aria-label="Brief summary" style={{ maxHeight: '20rem' }}>
 *   <p>…</p>
 * </ScrollArea>
 */

export function ScrollArea({
  className,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...rest
}: ScrollAreaProps) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const viewportRef = useCallback(function keepViewport(element: HTMLDivElement | null) {
    setViewport(element);
  }, []);
  const overflow = useOverflow(viewport);

  return (
    <div data-pharos-slot="scroll-area" className={cn(styles.root, className)} {...rest}>
      <div
        ref={viewportRef}
        data-pharos-slot="scroll-area-viewport"
        className={styles.viewport}
        // A region, reachable and named, only while there is something to
        // scroll: a name on a plain `div` is not announced (and axe flags it).
        role={overflow.scrollable ? 'region' : undefined}
        tabIndex={overflow.scrollable ? 0 : undefined}
        aria-label={overflow.scrollable ? ariaLabel : undefined}
        aria-labelledby={overflow.scrollable ? ariaLabelledBy : undefined}
        data-pharos-scrollable={overflow.scrollable ? '' : undefined}
        data-pharos-overflow-top={overflow.top ? '' : undefined}
        data-pharos-overflow-bottom={overflow.bottom ? '' : undefined}
        onFocus={revealFocusedControl}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        data-pharos-slot="scroll-area-shadow"
        data-pharos-edge="top"
        className={cn(styles.edge, styles.edgeTop)}
      />
      <div
        aria-hidden="true"
        data-pharos-slot="scroll-area-shadow"
        data-pharos-edge="bottom"
        className={cn(styles.edge, styles.edgeBottom)}
      />
    </div>
  );
}

ScrollArea.displayName = 'ScrollArea';
