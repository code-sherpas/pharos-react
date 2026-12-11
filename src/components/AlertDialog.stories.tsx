import { useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from './AlertDialog';
import { Badge } from './Badge';
import { afterTheFocusIsPlaced } from '../../stories/support/focusRoom';
import {
  expectPaddingWithoutScrollingSideways,
  resolvedPixels,
} from '../../stories/support/layerPadding';
import { Button } from './Button';

/**
 * `AlertDialog` asks for explicit permission before an action. It wraps Base
 * UI's `AlertDialog` (ARIA APG **alertdialog**): `role="alertdialog"` named by
 * its title and described by its description, focus starts on Cancel, Escape
 * equals Cancel, a click outside does nothing, and Action confirms and closes.
 * Same look as `Dialog`. Use it for every confirmation, destructive or not.
 *
 * For an operation that takes time, call `event.preventDefault()` in Action's
 * `onClick` and set `pending` until it ends (see the `Async` and
 * `AsyncWithRetry` stories). Pharos adds no text: the progress message and
 * the error are composed inside the content, in `role="status"` and
 * `role="alert"` regions that exist before their text arrives.
 */
const meta: Meta<typeof AlertDialog> = {
  title: 'Components/AlertDialog',
  component: AlertDialog,
};

export default meta;
type Story = StoryObj<typeof meta>;

/** Interactive destructive confirmation: focus lands on Cancel when it opens. */
export const Destructive: Story = {
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project and all of its data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
};

/** A confirmation that destroys nothing: the action keeps the primary intent. */
export const NonDestructive: Story = {
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger render={<Button>Publish course</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Publish course?</AlertDialogTitle>
          <AlertDialogDescription>
            Enrolled students will see it on their dashboard straight away.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction>Publish</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
};

/** `defaultOpen` so the visual tests capture the panel, the backdrop and the focused Cancel. */
export const Open: Story = {
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project and all of its data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
};

/**
 * Actions that say what they do, at 320px (what 1280px at 400% zoom leaves):
 * they do not fit side by side, so the footer wraps them onto two rows, at the
 * end and in reading order, and a label wider than a row wraps inside its
 * Button. Nothing runs off the edge. Shared by Dialog and Sheet.
 */
export const LongActionsNarrow: Story = {
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger render={<Button>Leave the assessment</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving your answer?</AlertDialogTitle>
          <AlertDialogDescription>
            The level you marked for «Customer care skills» is not saved yet.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep answering</AlertDialogCancel>
          <AlertDialogAction intent="destructive">
            Leave without saving the answer you have just marked
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
  parameters: { visual: { modes: { 'small-phone': { width: 320 } } } },
};

/** Waits `ms`, standing in for a request; resolves to whether it succeeded. */
function simulateRequest(ms: number, succeeds: boolean): Promise<boolean> {
  return new Promise(function settleLater(resolve) {
    setTimeout(resolve, ms, succeeds);
  });
}

/**
 * The confirmation of an operation that takes time, the way a consumer writes
 * it. `failFirst` makes the first attempt fail, to show the error and Retry.
 */
function AsyncDelete({ failFirst = false }: { failFirst?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const attempts = useRef(0);

  function openChange(next: boolean) {
    setOpen(next);
    if (next) setFailed(false);
  }

  async function confirmDelete(event: MouseEvent) {
    // Keep it open: it closes once the deletion has finished.
    event.preventDefault();
    attempts.current += 1;
    setFailed(false);
    setPending(true);
    const deleted = await simulateRequest(1500, !(failFirst && attempts.current === 1));
    setPending(false);
    if (deleted) setOpen(false);
    else setFailed(true);
  }

  return (
    <AlertDialog open={open} onOpenChange={openChange} pending={pending}>
      <AlertDialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project and all of its data.
          </AlertDialogDescription>
          {/* Both regions are always there, so their text is announced when it arrives. */}
          <div role="status">{pending ? 'Deleting the project…' : ''}</div>
          <div role="alert" style={{ color: 'var(--pharos-color-semantic-error-fg)' }}>
            {failed ? 'The project could not be deleted. Check your connection and retry.' : ''}
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction intent="destructive" onClick={confirmDelete}>
            {failed ? 'Retry' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * The asynchronous pattern: Action calls `preventDefault()` and sets
 * `pending`; while it is set, Escape and Cancel do nothing, Action is
 * `aria-disabled` with a Spinner, and the status region says what is going on.
 * It closes when the deletion ends, and focus returns to the trigger.
 */
export const Async: Story = {
  render: () => <AsyncDelete />,
};

/**
 * The first attempt fails: the error is read out from a `role="alert"` region,
 * the confirmation stays open, and Action, now "Retry", runs it again.
 */
export const AsyncWithRetry: Story = {
  render: () => <AsyncDelete failFirst />,
};

/** `pending` held on, so the visual tests capture the busy panel and Action's Spinner. */
export const Pending: Story = {
  render: () => (
    <AlertDialog defaultOpen pending>
      <AlertDialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project and all of its data.
          </AlertDialogDescription>
          <div role="status">Deleting the project…</div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
};

const WHAT_YOU_STOP_REACHING = [
  'The Q3 roadmap project and its milestones',
  'The design review project and its comments',
  'The platform migration project and its runbooks',
  'The mission planning dashboard',
  'The competency taxonomy and its assessments',
  'Every report shared with the team',
  'The team directory and member pages',
  'Notifications about the projects you follow',
  'Files you uploaded to shared projects',
  'Invitations you sent that are still pending',
  'The workspace calendar and its reminders',
  'Billing and plan details, if you are an admin',
  'Integrations you connected to the workspace',
  'Saved searches and the views you pinned',
  'Comments you are mentioned in',
  'The workspace’s templates and their versions',
  'Exports you scheduled for every Monday',
  'The audit log of what you changed',
  'Feedback threads you started on pilot features',
  'Announcements from the workspace admins',
  'The onboarding checklist and the tasks left on it',
  'Goals you set with your manager this quarter',
  'The meeting notes linked to your projects',
  'Drafts you shared with someone in the workspace',
  'Dashboards you built from the workspace’s data',
  'The status page subscriptions you set up',
  'Webhooks that send workspace events to your tools',
  'The approval requests waiting for your answer',
  'Time off you booked in the workspace calendar',
  'Your seat in the workspace’s pilot programme',
  'The certificates you earned in the workspace',
  'Badges and kudos other members gave you',
  'The help articles you bookmarked',
  'Recordings of the sessions you joined',
  'Expense reports you submitted and their receipts',
  'Polls you created and the answers they collected',
  'The shared inbox of your team',
  'Your workspace profile and its photo',
];

/** Whether `element` is what the person sees at its centre. */
function isSeen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const seen = element.ownerDocument.elementFromPoint(
    box.x + box.width / 2,
    box.y + box.height / 2,
  );
  return seen !== null && (seen === element || element.contains(seen));
}

/**
 * A long confirmation in a low window — here a landscape phone's width, with
 * a list longer than the capture's height: it stays centered, the question
 * stays at the top and the actions at the bottom, and only the list scrolls
 * between them. The focus starts on Cancel, in the pinned footer. With room
 * to spare (Open) it looks as it always did.
 */
export const LowWindow: Story = {
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger render={<Button intent="secondary">Leave Nimbus</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave Nimbus?</AlertDialogTitle>
          <AlertDialogDescription>
            You stop reaching everything below straight away.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul style={{ margin: 0, paddingInlineStart: 'var(--pharos-spacing-5)', lineHeight: 1.6 }}>
          {WHAT_YOU_STOP_REACHING.map(function accessItem(item) {
            return <li key={item}>{item}</li>;
          })}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay in Nimbus</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Leave Nimbus</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
  parameters: {
    visual: {
      modes: {
        'landscape-phone': { width: 844 },
        // On an iPhone turned sideways: 24 px above the home bar, not the screen's edge.
        'iphone-sideways': { width: 844, safeArea: { top: 0, right: 59, bottom: 21, left: 59 } },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const confirm = await page.findByRole('alertdialog', { name: 'Leave Nimbus?' });
    await waitFor(() => expect(confirm).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(confirm.getAnimations().map((animation) => animation.finished));
    await expect(confirm).not.toHaveAttribute('data-pharos-unpinned');

    const box = confirm.getBoundingClientRect();
    await expect(Math.abs(box.left + box.width / 2 - window.innerWidth / 2)).toBeLessThan(1);
    await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    const stay = page.getByRole('button', { name: 'Stay in Nimbus' });
    await waitFor(() => expect(stay).toHaveFocus());
    await expect(isSeen(stay)).toBe(true);
    // Cancel is in the pinned footer, always in view: the list stays at its
    // top. Some browsers scroll it for the focus; the panel puts it back in
    // the next frame, so wait for that before scrolling it here.
    await afterTheFocusIsPlaced();
    await expect(confirm.scrollTop).toBe(0);

    // Halfway down the list, the question and the actions are still in view.
    confirm.scrollTop = (confirm.scrollHeight - confirm.clientHeight) / 2;
    await waitFor(() => {
      expect(isSeen(page.getByRole('heading', { name: 'Leave Nimbus?' }))).toBe(true);
      expect(isSeen(page.getByRole('button', { name: 'Leave Nimbus' }))).toBe(true);
      expect(isSeen(page.getByText(WHAT_YOU_STOP_REACHING[0]!))).toBe(false);
    });
  },
};

/**
 * Something before the question and something after the actions, in a low
 * window: a label first, a note on what happens next last. While the list
 * scrolls, the question sticks to the panel's very top edge and the actions
 * to its bottom edge, so nothing shows above the title or below the buttons,
 * and the focus — on Cancel — is seen whole. Scrolled to either end, the label
 * and the note keep the room the panel's padding gave them.
 */
export const LowWindowBeforeTheHeader: Story = {
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger render={<Button intent="secondary">Leave Nimbus</Button>} />
      <AlertDialogContent>
        <Badge variant="warning" style={{ alignSelf: 'flex-start' }}>
          Cannot be undone
        </Badge>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave Nimbus?</AlertDialogTitle>
          <AlertDialogDescription>
            You stop reaching everything below straight away.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul style={{ margin: 0, paddingInlineStart: 'var(--pharos-spacing-5)', lineHeight: 1.6 }}>
          {WHAT_YOU_STOP_REACHING.map(function accessItem(item) {
            return <li key={item}>{item}</li>;
          })}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay in Nimbus</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Leave Nimbus</AlertDialogAction>
        </AlertDialogFooter>
        <p style={{ margin: 0, color: 'var(--pharos-color-neutral-600)' }}>
          An admin can invite you again.
        </p>
      </AlertDialogContent>
    </AlertDialog>
  ),
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const confirm = await page.findByRole('alertdialog', { name: 'Leave Nimbus?' });
    await waitFor(() => expect(confirm).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(confirm.getAnimations().map((animation) => animation.finished));
    await expect(confirm).not.toHaveAttribute('data-pharos-unpinned');
    const header = confirm.querySelector<HTMLElement>('[data-pharos-slot="alert-dialog-header"]')!;
    const footer = confirm.querySelector<HTMLElement>('[data-pharos-slot="alert-dialog-footer"]')!;

    const stay = page.getByRole('button', { name: 'Stay in Nimbus' });
    await waitFor(() => expect(stay).toHaveFocus());
    await waitFor(() => expect(cornersSeen(stay)).toBe(true));
    // Cancel is in the pinned footer, always in view: the list stays at its
    // top. Some browsers scroll it for the focus; the panel puts it back in
    // the next frame, so wait for that before scrolling it here.
    await afterTheFocusIsPlaced();
    await expect(confirm.scrollTop).toBe(0);

    // Halfway down the list, the question starts at the panel's very top
    // edge and the actions end at its very bottom edge: nothing shows past them.
    confirm.scrollTop = (confirm.scrollHeight - confirm.clientHeight) / 2;
    await waitFor(() => {
      const box = confirm.getBoundingClientRect();
      expect(header.getBoundingClientRect().top).toBeCloseTo(box.top, 0);
      expect(footer.getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 0);
      const x = box.left + box.width / 2;
      expect(header.contains(document.elementFromPoint(x, box.top + 1))).toBe(true);
      expect(footer.contains(document.elementFromPoint(x, box.bottom - 2))).toBe(true);
    });

    // At either end, the label and the note keep the panel's padding.
    const padding = parseFloat(getComputedStyle(header).paddingInlineStart);
    confirm.scrollTop = 0;
    const label = page.getByText('Cannot be undone');
    await waitFor(() => {
      expect(label.getBoundingClientRect().top - confirm.getBoundingClientRect().top).toBeCloseTo(
        padding,
        0,
      );
      expect(isSeen(label)).toBe(true);
    });
    confirm.scrollTop = confirm.scrollHeight;
    const note = page.getByText('An admin can invite you again.');
    await waitFor(() => {
      expect(
        confirm.getBoundingClientRect().bottom - note.getBoundingClientRect().bottom,
      ).toBeCloseTo(padding, 0);
      expect(isSeen(note)).toBe(true);
    });
  },
};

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
 * AlertDialog's padding is public too: `--pharos-alert-dialog-padding-inline`
 * and `--pharos-alert-dialog-padding-block`, `spacing.6` when unset. Here
 * both are `spacing.4`; the header, the footer and the edge shadows follow
 * it, so the panel never scrolls sideways.
 */
export const OwnPadding: Story = {
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogTrigger render={<Button intent="destructive">Delete project</Button>} />
      <AlertDialogContent
        style={
          {
            '--pharos-alert-dialog-padding-inline': 'var(--pharos-spacing-4)',
            '--pharos-alert-dialog-padding-block': 'var(--pharos-spacing-4)',
          } as CSSProperties
        }
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project and all of its data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction intent="destructive">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('alertdialog', { name: 'Delete project?' });
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    const room = resolvedPixels('var(--pharos-spacing-4)');
    await expectPaddingWithoutScrollingSideways(dialog, { inline: room, block: room });
  },
};
