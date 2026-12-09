import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from './Button';
import { ScrollArea } from './ScrollArea';

/** A summary long enough to need scrolling in a zone of 15rem. */
const PARAGRAPHS = [
  'The campaign introduces the spring collection to an audience that already follows the brand, and to people who have never heard of it.',
  'Its tone is warm and direct: short sentences, no jargon, and a clear call to visit the shop before the launch weekend.',
  'The main message is that every piece is made to last, so the copy talks about materials and care rather than trends.',
  'Each post pairs one product with one everyday situation: a coat on the way to work, a bag at the market, shoes on a long walk.',
  'The calendar runs for three weeks. The first week announces, the second shows the pieces in use, the third counts down to the launch.',
  'Budget is split evenly between the two networks the audience uses most, with a small reserve for the posts that perform best.',
  'Success is measured by visits to the shop page and by sign-ups to the launch newsletter, not by likes.',
  'The creator approves each post before it is published, and can ask for changes until the day before.',
];

const ZONE_STYLE = {
  maxHeight: '15rem',
  width: '24rem',
  border: '1px solid var(--pharos-color-neutral-200)',
  borderRadius: 'var(--pharos-radius-md)',
};

const TEXT_STYLE = {
  margin: 0,
  padding: 'var(--pharos-spacing-3) var(--pharos-spacing-4)',
  fontFamily: 'var(--pharos-font-family-sans)',
  fontSize: 'var(--pharos-font-size-sm)',
  lineHeight: 'var(--pharos-font-line-height-normal)',
  color: 'var(--pharos-color-neutral-900)',
};

function Summary() {
  return (
    <>
      {PARAGRAPHS.map((paragraph) => (
        <p key={paragraph} style={TEXT_STYLE}>
          {paragraph}
        </p>
      ))}
    </>
  );
}

/** The zone's scrolling element: the region, while it overflows. */
function viewportOf(canvasElement: HTMLElement): HTMLElement {
  const viewport = canvasElement.querySelector<HTMLElement>(
    '[data-pharos-slot="scroll-area-viewport"]',
  );
  if (viewport === null) throw new Error('The ScrollArea rendered no viewport.');
  return viewport;
}

/** Scrolls the zone and waits until it says which edges have content past them. */
async function scrollZone(
  viewport: HTMLElement,
  top: number,
  expected: { top: boolean; bottom: boolean },
) {
  viewport.scrollTop = top;
  await waitFor(() => {
    expect(viewport.hasAttribute('data-pharos-overflow-top')).toBe(expected.top);
    expect(viewport.hasAttribute('data-pharos-overflow-bottom')).toBe(expected.bottom);
  });
}

const meta: Meta<typeof ScrollArea> = {
  title: 'Components/ScrollArea',
  component: ScrollArea,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A zone of limited height whose content scrolls inside it. The system scrollbar is ' +
          'never hidden; a shadow marks each edge past which content remains, and while it ' +
          'overflows the zone is a named region the keyboard reaches. Its height is the ' +
          "consumer's (`height` or `max-height`).",
      },
    },
  },
  tags: ['autodocs'],
  args: { 'aria-label': 'Brief summary', style: ZONE_STYLE },
  render: (args) => (
    <ScrollArea {...args}>
      <Summary />
    </ScrollArea>
  ),
};

export default meta;

type Story = StoryObj<typeof ScrollArea>;

/**
 * At its start: content only below, so only the bottom edge has a shadow.
 * Also captured with reduced motion (the shadow only fades, and then not even
 * that) and with keyboard focus on the zone.
 */
export const Default: Story = {
  parameters: {
    visual: {
      modes: { base: { width: 1200 }, 'reduced-motion': { width: 1200, reducedMotion: true } },
      states: ['focus'],
    },
  },
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));
    await expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
    await expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
  },
};

/** Content above and below: both edges have a shadow. */
export const InTheMiddle: Story = {
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));
    await scrollZone(viewport, (viewport.scrollHeight - viewport.clientHeight) / 2, {
      top: true,
      bottom: true,
    });
  },
};

/** At its end: content only above, so only the top edge has a shadow. */
export const AtTheEnd: Story = {
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));
    await scrollZone(viewport, viewport.scrollHeight, { top: true, bottom: false });
  },
};

/** Content that fits: no shadow, nothing for the keyboard to stop on, no region. */
export const ContentThatFits: Story = {
  render: (args) => (
    <ScrollArea {...args}>
      <p style={TEXT_STYLE}>{PARAGRAPHS[0]}</p>
    </ScrollArea>
  ),
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    await expect(viewport).not.toHaveAttribute('tabindex');
    await expect(viewport).not.toHaveAttribute('role');
    await expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
  },
};

