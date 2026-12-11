import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './Dialog';
import { Badge } from './Badge';
import { afterTheFocusIsPlaced, expectRevealedAboveFooter } from '../../stories/support/focusRoom';
import {
  expectPaddingWithoutScrollingSideways,
  resolvedPixels,
} from '../../stories/support/layerPadding';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Input } from './Input';
import { Textarea } from './Textarea';

/**
 * `Dialog` is a **centered** modal panel (Decision D19). It wraps Base UI's
 * `Dialog` — focus trap, scroll lock, backdrop, Escape / backdrop-click
 * dismiss, focus return to the trigger. Sibling of `Sheet` (edge-docked);
 * distinct from `Popover` (non-modal, anchored) and `DropdownMenu`
 * (menu-button). In every form the header and the footer stay in view and
 * only the body scrolls between them, so in a low window the title and the
 * actions are never scrolled away (LowWindow). Below the compact width
 * (`breakpoint.compact` in pharos-tokens) the same panel fills the screen. There its
 * height follows the visual viewport, so with a phone's on-screen keyboard
 * open the footer sits right above the keyboard and the focused field stays
 * in view; the centered panel stays within the visual viewport too (exercised
 * in the consumer harness: a story cannot open a keyboard).
 */
const meta: Meta<typeof Dialog> = {
  title: 'Components/Dialog',
  component: Dialog,
};

export default meta;
type Story = StoryObj<typeof meta>;

/** Interactive: click the trigger to open the centered dialog. */
export const Default: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete project?</DialogTitle>
          <DialogDescription>
            This permanently removes the project and all of its data.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Cancel</Button>} />
          <DialogClose render={<Button intent="destructive">Delete</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};

/** `defaultOpen` so the visual tests capture the centered panel + backdrop. */
export const Open: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete project?</DialogTitle>
          <DialogDescription>
            This permanently removes the project and all of its data.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Cancel</Button>} />
          <DialogClose render={<Button intent="destructive">Delete</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};

const FIELD_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--pharos-spacing-2)',
} as const;

function fieldId(label: string): string {
  return `compact-${label.toLowerCase().replaceAll(' ', '-')}`;
}

/**
 * Below the compact breakpoint: the visual tests capture it at a phone width, where
 * the dialog fills the screen. The form is taller than the screen, so the
 * body scrolls between the header and the footer, which stay in view.
 */
export const Compact: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>New pillar</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New pillar</DialogTitle>
          <DialogDescription>A pillar groups the categories of the taxonomy.</DialogDescription>
        </DialogHeader>
        {['Name', 'Owner', 'Short code', 'Review cycle'].map((label) => (
          <div key={label} style={FIELD_STYLE}>
            <label htmlFor={fieldId(label)}>{label}</label>
            <Input id={fieldId(label)} />
          </div>
        ))}
        {['Description', 'Notes for reviewers'].map((label) => (
          <div key={label} style={FIELD_STYLE}>
            <label htmlFor={fieldId(label)}>{label}</label>
            <Textarea id={fieldId(label)} rows={6} />
          </div>
        ))}
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Cancel</Button>} />
          <Button>Create pillar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  // `iphone`: the island and the home bar of an app that fills the screen —
  // the title stays below the one and the actions above the other.
  parameters: {
    visual: {
      modes: {
        phone: { width: 375 },
        iphone: { width: 390, safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
      },
    },
  },
};

