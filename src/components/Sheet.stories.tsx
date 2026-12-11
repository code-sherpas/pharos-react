import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from './Sheet';
import { afterTheFocusIsPlaced, expectRevealedAboveFooter } from '../../stories/support/focusRoom';
import {
  expectPaddingWithoutScrollingSideways,
  resolvedPixels,
} from '../../stories/support/layerPadding';
import { Button } from './Button';
import { Badge } from './Badge';
import { Checkbox } from './Checkbox';

/**
 * `Sheet` is a **modal** panel docked to a viewport edge (Decision D18). It
 * wraps Base UI's `Dialog` — focus trap, scroll lock, backdrop, Escape /
 * backdrop-click dismiss, focus return to the trigger. Distinct from
 * `Popover` (non-modal, anchored) and `DropdownMenu` (menu-button).
 *
 * The `side` axis docks it to `right` (default), `left`, `top` or `bottom`.
 * On every side the header and the footer stay in view and only the body
 * scrolls between them, so in a low window the title and the actions are
 * never scrolled away (the LowWindow stories). A Sheet without a header or a
 * footer looks as it always did.
 */
const meta: Meta<typeof Sheet> = {
  title: 'Components/Sheet',
  component: Sheet,
};

export default meta;
type Story = StoryObj<typeof meta>;

function DemoContent({ side }: { side: string }) {
  return (
    <SheetContent side={side as never}>
      <SheetHeader>
        <SheetTitle>Edit profile</SheetTitle>
        <SheetDescription>Make changes to your profile here.</SheetDescription>
      </SheetHeader>
      <p>Panel body content goes here.</p>
      <SheetFooter>
        <SheetClose render={<Button intent="ghost">Cancel</Button>} />
        <SheetClose render={<Button>Save</Button>} />
      </SheetFooter>
    </SheetContent>
  );
}

/** Interactive: click the trigger to open the default (right) sheet. */
export const Default: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger render={<Button intent="secondary">Open sheet</Button>} />
      <DemoContent side="right" />
    </Sheet>
  ),
};

/** `defaultOpen` so the visual tests capture the docked panel + backdrop. */
export const Right: Story = {
  // Also captured with reduced motion, where the panel opens in place.
  parameters: {
    visual: {
      modes: { base: { width: 1200 }, 'reduced-motion': { width: 1200, reducedMotion: true } },
    },
  },
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Open</Button>} />
      <DemoContent side="right" />
    </Sheet>
  ),
};

export const Left: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Open</Button>} />
      <DemoContent side="left" />
    </Sheet>
  ),
};

export const Top: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Open</Button>} />
      <DemoContent side="top" />
    </Sheet>
  ),
};

/**
 * Docked at the bottom. On an iPhone held upright (`iphone`: the island takes
 * 59px at the top and the home bar 34px at the bottom of an app that fills the
 * screen), the footer's actions sit above the home bar, and the footer still
 * paints down to the screen's edge.
 */
export const Bottom: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Open</Button>} />
      <DemoContent side="bottom" />
    </Sheet>
  ),
  parameters: {
    visual: {
      modes: {
        base: { width: 1200 },
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    },
  },
};

type Side = 'top' | 'right' | 'bottom' | 'left';

const EXPORT_TERMS = [
  'The export holds every project, task and comment of the workspace.',
  'Files attached to tasks are included as links, not as copies.',
  'Links to attached files stay valid for seven days after the export.',
  'Private projects are included only for the people who can see them.',
  'Guests of the workspace never receive an export.',
  'The export is a ZIP archive with one CSV file per kind of record.',
  'Dates in the export are written in UTC, in ISO 8601.',
  'Names of people are included; their email addresses are not.',
  'Deleted projects are left out, even if they are still in the bin.',
  'Archived projects are included and marked as archived.',
  'Custom fields are exported as extra columns, one per field.',
  'Automations are listed, but their run history is not included.',
  'An export can take up to an hour for a large workspace.',
  'We email you a link to the archive when it is ready.',
  'The link to the archive works for forty-eight hours.',
  'Only admins of the workspace can start an export.',
  'Every export is recorded in the audit log of the workspace.',
  'Starting a new export cancels one that is still being prepared.',
  'An export does not change or lock anything in the workspace.',
  'People can keep working while the export is being prepared.',
  'The archive is encrypted while it is stored on our servers.',
  'We delete the archive from our servers when its link expires.',
  'Integrations are listed by name, without their credentials.',
  'Time entries are included with the task they belong to.',
  'Comments keep the name of who wrote them and when.',
  'Reactions to comments are counted, not listed one by one.',
  'Exports are limited to one a day for each workspace.',
  'Questions about exports go to the support address of your plan.',
];

