import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

/**
 * Tells a real move of the mouse from the one Safari makes up when the content
 * moves under a mouse that stays still.
 *
 * When a list scrolls under a resting mouse — the arrow keys walk a long menu
 * or listbox, the page scrolls — WebKit sends a `mousemove` (and
 * `pointermove`) to whatever now lies under it, at exactly the same place as
 * the last one, with no movement. Chromium and Firefox send none. Base UI's list navigation (up to
 * 1.6.0) takes it for a hover and moves the highlight, and the focus, to the
 * item under the mouse: the option reached with the arrows jumps away (ARIA
 * APG: a pointer that has not moved does not change the active item).
 *
 * The pointer's place tells the two apart, not WebKit's own `movementX` /
 * `movementY` (Playwright 1.61.1's WebKit reported 0 for real moves too; Base UI
 * 1.7 and later, which relies on it, makes this guard redundant): a move is
 * real when the mouse is somewhere other than where the last mouse event put
 * it. Before any mouse event since the layer opened, its place is unknown; then
 * a move with no movement onto an item whose container scrolled since is the
 * made-up one, and it gives the place. A move with movement is real, in any
 * browser: opening a layer can scroll the page, and Chrome's or Firefox's
 * first real move over it must still highlight.
 */
export interface StationaryPointer {
  /** Whether this `mousemove` came from content moving under a still mouse. */
  isStationary(event: Event): boolean;
}

interface PointerPlace {
  readonly x: number;
  readonly y: number;
}

/** Whether the browser reports no movement for this move (or none at all). */
function hasNoMovement(event: MouseEvent): boolean {
  return !event.movementX && !event.movementY;
}

const NEVER_STATIONARY: StationaryPointer = {
  isStationary: function neverStationary() {
    return false;
  },
};

const StationaryPointerContext = createContext<StationaryPointer>(NEVER_STATIONARY);

/**
 * Follows the mouse for the items below it. Render it inside the layer's popup,
 * which is mounted only while the layer is open.
 */
export function StationaryPointerLayer({ children }: { children: ReactNode }) {
  const stationaryPointer = useStationaryPointer();
  return (
    <StationaryPointerContext.Provider value={stationaryPointer}>
      {children}
    </StationaryPointerContext.Provider>
  );
}

/** The guard of the layer this item is in; outside one, every move is real. */
export function useStationaryPointerOfLayer(): StationaryPointer {
  return useContext(StationaryPointerContext);
}

/** The part of a Base UI item's `mousemove` event the guard needs. */
interface BaseUIMouseMove {
  readonly nativeEvent: Event;
  preventBaseUIHandler(): void;
}

/**
 * The `onMouseMove` an item of a layer (a menu, a listbox) hands to its Base
 * UI part: it calls the item's own `onMouseMove` with every move, and stops
 * Base UI's hover — which highlights the item, and in a menu or a select
 * focuses it — for Safari's made-up move, so the item reached with the
 * keyboard keeps the highlight.
 */
export function useHighlightOnRealMovesOnly<Move extends BaseUIMouseMove>(
  onMouseMove: ((event: Move) => void) | undefined,
): (event: Move) => void {
  const stationaryPointer = useStationaryPointerOfLayer();
  return function highlightOnRealMovesOnly(event: Move) {
    onMouseMove?.(event);
    if (stationaryPointer.isStationary(event.nativeEvent)) event.preventBaseUIHandler();
  };
}

/**
 * Follows the mouse while the component that calls it is mounted — render it
 * inside the layer's popup, so it follows only while the layer is open — and
 * judges each `mousemove` before the layer's items see it (a capture listener
 * on the document runs before React's).
 */
export function useStationaryPointer(): StationaryPointer {
  const stationaryMoves = useMemo(function createStationaryMoves() {
    return new WeakSet<Event>();
  }, []);

  useEffect(
    function followThePointer() {
      let place: PointerPlace | null = null;
      // What scrolled while the mouse's place was still unknown.
      const scrolledWhilePlaceUnknown = new Set<EventTarget>();

      function scrolledUnder(target: EventTarget | null): boolean {
        if (!(target instanceof Node)) return false;
        for (const scrolled of scrolledWhilePlaceUnknown) {
          if (scrolled instanceof Node && scrolled.contains(target)) return true;
        }
        return false;
      }

      function judgeMove(event: MouseEvent) {
        const stationary =
          place === null
            ? hasNoMovement(event) && scrolledUnder(event.target)
            : place.x === event.clientX && place.y === event.clientY;
        if (stationary) stationaryMoves.add(event);
        notePlace(event);
      }

      function notePlace(event: MouseEvent) {
        place = { x: event.clientX, y: event.clientY };
        scrolledWhilePlaceUnknown.clear();
      }

      function noteScroll(event: Event) {
        if (place === null && event.target !== null) scrolledWhilePlaceUnknown.add(event.target);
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
