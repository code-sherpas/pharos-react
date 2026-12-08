import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ScrollArea } from '../src/components/ScrollArea';

/**
 * jsdom lays nothing out, so the zone's geometry is set by hand: how tall its
 * content is, how tall the zone is, and how far it is scrolled.
 */
interface Geometry {
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
  /** Only when the content is wider than the zone. */
  scrollWidth?: number;
  clientWidth?: number;
}

function viewportOf(container: HTMLElement): HTMLElement {
  const viewport = container.querySelector<HTMLElement>(
    '[data-pharos-slot="scroll-area-viewport"]',
  );
  if (viewport === null) throw new Error('The ScrollArea rendered no viewport.');
  return viewport;
}

function setGeometry(viewport: HTMLElement, geometry: Partial<Geometry>) {
  for (const [key, value] of Object.entries(geometry)) {
    Object.defineProperty(viewport, key, { configurable: true, value });
  }
}

/** Sets the geometry, then lets the zone see it the way the browser tells it: a scroll event. */
function scrollTo(viewport: HTMLElement, geometry: Geometry) {
  setGeometry(viewport, geometry);
  fireEvent.scroll(viewport);
}

const resizeCallbacks: ResizeObserverCallback[] = [];

/** jsdom has no ResizeObserver: one that only lets the test say "it resized". */
class ResizeObserverThatTheTestTriggers {
  constructor(callback: ResizeObserverCallback) {
    resizeCallbacks.push(callback);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

function resizeHappens() {
  act(function notifyResize() {
    for (const callback of resizeCallbacks) callback([], {} as ResizeObserver);
  });
}

beforeEach(() => {
  resizeCallbacks.length = 0;
  vi.stubGlobal('ResizeObserver', ResizeObserverThatTheTestTriggers);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ScrollArea', () => {
  it('is a plain zone, neither reachable nor a region, while its content fits', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Short</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);
    expect(viewport).not.toHaveAttribute('role');
    expect(viewport).not.toHaveAttribute('tabindex');
    expect(viewport).not.toHaveAttribute('aria-label');
    expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('becomes a named region the keyboard reaches once its content is taller than it', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Long</p>
      </ScrollArea>,
    );
    scrollTo(viewportOf(container), { scrollHeight: 600, clientHeight: 200, scrollTop: 0 });

    const region = screen.getByRole('region', { name: 'Recent activity' });
    expect(region).toBe(viewportOf(container));
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveAttribute('data-pharos-scrollable');
  });

  it('takes its name from aria-labelledby too', () => {
    const { container } = render(
      <>
        <h2 id="activity-title">Recent activity</h2>
        <ScrollArea aria-labelledby="activity-title">
          <p>Long</p>
        </ScrollArea>
      </>,
    );
    scrollTo(viewportOf(container), { scrollHeight: 600, clientHeight: 200, scrollTop: 0 });
    expect(screen.getByRole('region', { name: 'Recent activity' })).toBeInTheDocument();
  });

  it('marks only the bottom edge at the start, both in the middle, only the top at the end', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Long</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);

    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 0 });
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
    expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');

    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 200 });
    expect(viewport).toHaveAttribute('data-pharos-overflow-top');
    expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');

    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 400 });
    expect(viewport).toHaveAttribute('data-pharos-overflow-top');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
  });

  it('does not count the fraction of a pixel zoom leaves short of an edge as content', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Long</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);

    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 399.5 });
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');

    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 0.5 });
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');

    scrollTo(viewport, { scrollHeight: 200.5, clientHeight: 200, scrollTop: 0 });
    expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    expect(viewport).not.toHaveAttribute('tabindex');
  });

  it('measures again when the zone changes size, and stops being a region when it fits', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Long</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);
    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 0 });
    expect(viewport).toHaveAttribute('data-pharos-scrollable');

    // The window grows taller: the zone now shows everything.
    setGeometry(viewport, { scrollHeight: 600, clientHeight: 600, scrollTop: 0 });
    resizeHappens();
    expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
    expect(viewport).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('region')).toBeNull();

    // And shorter again, at 400 % zoom.
    setGeometry(viewport, { scrollHeight: 600, clientHeight: 100, scrollTop: 0 });
    resizeHappens();
    expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
    expect(screen.getByRole('region', { name: 'Recent activity' })).toBeInTheDocument();
  });

  it('keeps the shadows out of what a screen reader reads', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <p>Long</p>
      </ScrollArea>,
    );
    const root = container.querySelector('[data-pharos-slot="scroll-area"]');
    const decorations = Array.from(root?.children ?? []).filter(function isNotTheViewport(child) {
      return child !== viewportOf(container);
    });
    expect(decorations).toHaveLength(2);
    for (const decoration of decorations) {
      expect(decoration).toHaveAttribute('aria-hidden', 'true');
      expect(decoration).toBeEmptyDOMElement();
    }
  });

  it('scrolls a control the keyboard focuses clear of the edges', () => {
    const { container } = render(
      <ScrollArea aria-label="Recent activity">
        <a href="#entry">Entry</a>
      </ScrollArea>,
    );
    const link = screen.getByRole('link', { name: 'Entry' });
    const scrollIntoView = vi.fn();
    link.scrollIntoView = scrollIntoView;

    fireEvent.focus(link);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });

    // Focusing the zone itself does not move it.
    const viewport = viewportOf(container);
    const zoneScrollIntoView = vi.fn();
    viewport.scrollIntoView = zoneScrollIntoView;
    fireEvent.focus(viewport);
    expect(zoneScrollIntoView).not.toHaveBeenCalled();
  });

  it('sizes the root with className and style, and gives every other prop to the region', () => {
    const ref = createRef<HTMLDivElement>();
    const onScroll = vi.fn();
    const { container } = render(
      <ScrollArea
        aria-label="Recent activity"
        className="activity"
        style={{ maxHeight: 240 }}
        id="activity-zone"
        data-testid="zone"
        ref={ref}
        onScroll={onScroll}
      >
        <p>Long</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);
    const root = viewport.parentElement;
    expect(root).toHaveAttribute('data-pharos-slot', 'scroll-area');
    expect(root).toHaveClass('activity');
    expect(root).toHaveStyle({ maxHeight: '240px' });

    // What a consumer needs to scroll it from code, or to follow its scroll.
    expect(ref.current).toBe(viewport);
    expect(screen.getByTestId('zone')).toBe(viewport);
    expect(viewport).toHaveAttribute('id', 'activity-zone');
    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 100 });
    expect(onScroll).toHaveBeenCalled();
  });

  it('is reached with the keyboard when its content is only wider than it, with no shadow', () => {
    const { container } = render(
      <ScrollArea aria-label="Wide table">
        <p>Wide</p>
      </ScrollArea>,
    );
    const viewport = viewportOf(container);
    scrollTo(viewport, {
      scrollHeight: 200,
      clientHeight: 200,
      scrollTop: 0,
      scrollWidth: 900,
      clientWidth: 300,
    });

    expect(screen.getByRole('region', { name: 'Wide table' })).toBe(viewport);
    expect(viewport).toHaveAttribute('tabindex', '0');
    expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
    expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
  });

  it('keeps the focus on the zone when it stops overflowing while focused, until the focus leaves', () => {
    const { container } = render(
      <>
        <ScrollArea aria-label="Recent activity">
          <p>Long</p>
        </ScrollArea>
        <button type="button">After</button>
      </>,
    );
    const viewport = viewportOf(container);
    scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 0 });
    act(function focusTheZone() {
      viewport.focus();
    });
    expect(viewport).toHaveFocus();

    // The window grows: everything fits, but the person is still on the zone.
    setGeometry(viewport, { scrollHeight: 600, clientHeight: 600, scrollTop: 0 });
    resizeHappens();
    expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    expect(viewport).toHaveFocus();
    expect(viewport).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('region', { name: 'Recent activity' })).toBe(viewport);

    // Once the focus moves on, it becomes a plain zone again.
    act(function moveOn() {
      screen.getByRole('button', { name: 'After' }).focus();
    });
    expect(viewport).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('region')).toBeNull();
  });

  describe('when content arrives and the zone keeps its size', () => {
    /** A zone of entries; the test adds more, as an application does when new ones arrive. */
    function Entries({ count }: { count: number }) {
      return (
        <ScrollArea aria-label="Recent activity">
          <ol>
            {Array.from({ length: count }, (_, index) => (
              <li key={index}>Entry {index + 1}</li>
            ))}
          </ol>
        </ScrollArea>
      );
    }

    /**
     * Gives the zone a scroll position that records every write to it, so the
     * test can tell whether the zone moved the person.
     */
    function trackScrollWrites(viewport: HTMLElement, scrollTop: number): number[] {
      const writes: number[] = [];
      let current = scrollTop;
      Object.defineProperty(viewport, 'scrollTop', {
        configurable: true,
        get: function readScrollTop() {
          return current;
        },
        set: function writeScrollTop(value: number) {
          writes.push(value);
          current = value;
        },
      });
      return writes;
    }

    it('shows the bottom shadow when entries arrive below a person at the end, without moving them', async () => {
      const { container, rerender } = render(<Entries count={10} />);
      const viewport = viewportOf(container);
      scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 400 });
      expect(viewport).toHaveAttribute('data-pharos-overflow-top');
      expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
      const writes = trackScrollWrites(viewport, 400);

      // Two entries arrive below. The zone does not change size, so no resize
      // is reported: only the content changed.
      setGeometry(viewport, { scrollHeight: 680, clientHeight: 200 });
      rerender(<Entries count={12} />);

      await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-overflow-bottom'));
      expect(viewport).toHaveAttribute('data-pharos-overflow-top');
      expect(viewport.scrollTop).toBe(400);
      expect(writes).toEqual([]);
    });

    it('keeps the bottom shadow and the position of a person reading further up', async () => {
      const { container, rerender } = render(<Entries count={10} />);
      const viewport = viewportOf(container);
      scrollTo(viewport, { scrollHeight: 600, clientHeight: 200, scrollTop: 150 });
      expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
      const writes = trackScrollWrites(viewport, 150);

      setGeometry(viewport, { scrollHeight: 680, clientHeight: 200 });
      rerender(<Entries count={12} />);

      // Measured again: the region and both shadows stay.
      await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));
      expect(viewport).toHaveAttribute('data-pharos-overflow-top');
      expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
      expect(screen.getByRole('region', { name: 'Recent activity' })).toBe(viewport);
      expect(viewport.scrollTop).toBe(150);
      expect(writes).toEqual([]);
    });

    it('becomes a named region the keyboard reaches once the arriving entries overflow it', async () => {
      const { container, rerender } = render(<Entries count={2} />);
      const viewport = viewportOf(container);
      scrollTo(viewport, { scrollHeight: 80, clientHeight: 80, scrollTop: 0 });
      expect(viewport).not.toHaveAttribute('tabindex');
      expect(screen.queryByRole('region')).toBeNull();

      setGeometry(viewport, { scrollHeight: 280, clientHeight: 200, scrollTop: 0 });
      rerender(<Entries count={7} />);

      await waitFor(() =>
        expect(screen.getByRole('region', { name: 'Recent activity' })).toBe(viewport),
      );
      expect(viewport).toHaveAttribute('tabindex', '0');
      expect(viewport).toHaveAttribute('data-pharos-scrollable');
      expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
      expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
    });

    it('measures again when an entry already there grows, like a reply still being written', async () => {
      function Reply({ text }: { text: string }) {
        return (
          <ScrollArea aria-label="Conversation">
            <p>{text}</p>
          </ScrollArea>
        );
      }
      const { container, rerender } = render(<Reply text="Hello" />);
      const viewport = viewportOf(container);
      scrollTo(viewport, { scrollHeight: 80, clientHeight: 200, scrollTop: 0 });
      expect(viewport).not.toHaveAttribute('data-pharos-scrollable');

      setGeometry(viewport, { scrollHeight: 400, clientHeight: 200, scrollTop: 0 });
      rerender(<Reply text="Hello, and a much longer answer that keeps arriving" />);

      await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-overflow-bottom'));
    });
  });

  it('refuses, at compile time, a zone without a name', () => {
    // @ts-expect-error -- a region with no name cannot be told apart.
    render(<ScrollArea>content</ScrollArea>);
    const twoNames = { 'aria-label': 'A', 'aria-labelledby': 'b' };
    // @ts-expect-error -- one name, not two that could disagree.
    render(<ScrollArea {...twoNames}>content</ScrollArea>);
  });
});