/** Whether `element` is what the person sees at the point `y` of its centre line. */
function isSeenAt(element: Element, y: number): boolean {
  const box = element.getBoundingClientRect();
  const seen = element.ownerDocument.elementFromPoint(box.x + box.width / 2, y);
  return seen !== null && (seen === element || element.contains(seen));
}

function isSeen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  return isSeenAt(element, box.y + box.height / 2);
}

/**
 * Whether each corner of `element`, just inside it — inside the curve of a
 * rounded corner, which the browser's hit testing follows — is what the
 * person sees there.
 */
function cornersSeen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const radius = Math.min(
    parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
    box.width / 2,
    box.height / 2,
  );
  const inset = Math.ceil(radius * 0.3) + 1;
  const corners = [
    [box.left + inset, box.top + inset],
    [box.right - inset, box.top + inset],
    [box.left + inset, box.bottom - inset],
    [box.right - inset, box.bottom - inset],
  ] as const;
  return corners.every(function seenAt([x, y]) {
    const seen = element.ownerDocument.elementFromPoint(x, y);
    return seen !== null && (seen === element || element.contains(seen));
  });
}

/**
 * Scrolled away from both ends, the pinned header starts at the panel's very
 * top edge and the footer ends at its very bottom edge: what the person sees
 * just inside each edge is the header (the footer), never the scrolling text.
 */
async function expectEdgesFlush(panel: HTMLElement, header: HTMLElement, footer: HTMLElement) {
  // Not before the panel has placed the focused control, in the frame after
  // the focus moved: a scroll made before that frame is replaced.
  await afterTheFocusIsPlaced();
  panel.scrollTop = (panel.scrollHeight - panel.clientHeight) / 2;
  await waitFor(() => {
    const box = panel.getBoundingClientRect();
    expect(header.getBoundingClientRect().top).toBeCloseTo(box.top, 0);
    expect(footer.getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 0);
    const x = box.left + box.width / 2;
    expect(header.contains(panel.ownerDocument.elementFromPoint(x, box.top + 1))).toBe(true);
    expect(footer.contains(panel.ownerDocument.elementFromPoint(x, box.bottom - 2))).toBe(true);
  });
}