const PILOT_TERMS = [
  'The pilot runs for twelve weeks from the day your workspace joins it.',
  'Features in the pilot can change or be withdrawn before they are released.',
  'We collect usage figures for the pilot features only, never the content you create.',
  'You can leave the pilot at any time from the workspace settings.',
  'Leaving the pilot keeps everything you created with its features.',
  'Support for pilot features is given on working days, in English and Spanish.',
  'Pilot features are not covered by the service level of your plan.',
  'We may ask you for an interview of thirty minutes about how you use them.',
  'An interview is always optional, and declining it changes nothing.',
  'Feedback you send may be quoted, without your name, in our release notes.',
  'Admins of the workspace can turn each pilot feature off for everyone.',
  'When the pilot ends, the features you used either ship or are removed.',
  'If a feature is removed, its data is exported for you before it goes.',
  'Pilot features may be slower than released ones while we measure them.',
  'We announce every change to a pilot feature in the workspace a week ahead.',
  'A pilot feature never changes the permissions people already have.',
  'Guests of the workspace do not see pilot features unless an admin allows it.',
  'Data created with a pilot feature stays in your workspace’s region.',
  'You can export what you created with a pilot feature at any time.',
  'We do not train any model on what you create with a pilot feature.',
  'Accessibility issues found in the pilot are fixed before the feature ships.',
  'Each pilot feature has its own page explaining what it does and how to leave it.',
  'Questions about the pilot go to the support address of your plan.',
  'We may end the pilot early, with two weeks’ notice to every admin.',
  'Joining the pilot again after leaving it starts a new twelve weeks.',
  'These terms add to the terms of your plan and do not replace them.',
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

/**
 * In a low window — here a landscape phone's width, with more text than the
 * capture's height — the centered panel stays centered and no taller than
 * the window, its header stays at the top and its footer at the bottom, and
 * only the terms scroll between them (no height breakpoint). The focus starts
 * on the checkbox at the end of the terms, revealed clear of the pinned
 * footer (WCAG 2.4.11). With room to spare (Open) it looks as it always did.
 */
export const LowWindow: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Join the pilot</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join the pilot programme</DialogTitle>
          <DialogDescription>Read the terms before your workspace joins.</DialogDescription>
        </DialogHeader>
        {PILOT_TERMS.map(function term(text) {
          return (
            <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
              {text}
            </p>
          );
        })}
        <label
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
        >
          <Checkbox />I have read the terms of the pilot
        </label>
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Not now</Button>} />
          <Button>Join the pilot</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Join the pilot programme' });
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    await expect(dialog).toHaveAttribute('data-pharos-mode', 'centered');
    await expect(dialog).not.toHaveAttribute('data-pharos-unpinned');

    // Still centered, and no taller than the window.
    const box = dialog.getBoundingClientRect();
    await expect(Math.abs(box.left + box.width / 2 - window.innerWidth / 2)).toBeLessThan(1);
    await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);

    // The focus starts on the checkbox at the end of the terms: in view,
    // wholly between the pinned header and footer.
    const agree = page.getByRole('checkbox', { name: 'I have read the terms of the pilot' });
    await waitFor(() => expect(agree).toHaveFocus());
    const header = dialog.querySelector('[data-pharos-slot="dialog-header"]')!;
    const footer = dialog.querySelector('[data-pharos-slot="dialog-footer"]')!;
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(isSeen(agree)).toBe(true);
    });

    // Scrolled away from the top, the title and the action stay in view.
    await expect(dialog.scrollTop).toBeGreaterThan(0);
    await expect(isSeen(page.getByRole('heading', { name: 'Join the pilot programme' }))).toBe(
      true,
    );
    await expect(isSeen(page.getByRole('button', { name: 'Join the pilot' }))).toBe(true);
    await expect(isSeen(page.getByText(PILOT_TERMS[0]!))).toBe(false);
  },
};

/**
 * The same low window, scrolled halfway through the terms: content remains
 * above and below, so a shadow marks both sides — under the pinned header and
 * over the pinned footer — the same shadow as ScrollArea's. At the start only
 * the bottom shows it, and at the end (LowWindow) only the top.
 */
