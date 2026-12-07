import { useMemo, useSyncExternalStore } from 'react';

/**
 * The areas of the screen a phone's system takes, in CSS pixels — an iPhone's
 * island or notch at the top, its home bar at the bottom, the sides when it is
 * turned — as `env(safe-area-inset-*)` reports them to an app that fills the
 * screen (`viewport-fit=cover`). Everywhere else they are all 0.
 */
export interface SafeAreaInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

const NO_SAFE_AREA: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * How close Base UI lets a floating panel come to the edge of the screen
 * (its positioners' default `collisionPadding`), kept outside the system's
 * areas.
 */
const EDGE_ROOM = 5;

let current: SafeAreaInsets = NO_SAFE_AREA;
let probe: HTMLElement | null = null;
const listeners = new Set<() => void>();

/**
 * `env()` only exists in CSS, so a hidden element that takes each area as its
 * padding reads them: one element for the whole page, while anything listens.
 */
function measure(): SafeAreaInsets {
  if (probe === null) {
    probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    Object.assign(probe.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '0',
      height: '0',
      visibility: 'hidden',
      pointerEvents: 'none',
      paddingTop: 'env(safe-area-inset-top, 0px)',
      paddingRight: 'env(safe-area-inset-right, 0px)',
      paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      paddingLeft: 'env(safe-area-inset-left, 0px)',
    });
    document.body.appendChild(probe);
  }
  const style = getComputedStyle(probe);
  return {
    top: parseFloat(style.paddingTop) || 0,
    right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
    left: parseFloat(style.paddingLeft) || 0,
  };
}

/**
 * Whether an on-screen keyboard is open: the window keeps its size and only
 * the visual viewport gets shorter (iOS Safari, Chrome on Android by default).
 * Its height decides, not where it ends: the browser may scroll it down to the
 * window's bottom while the keyboard still covers the screen below. A pinch
 * zoom also shrinks it, but opens no keyboard. The same test as the Dialog's.
 */
function keyboardIsOpen(): boolean {
  const viewport = window.visualViewport;
  if (!viewport || Math.abs(viewport.scale - 1) >= 0.01) return false;
  return viewport.height < window.innerHeight - 1;
}

/**
 * The areas a floating panel must keep clear of. Base UI keeps it inside the
 * visual viewport, which ends above an open keyboard, and the keyboard covers
 * the home bar: no room for it then.
 */
function clearOfTheKeyboard(insets: SafeAreaInsets): SafeAreaInsets {
  return keyboardIsOpen() ? { ...insets, bottom: 0 } : insets;
}

function sameInsets(a: SafeAreaInsets, b: SafeAreaInsets): boolean {
  return a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;
}

/**
 * The areas change when the phone turns, which resizes the window; what the
 * keyboard covers changes with the visual viewport.
 */
function remeasure() {
  const next = clearOfTheKeyboard(measure());
  if (sameInsets(next, current)) return;
  current = next;
  listeners.forEach(function notify(listener) {
    listener();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener('resize', remeasure);
    window.visualViewport?.addEventListener('resize', remeasure);
    window.visualViewport?.addEventListener('scroll', remeasure);
  }
  remeasure();
  return function unsubscribe() {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener('resize', remeasure);
    window.visualViewport?.removeEventListener('resize', remeasure);
    window.visualViewport?.removeEventListener('scroll', remeasure);
    probe?.remove();
    probe = null;
    current = NO_SAFE_AREA;
  };
}

function readCurrent(): SafeAreaInsets {
  return current;
}

function readOnTheServer(): SafeAreaInsets {
  return NO_SAFE_AREA;
}

/**
 * The `collisionPadding` for a Base UI positioner: Base UI's own room from
 * each edge of the screen, plus the area the system takes there, so a menu or
 * a list that fills the space it has never puts an option under an iPhone's
 * home bar or island — or, with the on-screen keyboard open, above the
 * keyboard, which covers the home bar. With no system areas it is Base UI's
 * default.
 */
export function useSafeAreaCollisionPadding(): SafeAreaInsets {
  const insets = useSyncExternalStore(subscribe, readCurrent, readOnTheServer);
  return useMemo(
    function withEdgeRoom() {
      return {
        top: EDGE_ROOM + insets.top,
        right: EDGE_ROOM + insets.right,
        bottom: EDGE_ROOM + insets.bottom,
        left: EDGE_ROOM + insets.left,
      };
    },
    [insets],
  );
}