/**
 * The keyboard reaches the zone with Tab, as a region with the consumer's
 * name, and its focus ring shows; the browser scrolls it with the arrows,
 * Page Up, Page Down, Home and End (the saas-demo flow presses them).
 */
export const ReachedWithTheKeyboard: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pharos-spacing-3)' }}>
      <button type="button">Before</button>
      <ScrollArea {...args}>
        <Summary />
      </ScrollArea>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('tabindex', '0'));
    await userEvent.tab();
    await userEvent.tab();
    await expect(viewport).toHaveFocus();
    await expect(viewport).toHaveAttribute('role', 'region');
    await expect(viewport).toHaveAccessibleName('Brief summary');
    await expect(viewport).toHaveStyle({ outlineStyle: 'solid' });
  },
};

const ENTRIES = Array.from({ length: 12 }, (_, index) => `Post ${index + 1} approved`);

/** How far past an edge content must lie to count as overflow (`lib/overflow.ts`). */
const OVERFLOW_TOLERANCE = 1;

/**
 * A link the keyboard focuses just past the bottom edge is scrolled into the
 * zone clear of the shadow (WCAG 2.4.11), not only until it peeks out.
 */
export const FocusNearAnEdge: Story = {
  args: { 'aria-label': 'Recent activity' },
  render: (args) => (
    <ScrollArea {...args}>
      <ul style={{ ...TEXT_STYLE, listStyle: 'none' }}>
        {ENTRIES.map((entry) => (
          <li key={entry} style={{ paddingBlock: 'var(--pharos-spacing-2)' }}>
            <a href={`#${entry}`}>{entry}</a>
          </li>
        ))}
      </ul>
    </ScrollArea>
  ),
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));
    const zone = viewport.getBoundingClientRect();
    const links = Array.from(viewport.querySelectorAll('a'));
    // The first link that does not wholly fit above the bottom shadow.
    const shadow = parseFloat(getComputedStyle(viewport).scrollPaddingBottom);
    // The shadow's reach (10px) plus a focus ring (4px).
    await expect(shadow).toBeGreaterThanOrEqual(14);
    // By more than a pixel: revealing one that reaches less into that room
    // scrolls the zone a pixel at most, which the overflow measure counts as
    // the top (WebKit lays the list out so that one link reaches 0.5px in).
    const hidden = links.find(function reachesTheShadow(link) {
      return link.getBoundingClientRect().bottom > zone.bottom - shadow + OVERFLOW_TOLERANCE;
    });
    if (hidden === undefined) throw new Error('Every link fits: the story needs more of them.');
    hidden.focus();
    await waitFor(() => {
      expect(hidden.getBoundingClientRect().bottom).toBeLessThanOrEqual(zone.bottom - shadow + 1);
    });
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-overflow-top'));
  },
};

/**
 * The zone is measured again when its size changes — a window resized, zoom
 * at 400 %: made tall enough for everything, it stops overflowing; shorter
 * again, it overflows again.
 */
export const MeasuredAgainWhenResized: Story = {
  parameters: { visual: { disable: true } },
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    const root = viewport.parentElement;
    if (root === null) throw new Error('The viewport has no root.');
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));

    root.style.maxHeight = 'none';
    await waitFor(() => expect(viewport).not.toHaveAttribute('data-pharos-scrollable'));
    await expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
    await expect(viewport).not.toHaveAttribute('tabindex');

    root.style.maxHeight = '10rem';
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-overflow-bottom'));
    await expect(viewport).toHaveAttribute('tabindex', '0');
  },
};

/**
 * Content only wider than the zone (a long unbroken line): it scrolls
 * sideways, so the keyboard reaches it as a region too — with no shadow, which
 * marks only the top and bottom edges.
 */
export const WiderThanTheZone: Story = {
  args: { 'aria-label': 'Shared link' },
  render: (args) => (
    <ScrollArea {...args}>
      <p style={{ ...TEXT_STYLE, whiteSpace: 'nowrap' }}>
        https://example.com/briefs/spring-collection/summary?version=3&amp;section=calendar&amp;view=full
      </p>
    </ScrollArea>
  ),
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    await waitFor(() => expect(viewport).toHaveAttribute('tabindex', '0'));
    await expect(viewport).toHaveAttribute('role', 'region');
    await expect(viewport).not.toHaveAttribute('data-pharos-scrollable');
    await expect(viewport).not.toHaveAttribute('data-pharos-overflow-bottom');
  },
};

