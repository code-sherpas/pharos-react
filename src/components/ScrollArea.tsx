'use client';

import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type FocusEvent,
  type Ref,
} from 'react';
import { cn } from '../lib/cn';
import { FITS, measureOverflow, sameOverflow, type Overflow } from '../lib/overflow';
import { ScrollEdgeShadow } from '../lib/ScrollEdgeShadow';
import styles from './ScrollArea.module.css';

/**
 * Either `aria-label` or `aria-labelledby` is required at the type level: while
 * it overflows the zone is a region, and an unnamed region cannot be told apart
 * from the rest of the page.
 */
type ScrollAreaRequiredName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-label'?: never; 'aria-labelledby': string };

/**
 * `className` and `style` size and frame the zone (its root). Every other prop
 * — `ref`, `id`, `onScroll`, `aria-describedby`, `data-*` … — goes to the
 * element that scrolls, the region: `ref` is how an application scrolls it
 * from code (following the end of a conversation is the application's).
 */
export type ScrollAreaProps = Omit<
  ComponentProps<'div'>,
  'aria-label' | 'aria-labelledby' | 'role' | 'tabIndex'
> &
  ScrollAreaRequiredName;

/** Gives the element to the consumer's ref too, whichever kind it is. */
function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref !== null && ref !== undefined) ref.current = value;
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
 * - **The keyboard and screen readers reach it while it overflows**, upwards,
 *   downwards or sideways. Then the scrolling element takes `tabindex="0"`
 *   (arrows, Page Up, Page Down, Home and End scroll it), a visible focus ring,
 *   `role="region"` and the name the consumer gives it — required by the type,
 *   so an unnamed zone does not compile. While its content fits, it is a plain
 *   `div`: nothing to reach. If it stops overflowing while it holds the focus
 *   (the window grows), it stays reachable until the focus leaves it, so the
 *   focus never falls to the page.
 * - **A control focused near an edge is never left under the shadow**
 *   (WCAG 2.4.11): the zone's `scroll-padding` is the shadow's reach plus a
 *   focus ring, and the control is scrolled clear of it.
 *
 * Its state is exposed on the scrolling element with stable attributes, the
 * same ones Dialog, AlertDialog, Sheet and SidePanel use:
 * `data-pharos-scrollable` while the content is taller than the zone,
 * `data-pharos-overflow-top` while some lies above what is shown and
 * `data-pharos-overflow-bottom` while some lies below. They are measured again
 * whenever the zone scrolls, or the zone or its content change size — content
 * arriving included (entries added, or one that grows). The zone never moves
 * the person when content arrives: at the end, the bottom shadow appears.
 *
 * The zone's height is the consumer's (a `height` or `max-height` through
 * `className` or `style`, which go to the root); every other prop, `ref`
 * included, goes to the element that scrolls. Following the end as content arrives, a "go to the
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
  style,
  children,
  ref,
  onFocus,
  onBlur,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...rest
}: ScrollAreaProps) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const viewportRef = useCallback(
    function keepViewport(element: HTMLDivElement | null) {
      setViewport(element);
      assignRef(ref, element);
    },
    [ref],
  );
  const overflow = useOverflow(viewport);
  // Whether the zone itself holds the focus: then it stays reachable even if
  // it stops overflowing, so the focus does not fall to the page.
  const [focused, setFocused] = useState(false);
  const reachable = overflow.reachable || focused;

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    onFocus?.(event);
    if (event.target === event.currentTarget) setFocused(true);
    revealFocusedControl(event);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    onBlur?.(event);
    if (event.target === event.currentTarget) setFocused(false);
  }

  return (
    <div data-pharos-slot="scroll-area" className={cn(styles.root, className)} style={style}>
      <div
        {...rest}
        ref={viewportRef}
        data-pharos-slot="scroll-area-viewport"
        className={styles.viewport}
        // A region, reachable and named, only while there is something to
        // scroll: a name on a plain `div` is not announced (and axe flags it).
        role={reachable ? 'region' : undefined}
        tabIndex={reachable ? 0 : undefined}
        aria-label={reachable ? ariaLabel : undefined}
        aria-labelledby={reachable ? ariaLabelledBy : undefined}
        data-pharos-scrollable={overflow.scrollable ? '' : undefined}
        data-pharos-overflow-top={overflow.top ? '' : undefined}
        data-pharos-overflow-bottom={overflow.bottom ? '' : undefined}
        onFocus={handleFocus}
        onBlur={handleBlur}
      >
        {children}
      </div>
      <ScrollEdgeShadow edge="top" slot="scroll-area-shadow" className={styles.edgeTop} />
      <ScrollEdgeShadow edge="bottom" slot="scroll-area-shadow" className={styles.edgeBottom} />
    </div>
  );
}

ScrollArea.displayName = 'ScrollArea';
