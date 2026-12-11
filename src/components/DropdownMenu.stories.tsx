import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from './DropdownMenu';
import { Button } from './Button';
import { IconButton } from './IconButton';

/* Inline SVGs in the shape Lucide ships (24x24 viewBox, currentColor).
 * Pharos demos do not pull Lucide as a peer dep just for stories (D4
 * names Lucide as the canonical library for consumers). */

const MoreIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="19" r="1" />
  </svg>
);

const PencilIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    <path d="m15 5 4 4" />
  </svg>
);

const CopyIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const TrashIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const SIDES = ['top', 'bottom', 'left', 'right'] as const;

const meta: Meta<typeof DropdownMenu> = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Action menu anchored to a trigger (D15). Implements the ARIA APG menu-button ' +
          'pattern via Base UI (`role="menu"`/`menuitem`, roving focus, typeahead, ' +
          'Escape-to-close). Distinct from a Popover, which carries free-form content under ' +
          'the disclosure/dialog contract — 7 of 8 surveyed design systems separate the two. ' +
          'Compound parts mirror shadcn naming. The Trigger composes any control via `render` ' +
          '— typically the kebab IconButton (D13).',
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof DropdownMenu>;

/** The canonical kebab-row menu: IconButton trigger + actions, with a
 * destructive delete separated from the safe actions. */
export const Playground: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <IconButton aria-label="Options">
            <MoreIcon />
          </IconButton>
        }
      />
      <DropdownMenuContent>
        <DropdownMenuItem>
          <PencilIcon />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem>
          <CopyIcon />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <TrashIcon />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

export const Default: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button intent="secondary">Actions</Button>} />
      <DropdownMenuContent>
        <DropdownMenuItem>Rename</DropdownMenuItem>
        <DropdownMenuItem>Duplicate</DropdownMenuItem>
        <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

/** Grouped items with an accessible section label (`Menu.Group` +
 * `Menu.GroupLabel` wire `role="group"` + `aria-labelledby`). */
export const Grouped: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button intent="secondary">Account</Button>} />
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Profile</DropdownMenuLabel>
          <DropdownMenuItem>View profile</DropdownMenuItem>
          <DropdownMenuItem>Settings</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Session</DropdownMenuLabel>
          <DropdownMenuItem variant="destructive">Log out</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

/** A disabled item is skipped by keyboard navigation and cannot fire. */
export const WithDisabledItem: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button intent="secondary">Actions</Button>} />
      <DropdownMenuContent>
        <DropdownMenuItem>Edit</DropdownMenuItem>
        <DropdownMenuItem disabled>Archive (unavailable)</DropdownMenuItem>
        <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