function LowWindowSheet({ side }: { side: Side }) {
  return (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Export the workspace</SheetTitle>
          <SheetDescription>Read what the export holds before you start it.</SheetDescription>
        </SheetHeader>
        {EXPORT_TERMS.map(function term(text) {
          return (
            <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
              {text}
            </p>
          );
        })}
        <label
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
        >
          <Checkbox />I have read what the export holds
        </label>
        <SheetFooter>
          <SheetClose render={<Button intent="ghost">Not now</Button>} />
          <Button>Start the export</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/**
 * The checks every LowWindow story makes, whatever the side: the body scrolls
 * between the pinned header and footer, the focus starts on the checkbox at
 * the end of the text, wholly between them (WCAG 2.4.11), and, scrolled away
 * from the top, the title and the action stay in view.
 */
async function playLowWindow({ canvasElement }: { canvasElement: HTMLElement }) {
  const page = within(canvasElement.ownerDocument.body);
  const sheet = await page.findByRole('dialog', { name: 'Export the workspace' });
  await waitFor(() => expect(sheet).toHaveAttribute('data-pharos-scrollable'));
  await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
  await expect(sheet).not.toHaveAttribute('data-pharos-unpinned');

  // No taller than the window.
  const box = sheet.getBoundingClientRect();
  await expect(box.top).toBeGreaterThanOrEqual(0);
  await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);

  const agree = page.getByRole('checkbox', { name: 'I have read what the export holds' });
  await waitFor(() => expect(agree).toHaveFocus());
  const header = sheet.querySelector('[data-pharos-slot="sheet-header"]')!;
  const footer = sheet.querySelector('[data-pharos-slot="sheet-footer"]')!;
  await waitFor(() => {
    const focused = agree.getBoundingClientRect();
    expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
    expectRevealedAboveFooter(agree, footer);
    expect(isSeen(agree)).toBe(true);
  });

  await expect(sheet.scrollTop).toBeGreaterThan(0);
  await expect(isSeen(page.getByRole('heading', { name: 'Export the workspace' }))).toBe(true);
  await expect(isSeen(page.getByRole('button', { name: 'Start the export' }))).toBe(true);
  await expect(isSeen(page.getByText(EXPORT_TERMS[0]!))).toBe(false);
}

/**
 * In a low window — here a landscape phone's width, with more text than the
 * capture's height — the right Sheet keeps its header at the top and its
 * footer at the bottom, and only the text scrolls between them. With room to
 * spare (Right) it looks as it always did.
 */
export const LowWindowRight: Story = {
  render: () => <LowWindowSheet side="right" />,
  parameters: {
    visual: {
      modes: {
        'landscape-phone': { width: 844 },
        // Upright on an iPhone: the title below the island, the actions above the home bar.
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    },
  },
  play: playLowWindow,
};

/** The same, docked on the left. */
export const LowWindowLeft: Story = {
  render: () => <LowWindowSheet side="left" />,
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: playLowWindow,
};

/** The same, docked at the top: the panel is as tall as the window at most. */
export const LowWindowTop: Story = {
  render: () => <LowWindowSheet side="top" />,
  parameters: {
    visual: {
      modes: {
        'landscape-phone': { width: 844 },
        // Upright on an iPhone: taller than the screen, it stops above the home bar.
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    },
  },
  play: playLowWindow,
};

/**
 * The same, docked at the bottom. On an iPhone turned sideways
 * (`iphone-sideways`: the island takes 59px on each side and the home bar 21px
 * at the bottom), the title, the text and the actions stay clear of them.
 */
export const LowWindowBottom: Story = {
  render: () => <LowWindowSheet side="bottom" />,
  parameters: {
    visual: {
      modes: {
        'landscape-phone': { width: 844 },
        'iphone-sideways': { width: 844, safeArea: { top: 0, right: 59, bottom: 21, left: 59 } },
        // Upright: taller than the screen, it stops below the island.
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    },
  },
  play: playLowWindow,
};

/** A pharos-tokens length in CSS pixels, as the browser resolves it. */
function tokenPixels(token: string): string {
  const probe = document.createElement('div');
  probe.style.paddingTop = `var(${token})`;
  document.body.appendChild(probe);
  const pixels = getComputedStyle(probe).paddingTop;
  probe.remove();
  return pixels;
}

async function findSheet(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement.ownerDocument.body);
  const sheet = await page.findByRole('dialog', { name });
  await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
  return sheet;
}

/**
 * A Sheet with neither a header nor a footer — a navigation drawer — keeps
 * the panel's own padding on every edge, as before the header and the footer
 * were pinned. Two differences: while it scrolls, the edge shadow on the
 * panel's own edge past which content remains, and a scroll padding of
 * `spacing.4` that keeps a focused link's ring clear of that shadow.
 */
export const WithoutHeaderOrFooter: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Menu</Button>} />
      <SheetContent side="left" aria-label="Navigation">
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pharos-spacing-3)' }}>
          {['Dashboard', 'Projects', 'Team', 'Reports', 'Settings'].map(function link(label) {
            return (
              <a key={label} href={`#${label.toLowerCase()}`}>
                {label}
              </a>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    const sheet = await findSheet(canvasElement, 'Navigation');
    const padding = tokenPixels('--pharos-spacing-6');
    await expect(getComputedStyle(sheet).paddingTop).toBe(padding);
    await expect(getComputedStyle(sheet).paddingBottom).toBe(padding);
    await expect(sheet).not.toHaveAttribute('data-pharos-scrollable');
  },
};

/**
 * The header, the fields and the footer inside one `<form>`, the panel's only
 * child (a form that submits from its footer): the header and the footer
 * still take over the panel's top and bottom padding, so they start and end
 * flush with its edges and stay pinned when the form scrolls.
 */
export const FormInside: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Edit caption</Button>} />
      <SheetContent>
        <form
          // Grows to the panel's height, so the footer sits at its end.
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            gap: 'var(--pharos-spacing-4)',
          }}
          onSubmit={function keepTheStoryOpen(event) {
            event.preventDefault();
          }}
        >
          <SheetHeader>
            <SheetTitle>Edit caption</SheetTitle>
            <SheetDescription>The caption shows under the lesson video.</SheetDescription>
          </SheetHeader>
          <p style={{ margin: 0 }}>Panel body content goes here.</p>
          <SheetFooter>
            <SheetClose render={<Button intent="ghost">Cancel</Button>} />
            <Button type="submit">Save</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    const sheet = await findSheet(canvasElement, 'Edit caption');
    const header = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-header"]')!;
    const footer = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-footer"]')!;
    const padding = tokenPixels('--pharos-spacing-6');
    await expect(getComputedStyle(sheet).paddingTop).toBe('0px');
    await expect(getComputedStyle(sheet).paddingBottom).toBe('0px');
    await expect(getComputedStyle(header).paddingTop).toBe(padding);
    await expect(getComputedStyle(footer).paddingBottom).toBe(padding);
  },
};