/** Activity that keeps arriving: the first entries, then one more each time. */
const ACTIVITY = [
  'Ada approved the spring brief',
  'Alan added three posts to the calendar',
  'Grace commented on the launch post',
  'Katherine uploaded the product photos',
  'Maria shared the brief with the shop team',
  'Ada moved the launch to Saturday',
  'Alan scheduled the first week',
  'Grace asked for a shorter caption',
  'Katherine replaced the coat photo',
  'Maria approved the newsletter',
  'Ada published the first post',
  'Alan answered the comments',
];

/**
 * A zone of activity the application adds to, the newest at the bottom — as a
 * conversation or a log does. `initial` is how many entries it starts with.
 */
function ArrivingActivity({
  initial,
  ...args
}: Parameters<typeof ScrollArea>[0] & { initial: number }) {
  const [count, setCount] = useState(initial);
  const full = count >= ACTIVITY.length;
  function addEntry() {
    setCount(function oneMore(current) {
      return Math.min(current + 1, ACTIVITY.length);
    });
  }
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 'var(--pharos-spacing-3)',
      }}
    >
      <ScrollArea {...args}>
        <ol style={{ ...TEXT_STYLE, listStyle: 'none' }}>
          {ACTIVITY.slice(0, count).map((entry) => (
            <li key={entry} style={{ paddingBlock: 'var(--pharos-spacing-2)' }}>
              {entry}
            </li>
          ))}
        </ol>
      </ScrollArea>
      <Button intent="secondary" size="sm" onClick={addEntry} disabled={full}>
        {full ? 'No more activity' : 'New activity arrives'}
      </Button>
    </div>
  );
}

/** How many CSS pixels the zone is scrolled, read when it settles. */
function scrolledBy(viewport: HTMLElement): number {
  return Math.round(viewport.scrollTop);
}

/**
 * New entries arrive below the end. With the person at the end, the zone does
 * not move — they stay on what they were reading — and the bottom shadow says
 * there is more below. With the person further up, the shadow stays and the
 * position does not change either. Following the end as content arrives is the
 * application's (D9 of the task), not the zone's.
 */
export const ContentArrives: Story = {
  args: { 'aria-label': 'Recent activity' },
  render: (args) => <ArrivingActivity {...args} initial={9} />,
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    const arrive = within(canvasElement).getByRole('button', { name: 'New activity arrives' });
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-scrollable'));

    // At the end: content only above.
    await scrollZone(viewport, viewport.scrollHeight, { top: true, bottom: false });
    const atTheEnd = scrolledBy(viewport);
    await userEvent.click(arrive);
    await waitFor(() => expect(viewport).toHaveAttribute('data-pharos-overflow-bottom'));
    await expect(viewport).toHaveAttribute('data-pharos-overflow-top');
    await expect(scrolledBy(viewport)).toBe(atTheEnd);

    // Further up: the shadow below stays, and so does the position.
    await scrollZone(viewport, atTheEnd / 2, { top: true, bottom: true });
    const furtherUp = scrolledBy(viewport);
    await userEvent.click(arrive);
    await waitFor(() => expect(viewport.querySelectorAll('li')).toHaveLength(11));
    await expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
    await expect(scrolledBy(viewport)).toBe(furtherUp);
  },
};

/**
 * The first entries fit: a plain zone, nothing for the keyboard to stop on.
 * Once the arriving ones overflow it, it becomes a named region that Tab
 * reaches, with the shadow below.
 */
export const GrowsUntilItOverflows: Story = {
  args: { 'aria-label': 'Recent activity' },
  render: (args) => <ArrivingActivity {...args} initial={2} />,
  play: async ({ canvasElement }) => {
    const viewport = viewportOf(canvasElement);
    const arrive = within(canvasElement).getByRole('button', { name: 'New activity arrives' });
    await expect(viewport).not.toHaveAttribute('tabindex');
    await expect(viewport).not.toHaveAttribute('role');

    while (!viewport.hasAttribute('data-pharos-scrollable')) {
      if (viewport.querySelectorAll('li').length >= ACTIVITY.length) {
        throw new Error('Every entry fits: the story needs more of them.');
      }
      await userEvent.click(arrive);
      await new Promise(function nextFrame(resolve) {
        requestAnimationFrame(resolve);
      });
    }
    await expect(viewport).toHaveAttribute('role', 'region');
    await expect(viewport).toHaveAccessibleName('Recent activity');
    await expect(viewport).toHaveAttribute('tabindex', '0');
    await expect(viewport).toHaveAttribute('data-pharos-overflow-bottom');
    await expect(viewport).not.toHaveAttribute('data-pharos-overflow-top');
  },
};