/** `side` controls which edge of the trigger the menu opens from. */
export const Sides: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '4rem',
        placeItems: 'center',
        minHeight: '100vh',
        padding: '4rem',
      }}
    >
      {SIDES.map((side) => (
        <DropdownMenu key={side}>
          <DropdownMenuTrigger render={<Button intent="secondary">{`side="${side}"`}</Button>} />
          <DropdownMenuContent side={side}>
            <DropdownMenuItem>First</DropdownMenuItem>
            <DropdownMenuItem>Second</DropdownMenuItem>
            <DropdownMenuItem>Third</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  ),
};

/** Resolves on the browser's next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise(function onNextFrame(resolve) {
    requestAnimationFrame(function frameArrived() {
      resolve();
    });
  });
}

/* More projects than any window shows at once: what a low window — a phone
 * held sideways, a small laptop window — does to every menu. */
const PROJECTS = Array.from({ length: 40 }, function projectName(_, index) {
  return `Project ${index + 1}`;
});

/** A menu with more options than the window has room for — a phone held
 * sideways, a small laptop window. It stays inside the window, no taller
 * than the room between its trigger and the window's edge, and scrolls its
 * options; the arrow keys reach the last one and bring it into view. With
 * room to spare a menu never scrolls and looks as it always did. */
export const LowWindow: Story = {
  parameters: {
    layout: 'fullscreen',
    // A landscape phone's width; the options / content run past the 900px
    // capture height, so the capture shows the surface held to the window
    // and scrolled by the play function.
    visual: {
      modes: {
        'landscape-phone': { width: 844 },
        // On an iPhone turned sideways: it ends above the home bar.
        'iphone-sideways': { width: 844, safeArea: { top: 0, right: 59, bottom: 21, left: 59 } },
      },
    },
  },
  render: () => (
    <div style={{ padding: 'var(--pharos-spacing-4)' }}>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button intent="secondary">Move to project</Button>} />
        <DropdownMenuContent>
          {PROJECTS.map(function projectItem(project) {
            return <DropdownMenuItem key={project}>{project}</DropdownMenuItem>;
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    canvas.getByRole('button', { name: 'Move to project' }).focus();
    await userEvent.keyboard('{Enter}');
    const first = await page.findByRole('menuitem', { name: 'Project 1' });
    await waitFor(() => expect(first).toHaveFocus());

    const menu = page.getByRole('menu');
    const shown = menu.getBoundingClientRect();
    await expect(shown.top).toBeGreaterThanOrEqual(0);
    await expect(shown.bottom).toBeLessThanOrEqual(window.innerHeight);
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);

    // From the first option, ArrowUp wraps to the last one, which scrolls into view.
    await userEvent.keyboard('{ArrowUp}');
    const last = page.getByRole('menuitem', { name: 'Project 40' });
    await waitFor(() => expect(last).toHaveAttribute('data-highlighted'));
    // Wrapping around, Base UI moves the focus on the next frame, not at once
    // (it gives a virtualized list time to render the option): wait for that
    // frame, however late a busy browser paints it, not for a fixed time.
    await nextFrame();
    await expect(last).toHaveFocus();
    await waitFor(() => {
      const box = last.getBoundingClientRect();
      const visible = menu.getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(Math.floor(visible.top));
      expect(box.bottom).toBeLessThanOrEqual(Math.ceil(visible.bottom));
    });
  },
};

/** The mouse rests where the menu opens and has not moved since: the menu
 * never saw it. The keys move the focus down the options, the menu scrolls
 * them under the still mouse, and Safari sends a `mousemove` with no movement
 * to the option now under it — on a busy machine before the `scroll` event,
 * which waits for the next frame. That move does not take the option the
 * keys reached; only a real move of the mouse does (ARIA APG menu). The play
 * function sends Safari's move itself, right after the scroll, in every
 * engine: the order a busy Safari gives. */
export const MouseRestingWhereItOpens: Story = {
  parameters: {
    layout: 'fullscreen',
    // A behaviour, not a look: LowWindow captures the scrolled menu.
    visual: { disable: true },
  },
  render: LowWindow.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    canvas.getByRole('button', { name: 'Move to project' }).focus();
    await userEvent.keyboard('{Enter}');
    const first = await page.findByRole('menuitem', { name: 'Project 1' });
    await waitFor(() => expect(first).toHaveFocus());
    const menu = page.getByRole('menu');
    await expect(menu.scrollTop).toBe(0);
    const box = menu.getBoundingClientRect();
    const mouse = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

    const reached = page.getByRole('menuitem', { name: 'Project 30' });
    // The keys' step, and the scroll it brings, in one go: WebKit brings a
    // focused option into view later than `focus()` returns.
    reached.focus({ preventScroll: true });
    reached.scrollIntoView({ block: 'nearest' });
    const scrolled = menu.scrollTop;
    sendSafarisMadeUpMove(mouse);
    await expect(scrolled).toBeGreaterThan(0);

    await nextFrame();
    await nextFrame();
    await expect(reached).toHaveFocus();
    await expect(reached).toHaveAttribute('data-highlighted');
  },
};

/** What Safari sends to whatever lies under a mouse that stays still, once
 * the content under it has moved: no movement, at the place it rests. */
function sendSafarisMadeUpMove(at: { x: number; y: number }) {
  const under = document.elementFromPoint(at.x, at.y);
  if (under === null) throw new Error(`nothing under the mouse at ${at.x},${at.y}`);
  const where = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y };
  under.dispatchEvent(new PointerEvent('pointerover', where));
  under.dispatchEvent(new PointerEvent('pointermove', where));
  under.dispatchEvent(new MouseEvent('mousemove', where));
}