export const LowWindowHalfway: Story = {
  render: LowWindow.render,
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Join the pilot programme' });
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    // The focus first goes to the checkbox at the end; then the person scrolls back up.
    const agree = page.getByRole('checkbox', { name: 'I have read the terms of the pilot' });
    await waitFor(() => expect(agree).toHaveFocus());
    // The panel places the focused control in the frame after the focus
    // moved; scrolling before that frame would be undone (WebKit can paint it
    // late here).
    await afterTheFocusIsPlaced();

    dialog.scrollTop = 0;
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-overflow-bottom'));
    await expect(dialog).not.toHaveAttribute('data-pharos-overflow-top');

    dialog.scrollTop = (dialog.scrollHeight - dialog.clientHeight) / 2;
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-overflow-top'));
    await expect(dialog).toHaveAttribute('data-pharos-overflow-bottom');

    // Each shadow is cast from the pinned edge, over the body.
    const header = dialog.querySelector('[data-pharos-slot="dialog-header"]')!;
    const footer = dialog.querySelector('[data-pharos-slot="dialog-footer"]')!;
    const [top, bottom] = Array.from(
      dialog.querySelectorAll(':scope > [data-pharos-slot="scroll-edge-shadow"]'),
    );
    await expect(top!.getBoundingClientRect().bottom).toBeCloseTo(
      header.getBoundingClientRect().bottom,
      0,
    );
    await expect(bottom!.getBoundingClientRect().top).toBeCloseTo(
      footer.getBoundingClientRect().top,
      0,
    );
    await waitFor(() => expect(getComputedStyle(top!).opacity).toBe('1'));
    await waitFor(() => expect(getComputedStyle(bottom!).opacity).toBe('1'));
  },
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

/**
 * Only a header that comes first — in the panel, or in its first child, such
 * as a `<form>` holding the header, the fields and the footer — takes over the
 * panel's top padding. Here a step indicator comes before a form with the
 * header: it keeps the room the padding gave it and stays where it always
 * was, while the panel itself has none, so the header, once pinned, sticks to
 * its very edge (LowWindowBeforeTheHeader). The footer, last in the panel,
 * takes over the bottom padding.
 */
export const BeforeTheHeader: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Invite people</Button>} />
      <DialogContent>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>Step 2 of 3</p>
        <form style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pharos-spacing-4)' }}>
          <DialogHeader>
            <DialogTitle>Invite people</DialogTitle>
            <DialogDescription>They join the workspace as members.</DialogDescription>
          </DialogHeader>
          <p style={{ margin: 0 }}>Dialog body content goes here.</p>
        </form>
        <DialogFooter>
          <DialogClose render={<Button>Done</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Invite people' });
    const header = dialog.querySelector<HTMLElement>('[data-pharos-slot="dialog-header"]')!;
    const step = within(dialog).getByText('Step 2 of 3');
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    await expect(step.getBoundingClientRect().top - dialog.getBoundingClientRect().top).toBeCloseTo(
      parseFloat(tokenPixels('--pharos-spacing-6')),
      0,
    );
    await expect(getComputedStyle(dialog).paddingTop).toBe('0px');
    await expect(getComputedStyle(header).paddingTop).toBe(tokenPixels('--pharos-spacing-4'));
    await expect(getComputedStyle(dialog).paddingBottom).toBe('0px');
  },
};

/**
 * Something before the header and something after the footer, in a low
 * window: a step indicator first, a note on what happens next last. Once the
 * terms scroll, the header sticks to the panel's very top edge and the footer
 * to its bottom edge, so nothing shows above the title or below the actions,
 * and the focus — on the checkbox at the end of the terms — lies wholly
 * between them (WCAG 2.4.11). Scrolled to either end, the step indicator and
 * the note keep the room the panel's padding gave them.
 */