/**
 * Something the consumer puts before the header — here a step indicator, then
 * a form with the header — keeps the room the panel's top padding gave it,
 * and stays where it always was. The panel itself has no top padding, so the
 * header, once pinned, sticks to its very edge (LowWindowBeforeTheHeader).
 */
export const BeforeTheHeader: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Invite</Button>} />
      <SheetContent>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>Step 2 of 3</p>
        <form style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pharos-spacing-4)' }}>
          <SheetHeader>
            <SheetTitle>Invite people</SheetTitle>
            <SheetDescription>They join the workspace as members.</SheetDescription>
          </SheetHeader>
          <p style={{ margin: 0 }}>Panel body content goes here.</p>
        </form>
        <SheetFooter>
          <SheetClose render={<Button>Done</Button>} />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    const sheet = await findSheet(canvasElement, 'Invite people');
    const header = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-header"]')!;
    const step = within(sheet).getByText('Step 2 of 3');
    // The step indicator keeps the room the panel's padding gave it…
    await expect(step.getBoundingClientRect().top - sheet.getBoundingClientRect().top).toBeCloseTo(
      parseFloat(tokenPixels('--pharos-spacing-6')),
      0,
    );
    // …but the panel has none, so the header can stick to its very edge; the
    // gap above the header is its own (and given back to the flow).
    await expect(getComputedStyle(sheet).paddingTop).toBe('0px');
    await expect(getComputedStyle(header).paddingTop).toBe(tokenPixels('--pharos-spacing-4'));
    // The footer is the panel's last child: it takes over the bottom padding.
    await expect(getComputedStyle(sheet).paddingBottom).toBe('0px');
  },
};

/**
 * Something before the header and something after the footer, in a low
 * window: a step indicator first, a note on what happens next last. Once the
 * text scrolls, the header sticks to the panel's very top edge and the footer
 * to its bottom edge, so nothing shows above the title or below the actions,
 * and the focus — on the checkbox at the end of the text — lies wholly
 * between them (WCAG 2.4.11). Scrolled to either end, the step indicator and
 * the note keep the room the panel's padding gave them.
 */
