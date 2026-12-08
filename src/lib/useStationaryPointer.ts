import { createContext, useContext, useEffect, useMemo } from 'react';

/**
 * Tells a real move of the mouse from the one Safari makes up when the content
 * moves under a mouse that stays still.
 *
 * When a list scrolls under a resting mouse — the arrow keys walk a long menu,
 * the page scrolls — WebKit sends a `mousemove` (and `pointermove`) to whatever
 * now lies under it, at exactly the same place as the last one, with no
 * movement. Chromium and Firefox send none. Base UI's list navigation (up to
 * 1.6.0) takes it for a hover and moves the highlight, and the focus, to the
 * item under the mouse: the option reached with the arrows jumps away (ARIA
 * APG: a pointer that has not moved does not change the active item).
 *
 * WebKit's own `movementX` / `movementY` cannot tell the two apart (Playwright's
 * WebKit reports 0 for real moves too), so the pointer's place does: a move is
 * real when the mouse is somewhere other than where the last mouse event put
 * it. Before any mouse event since the layer opened, its place is unknown; then
 * a move that comes after the content scrolled is the made-up one, and it gives
 * the place.
 */
export interface StationaryPointer {
  /** Whether this `mousemove` came from content moving under a still mouse. */
  isStationary(event: Event): boolean;
}

interface PointerPlace {
  readonly x: number;
  readonly y: number;
}

const NEVER_STATIONARY: StationaryPointer = {
  isStationary: function neverStationary() {
    return false;
  },
};

const StationaryPointerContext = createContext<StationaryPointer>(NEVER_STATIONARY);

export const StationaryPointerProvider = StationaryPointerContext.Provider;

/** The guard of the layer this item is in; outside one, every move is real. */
export function useStationaryPointerOfLayer(): StationaryPointer {
  return useContext(StationaryPointerContext);
}

/**
 * Follows the mouse while the layer is mounted, and judges each `mousemove`
 * before the layer's items see it (a capture listener on the document runs
 * before React's).
 */
export function useStationaryPointer(): StationaryPointer {
  const stationaryMoves = useMemo(function createStationaryMoves() {
    return new WeakSet<Event>();
  }, []);

  useEffect(
    function followThePointer() {
      let place: PointerPlace | null = null;
      let scrolledWhilePlaceUnknown = false;

      function judgeMove(event: MouseEvent) {
        const stationary =
          place === null
            ? scrolledWhilePlaceUnknown
            : place.x === event.clientX && place.y === event.clientY;
        if (stationary) stationaryMoves.add(event);
        place = { x: event.clientX, y: event.clientY };
        scrolledWhilePlaceUnknown = false;
      }

      function notePlace(event: MouseEvent) {
        place = { x: event.clientX, y: event.clientY };
        scrolledWhilePlaceUnknown = false;
      }

      function noteScroll() {
        if (place === null) scrolledWhilePlaceUnknown = true;
      }

      document.addEventListener('mousemove', judgeMove, true);
      document.addEventListener('mousedown', notePlace, true);
      document.addEventListener('mouseup', notePlace, true);
      document.addEventListener('scroll', noteScroll, true);
      return function stopFollowingThePointer() {
        document.removeEventListener('mousemove', judgeMove, true);
        document.removeEventListener('mousedown', notePlace, true);
        document.removeEventListener('mouseup', notePlace, true);
        document.removeEventListener('scroll', noteScroll, true);
      };
    },
    [stationaryMoves],
  );

  return useMemo(
    function createGuard(): StationaryPointer {
      return {
        isStationary: function isStationary(event: Event) {
          return stationaryMoves.has(event);
        },
      };
    },
    [stationaryMoves],
  );
}