export const LowWindowBeforeTheHeader: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Join the pilot</Button>} />
      <DialogContent>
        <Badge style={{ alignSelf: 'flex-start' }}>Step 2 of 3</Badge>
        <DialogHeader>
          <DialogTitle>Join the pilot programme</DialogTitle>
          <DialogDescription>Read the terms before your workspace joins.</DialogDescription>
        </DialogHeader>
        {PILOT_TERMS.map(function term(text) {
          return (
            <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
              {text}
            </p>
          );
        })}
        <label
          style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
        >
          <Checkbox />I have read the terms of the pilot
        </label>
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Not now</Button>} />
          <Button>Join the pilot</Button>
        </DialogFooter>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>
          Next: choose which features to try first.
        </p>
      </DialogContent>
    </Dialog>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Join the pilot programme' });
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    await expect(dialog).toHaveAttribute('data-pharos-mode', 'centered');
    await expect(dialog).not.toHaveAttribute('data-pharos-unpinned');
    const header = dialog.querySelector<HTMLElement>('[data-pharos-slot="dialog-header"]')!;
    const footer = dialog.querySelector<HTMLElement>('[data-pharos-slot="dialog-footer"]')!;

    // The focus starts on the checkbox at the end of the terms: every corner
    // of it is seen, wholly between the pinned header and footer.
    const agree = page.getByRole('checkbox', { name: 'I have read the terms of the pilot' });
    await waitFor(() => expect(agree).toHaveFocus());
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(cornersSeen(agree)).toBe(true);
    });

    await expectEdgesFlush(dialog, header, footer);

    // At either end, what comes first and last keeps the panel's padding.
    const padding = parseFloat(tokenPixels('--pharos-spacing-6'));
    dialog.scrollTop = 0;
    const step = page.getByText('Step 2 of 3');
    await waitFor(() => {
      expect(step.getBoundingClientRect().top - dialog.getBoundingClientRect().top).toBeCloseTo(
        padding,
        0,
      );
      expect(isSeen(step)).toBe(true);
    });
    dialog.scrollTop = dialog.scrollHeight;
    const next = page.getByText('Next: choose which features to try first.');
    await waitFor(() => {
      expect(
        dialog.getBoundingClientRect().bottom - next.getBoundingClientRect().bottom,
      ).toBeCloseTo(padding, 0);
      expect(isSeen(next)).toBe(true);
    });
  },
};

/**
 * Halfway down the panel: the header and the footer are flush with its edges,
 * what the person sees just inside each edge — left, middle and right — is
 * them, and the title and the last action keep `room` from the edges. The left
 * and right points are where each rounded corner's curve meets the straight
 * edge: nearer the side they would fall outside the panel's curve, where the
 * person sees the backdrop — and where Firefox's hit testing, which follows
 * the curve, finds it.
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
  const corner = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0;
  await waitFor(() => {
    const box = panel.getBoundingClientRect();
    expect(header.getBoundingClientRect().top).toBeCloseTo(box.top, 0);
    expect(footer.getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 0);
    const side = Math.max(corner, 4);
    for (const x of [box.left + side, box.left + box.width / 2, box.right - side]) {
      expect(header.contains(panel.ownerDocument.elementFromPoint(x, box.top + 1))).toBe(true);
      expect(footer.contains(panel.ownerDocument.elementFromPoint(x, box.bottom - 2))).toBe(true);
    }
    expect(title.getBoundingClientRect().top - box.top).toBeCloseTo(room, 0);
    expect(box.bottom - action.getBoundingClientRect().bottom).toBeCloseTo(room, 0);
  });
}

const FORM_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  gap: 'var(--pharos-spacing-4)',
} as const;

function keepTheStoryOpen(event: { preventDefault(): void }) {
  event.preventDefault();
}

/**
 * A `<form>` that starts and ends with hidden inputs (a CSRF token, a server
 * action's id) and holds the header, the terms and the footer in a layout
 * `<div>`: the hidden inputs are not something before the header or after the
 * footer, so the header and the footer still come first and last and carry
 * the panel's padding — pinned flush with the edges, with 24px (`spacing.6`)
 * of room around the title and the actions.
 */
export const LowWindowWrappedInFormWithHiddenInputs: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Join the pilot</Button>} />
      <DialogContent>
        <form style={FORM_STYLE} onSubmit={keepTheStoryOpen}>
          <input type="hidden" name="csrf" value="token" />
          <div style={FORM_STYLE}>
            <DialogHeader>
              <DialogTitle>Join the pilot programme</DialogTitle>
              <DialogDescription>Read the terms before your workspace joins.</DialogDescription>
            </DialogHeader>
            {PILOT_TERMS.map(function term(text) {
              return (
                <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
                  {text}
                </p>
              );
            })}
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--pharos-spacing-2)',
              }}
            >
              <Checkbox />I have read the terms of the pilot
            </label>
            <DialogFooter>
              <DialogClose render={<Button intent="ghost">Not now</Button>} />
              <Button type="submit">Join the pilot</Button>
            </DialogFooter>
          </div>
          <input type="hidden" name="action" value="join" />
        </form>
      </DialogContent>
    </Dialog>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Join the pilot programme' });
    await waitFor(() => expect(dialog).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    await expect(dialog).not.toHaveAttribute('data-pharos-unpinned');
    const header = dialog.querySelector<HTMLElement>('[data-pharos-slot="dialog-header"]')!;
    const footer = dialog.querySelector<HTMLElement>('[data-pharos-slot="dialog-footer"]')!;

    const agree = page.getByRole('checkbox', { name: 'I have read the terms of the pilot' });
    await waitFor(() => expect(agree).toHaveFocus());
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(cornersSeen(agree)).toBe(true);
    });

    await expectPinnedWithRoom(dialog, header, footer, 24);
  },
};