export const LowWindowBeforeTheHeader: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
      <SheetContent>
        <Badge style={{ alignSelf: 'flex-start' }}>Step 2 of 3</Badge>
        <SheetHeader>
          <SheetTitle>Export the workspace</SheetTitle>
          <SheetDescription>Read what the export holds before you start it.</SheetDescription>
        </SheetHeader>
        {EXPORT_TERMS.map(function term(text) {
          return (
            <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
              {text}
            </p>
          );
        })}
        <label
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
        >
          <Checkbox />I have read what the export holds
        </label>
        <SheetFooter>
          <SheetClose render={<Button intent="ghost">Not now</Button>} />
          <Button>Start the export</Button>
        </SheetFooter>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>
          Next: choose where we send the link.
        </p>
      </SheetContent>
    </Sheet>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const sheet = await page.findByRole('dialog', { name: 'Export the workspace' });
    await waitFor(() => expect(sheet).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
    await expect(sheet).not.toHaveAttribute('data-pharos-unpinned');
    const header = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-header"]')!;
    const footer = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-footer"]')!;

    // The focus starts on the checkbox at the end of the text: every corner
    // of it is seen, wholly between the pinned header and footer.
    const agree = page.getByRole('checkbox', { name: 'I have read what the export holds' });
    await waitFor(() => expect(agree).toHaveFocus());
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(cornersSeen(agree)).toBe(true);
    });

    await expectEdgesFlush(sheet, header, footer);

    // At either end, what comes first and last keeps the panel's padding.
    const padding = parseFloat(tokenPixels('--pharos-spacing-6'));
    sheet.scrollTop = 0;
    const step = page.getByText('Step 2 of 3');
    await waitFor(() => {
      expect(step.getBoundingClientRect().top - sheet.getBoundingClientRect().top).toBeCloseTo(
        padding,
        0,
      );
      expect(isSeen(step)).toBe(true);
    });
    sheet.scrollTop = sheet.scrollHeight;
    const next = page.getByText('Next: choose where we send the link.');
    await waitFor(() => {
      expect(
        sheet.getBoundingClientRect().bottom - next.getBoundingClientRect().bottom,
      ).toBeCloseTo(padding, 0);
      expect(isSeen(next)).toBe(true);
    });
  },
};

/** The terms, the checkbox that ends them, and a form's own layout. */
const FORM_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  gap: 'var(--pharos-spacing-4)',
} as const;

function keepTheStoryOpen(event: { preventDefault(): void }) {
  event.preventDefault();
}

function ExportTerms() {
  return (
    <>
      {EXPORT_TERMS.map(function term(text) {
        return (
          <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
            {text}
          </p>
        );
      })}
      <label
        style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
      >
        <Checkbox />I have read what the export holds
      </label>
    </>
  );
}

function ExportHeader() {
  return (
    <SheetHeader>
      <SheetTitle>Export the workspace</SheetTitle>
      <SheetDescription>Read what the export holds before you start it.</SheetDescription>
    </SheetHeader>
  );
}

function ExportFooter() {
  return (
    <SheetFooter>
      <SheetClose render={<Button intent="ghost">Not now</Button>} />
      <Button type="submit">Start the export</Button>
    </SheetFooter>
  );
}

/**
 * The checks of the LowWindow stories whose header and footer sit in a form,
 * wherever: the focus starts on the checkbox at the end of the terms, every
 * corner of it seen, between the pinned edges (WCAG 2.4.11); halfway down,
 * the header starts at the panel's very top edge and the footer ends at its
 * very bottom edge, with nothing showing past them across the panel's width;
 * and the title and the actions keep `room` (CSS pixels) from those edges.
 */
function playPinnedInForm(room: number) {
  return async function play({ canvasElement }: { canvasElement: HTMLElement }) {
    const page = within(canvasElement.ownerDocument.body);
    const sheet = await page.findByRole('dialog', { name: 'Export the workspace' });
    await waitFor(() => expect(sheet).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
    await expect(sheet).not.toHaveAttribute('data-pharos-unpinned');
    const header = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-header"]')!;
    const footer = sheet.querySelector<HTMLElement>('[data-pharos-slot="sheet-footer"]')!;

    const agree = page.getByRole('checkbox', { name: 'I have read what the export holds' });
    await waitFor(() => expect(agree).toHaveFocus());
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(cornersSeen(agree)).toBe(true);
    });

    await expectPinnedWithRoom(sheet, header, footer, room);
  };
}

/**
 * Halfway down the panel: the header and the footer are flush with its edges,
 * what the person sees just inside each edge — left, middle and right — is
 * them, and the title and the last action keep `room` from the edges.
 */
