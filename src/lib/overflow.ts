/**
 * Where the content of an element that scrolls lies past what it shows:
 * ScrollArea's zone, and the panel (or inline body) of Dialog, AlertDialog,
 * Sheet and SidePanel. One measure for both, so the same side gets the same
 * signal everywhere.
 */
export interface Overflow {
  /** The content is taller or wider than the element: there is something to scroll. */
  readonly reachable: boolean;
  /** The content is taller than the element. */
  readonly scrollable: boolean;
  /** Some content lies above what is shown. */
  readonly top: boolean;
  /** Some content lies below what is shown. */
  readonly bottom: boolean;
}

/** Nothing to scroll: the content fits. */
export const FITS: Overflow = { reachable: false, scrollable: false, top: false, bottom: false };

/**
 * How far, in CSS pixels, the content must run past an edge to count. Zoom
 * and fractional layouts leave the scroll position a fraction short of the
 * end; that is not content left to read.
 */
const TOLERANCE = 1;

/** Where the content of the scrolling element lies past what it shows. */
export function measureOverflow(element: HTMLElement): Overflow {
  const hidden = element.scrollHeight - element.clientHeight;
  const wider = element.scrollWidth - element.clientWidth > TOLERANCE;
  if (hidden <= TOLERANCE) return wider ? { ...FITS, reachable: true } : FITS;
  return {
    reachable: true,
    scrollable: true,
    top: element.scrollTop > TOLERANCE,
    bottom: hidden - element.scrollTop > TOLERANCE,
  };
}

export function sameOverflow(a: Overflow, b: Overflow): boolean {
  return (
    a.reachable === b.reachable &&
    a.scrollable === b.scrollable &&
    a.top === b.top &&
    a.bottom === b.bottom
  );
}

/** Present while some content lies above what the element shows. */
export const OVERFLOW_TOP = 'data-pharos-overflow-top';

/** Present while some content lies below what the element shows. */
export const OVERFLOW_BOTTOM = 'data-pharos-overflow-bottom';