/**
 * The panel's padding is public: `--pharos-dialog-padding-inline` and
 * `--pharos-dialog-padding-block`, `spacing.6` when unset. Here both are
 * `spacing.4`, as a product may want on a phone's full-screen form (`phone`,
 * where 24px leaves a field's help text too little room at 320px). The pinned
 * header, the pinned footer and the edge shadows derive from the same value,
 * so they span exactly the panel's width and it never scrolls sideways.
 */
export const OwnPadding: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Join the pilot</Button>} />
      <DialogContent
        style={
          {
            '--pharos-dialog-padding-inline': 'var(--pharos-spacing-4)',
            '--pharos-dialog-padding-block': 'var(--pharos-spacing-4)',
          } as CSSProperties
        }
      >
        <DialogHeader>
          <DialogTitle>Join the pilot programme</DialogTitle>
          <DialogDescription>Read the terms before your workspace joins.</DialogDescription>
        </DialogHeader>
        {PILOT_TERMS.map(function term(text) {
          return (
            <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
              {text}
            </p>
          );
        })}
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Not now</Button>} />
          <Button>Join the pilot</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  parameters: {
    visual: { modes: { base: { width: 1200 }, phone: { width: 375 } } },
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Join the pilot programme' });
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    const room = resolvedPixels('var(--pharos-spacing-4)');
    await expectPaddingWithoutScrollingSideways(dialog, { inline: room, block: room });
  },
};

/**
 * With no padding at all (`0`), for content that paints itself to the
 * panel's edges, such as a recording viewer: the player spans the whole
 * width, and so do the header, the footer and the edge shadows — still no
 * wider than the panel. The viewer keeps its own room around its title and
 * actions.
 */
export const NoPadding: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button>Watch the recording</Button>} />
      <DialogContent
        style={
          {
            '--pharos-dialog-padding-inline': '0px',
            '--pharos-dialog-padding-block': '0px',
          } as CSSProperties
        }
      >
        <DialogHeader>
          <div style={{ padding: 'var(--pharos-spacing-4)' }}>
            <DialogTitle>Weekly review, 4 December</DialogTitle>
          </div>
        </DialogHeader>
        <div
          data-testid="player"
          style={{ aspectRatio: '16 / 9', backgroundColor: 'var(--pharos-color-neutral-900)' }}
        />
        {PILOT_TERMS.map(function line(text) {
          return (
            <p key={text} style={{ margin: 0, paddingInline: 'var(--pharos-spacing-4)' }}>
              {text}
            </p>
          );
        })}
        <DialogFooter>
          <div style={{ padding: 'var(--pharos-spacing-4)' }}>
            <DialogClose render={<Button intent="ghost">Close</Button>} />
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  parameters: {
    visual: { modes: { base: { width: 1200 }, phone: { width: 375 } } },
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog', { name: 'Weekly review, 4 December' });
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    await expectPaddingWithoutScrollingSideways(dialog, { inline: 0, block: 0 });
    // The player reaches both sides of the panel.
    const player = page.getByTestId('player').getBoundingClientRect();
    const box = dialog.getBoundingClientRect();
    await expect(Math.abs(player.left - box.left)).toBeLessThan(0.5);
    await expect(Math.abs(player.right - box.right)).toBeLessThan(0.5);
  },
};