async function expectPinnedWithRoom(
  panel: HTMLElement,
  header: HTMLElement,
  footer: HTMLElement,
  room: number,
) {
  // Not before the panel has placed the focused control, in the frame after
  // the focus moved: a scroll made before that frame is replaced.
  await afterTheFocusIsPlaced();
  panel.scrollTop = (panel.scrollHeight - panel.clientHeight) / 2;
  const title = header.querySelector('h1, h2, h3, h4, h5, h6')!;
  const action = footer.lastElementChild!;
  await waitFor(() => {
    const box = panel.getBoundingClientRect();
    expect(header.getBoundingClientRect().top).toBeCloseTo(box.top, 0);
    expect(footer.getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 0);
    for (const x of [box.left + 4, box.left + box.width / 2, box.right - 4]) {
      expect(header.contains(panel.ownerDocument.elementFromPoint(x, box.top + 1))).toBe(true);
      expect(footer.contains(panel.ownerDocument.elementFromPoint(x, box.bottom - 2))).toBe(true);
    }
    expect(title.getBoundingClientRect().top - box.top).toBeCloseTo(room, 0);
    expect(box.bottom - action.getBoundingClientRect().bottom).toBeCloseTo(room, 0);
  });
}

/**
 * A step indicator, then a `<form>` holding the header, the terms and the
 * footer, then a note: the header is first in a child that is not first, and
 * the footer last in a child that is not last. Pinned, they still sit at the
 * panel's very edges, with the gap above the header (below the footer) as
 * their own room: 16px (`spacing.4`).
 */
export const LowWindowFormAfterStep: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
      <SheetContent>
        <Badge style={{ alignSelf: 'flex-start' }}>Step 2 of 3</Badge>
        <form style={FORM_STYLE} onSubmit={keepTheStoryOpen}>
          <ExportHeader />
          <ExportTerms />
          <ExportFooter />
        </form>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>
          Next: choose where we send the link.
        </p>
      </SheetContent>
    </Sheet>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: playPinnedInForm(16),
};

/**
 * A `<form>` that starts with a hidden input (a CSRF token, a server action's
 * id) and ends with another: they are not something before the header or
 * after the footer, so the header and the footer still come first and last
 * and carry the panel's padding — 24px (`spacing.6`) of room, flush with the
 * edges.
 */
export const LowWindowFormWithHiddenInputs: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
      <SheetContent>
        <form style={FORM_STYLE} onSubmit={keepTheStoryOpen}>
          <input type="hidden" name="csrf" value="token" />
          <ExportHeader />
          <ExportTerms />
          <ExportFooter />
          <input type="hidden" name="action" value="export" />
        </form>
      </SheetContent>
    </Sheet>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: playPinnedInForm(24),
};

/**
 * The header, the terms and the footer in a `<div>` inside the form (a
 * consumer's own layout wrapper): the header and the footer still come first
 * and last, so they carry the panel's padding — 24px of room, flush with the
 * edges.
 */
export const LowWindowWrappedInForm: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Export workspace</Button>} />
      <SheetContent>
        <form style={FORM_STYLE} onSubmit={keepTheStoryOpen}>
          <div style={FORM_STYLE}>
            <ExportHeader />
            <ExportTerms />
            <ExportFooter />
          </div>
        </form>
      </SheetContent>
    </Sheet>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: playPinnedInForm(24),
};

/**
 * The Sheet's padding is public: `--pharos-sheet-padding-inline` and
 * `--pharos-sheet-padding-block`, `spacing.6` when unset. Here both are
 * `spacing.4`; the pinned header and footer and the edge shadows follow it,
 * so they span exactly the panel's width and it never scrolls sideways.
 */
export const OwnPadding: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button intent="secondary">Open</Button>} />
      <SheetContent
        side="right"
        style={
          {
            '--pharos-sheet-padding-inline': 'var(--pharos-spacing-4)',
            '--pharos-sheet-padding-block': 'var(--pharos-spacing-4)',
          } as CSSProperties
        }
      >
        <SheetHeader>
          <SheetTitle>Edit profile</SheetTitle>
          <SheetDescription>Make changes to your profile here.</SheetDescription>
        </SheetHeader>
        <p>Panel body content goes here.</p>
        <SheetFooter>
          <SheetClose render={<Button intent="ghost">Cancel</Button>} />
          <SheetClose render={<Button>Save</Button>} />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const sheet = await page.findByRole('dialog', { name: 'Edit profile' });
    await Promise.all(sheet.getAnimations().map((animation) => animation.finished));
    const room = resolvedPixels('var(--pharos-spacing-4)');
    await expectPaddingWithoutScrollingSideways(sheet, { inline: room, block: room });
  },
};
