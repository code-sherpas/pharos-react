import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  SidePanel,
  SidePanelTrigger,
  SidePanelContent,
  SidePanelHeader,
  SidePanelTitle,
  SidePanelDescription,
  SidePanelFooter,
  SidePanelClose,
} from './SidePanel';
import { expectRevealedAboveFooter } from '../../stories/support/focusRoom';
import {
  expectPaddingWithoutScrollingSideways,
  resolvedPixels,
} from '../../stories/support/layerPadding';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Input } from './Input';
import { Textarea } from './Textarea';

/**
 * `SidePanel` is a contextual panel for a task done beside the content: a
 * form next to the report it acts on. From the panel breakpoint
 * (`breakpoint.panel`, 64rem) up it sits **inline** — a named `<aside>` in
 * the consumer's row that narrows the content, with no backdrop and no focus
 * trap; below it, the same panel opens as the modal `Sheet`.
 *
 * Focus moves into the panel when it opens and back to the trigger when it
 * closes; Escape with focus inside closes it. Inline, a click outside or
 * tabbing out leaves it open. `side` is `right` (default) or `left`.
 *
 * Resize the canvas below 64rem to see the modal form. In both forms the
 * header and the footer stay in view and only the body scrolls between them,
 * so in a low window the title and the actions are never scrolled away
 * (LowWindow for the modal form, LowWindowInline beside the content). Inline,
 * the body is as tall as the viewport below where it starts, and the page
 * beside it scrolls on its own.
 */
const meta: Meta<typeof SidePanel> = {
  title: 'Components/SidePanel',
  component: SidePanel,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof meta>;

function Report() {
  return (
    <main style={{ flex: 1, minWidth: 0, padding: 'var(--pharos-spacing-6)' }}>
      <h1 style={{ marginTop: 0 }}>Assessment report</h1>
      <p>
        The team met four of its six goals this quarter. Delivery is steady, and the review cadence
        held through the release.
      </p>
      <p>Two goals slipped: onboarding documentation and the on-call rotation.</p>
    </main>
  );
}

function ActionForm({ side }: { side?: 'left' | 'right' }) {
  return (
    <SidePanelContent side={side}>
      <SidePanelHeader>
        <SidePanelTitle>New action</SidePanelTitle>
        <SidePanelDescription>Add a step to the coaching plan.</SidePanelDescription>
      </SidePanelHeader>
      <div style={{ display: 'grid', gap: 'var(--pharos-spacing-2)' }}>
        <label htmlFor="story-action-name">Name</label>
        <Input id="story-action-name" placeholder="Write the onboarding guide" />
        <label htmlFor="story-action-notes">Notes</label>
        <Textarea id="story-action-notes" />
      </div>
      <SidePanelFooter>
        <SidePanelClose render={<Button intent="ghost">Cancel</Button>} />
        <SidePanelClose render={<Button>Save</Button>} />
      </SidePanelFooter>
    </SidePanelContent>
  );
}

function Layout({ side, defaultOpen }: { side?: 'left' | 'right'; defaultOpen?: boolean }) {
  return (
    <SidePanel defaultOpen={defaultOpen}>
      <div style={{ padding: 'var(--pharos-spacing-4)' }}>
        <SidePanelTrigger render={<Button intent="secondary">Add action</Button>} />
      </div>
      {/* The panel goes on the side it docks to, in the DOM as on screen. */}
      <div style={{ display: 'flex', minHeight: '24rem' }}>
        {side === 'left' && <ActionForm side="left" />}
        <Report />
        {side !== 'left' && <ActionForm />}
      </div>
    </SidePanel>
  );
}

/** Interactive: press the trigger to open the panel beside the report. */
export const Default: Story = {
  render: () => <Layout />,
};

/** Open, so the visual tests capture the inline panel narrowing the report. */
export const Open: Story = {
  render: () => <Layout defaultOpen />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.queryByRole('complementary', { name: 'New action' });
    // The test runner's canvas is wider than the panel breakpoint.
    await expect(panel).toHaveAttribute('data-pharos-mode', 'inline');
  },
};

/** Docked on the left: the panel comes first in the row. */
export const Left: Story = {
  render: () => <Layout side="left" defaultOpen />,
};

/**
 * Below the breakpoint: the visual tests capture it at a phone width, where the
 * same panel opens as the modal Sheet over the report.
 */
export const Narrow: Story = {
  render: () => <Layout defaultOpen />,
  parameters: { visual: { modes: { phone: { width: 375 } } } },
};

const ACTION_GUIDANCE = [
  'An action is one step the person can take before the next review.',
  'Name it with a verb, so it reads as something to do.',
  'Keep each action small enough to finish within two weeks.',
  'Link it to the goal of the report it comes from.',
  'Say who supports the person while they work on it.',
  'An action can have a due date, but it does not need one.',
  'Actions without a due date are reviewed at the next session.',
  'The person sees every action in their own coaching plan.',
  'Their manager sees the actions of the people they manage.',
  'Coaches see the actions of the plans they are assigned to.',
  'An action can be edited until it is marked as done.',
  'Marking an action as done records the date it happened.',
  'A done action can be reopened if it was marked by mistake.',
  'Deleting an action removes it from the plan and its history.',
  'Comments on an action stay with it when it is reopened.',
  'Notes are private to the coach unless they choose to share them.',
  'Shared notes appear under the action in the person’s plan.',
  'Each plan can hold up to twenty open actions at a time.',
  'Closed actions stay in the plan’s history for two years.',
  'Exporting the plan includes its actions and their comments.',
  'Reminders are sent a day before an action is due.',
  'People can turn reminders off in their own settings.',
  'Actions copied from a template keep a link to it.',
  'Changing the template does not change actions already copied.',
];

/** Whether `element` is what the person sees at the centre of its box. */
function isSeen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const seen = element.ownerDocument.elementFromPoint(
    box.x + box.width / 2,
    box.y + box.height / 2,
  );
  return seen !== null && (seen === element || element.contains(seen));
}

/** The guidance, longer than the capture's height, with a checkbox at its end. */
function GuidancePanel({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <SidePanel defaultOpen={defaultOpen}>
      <div style={{ padding: 'var(--pharos-spacing-4)' }}>
        <SidePanelTrigger render={<Button intent="secondary">Add action</Button>} />
      </div>
      <div style={{ display: 'flex', minHeight: '24rem' }}>
        <Report />
        <SidePanelContent>
          <SidePanelHeader>
            <SidePanelTitle>New action</SidePanelTitle>
            <SidePanelDescription>Read how actions work before you add one.</SidePanelDescription>
          </SidePanelHeader>
          {ACTION_GUIDANCE.map(function guidance(text) {
            return (
              <p key={text} style={{ margin: 0, lineHeight: 1.6 }}>
                {text}
              </p>
            );
          })}
          <label
            style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}
          >
            <Checkbox />I have read how actions work
          </label>
          <SidePanelFooter>
            <SidePanelClose render={<Button intent="ghost">Cancel</Button>} />
            <Button>Add the action</Button>
          </SidePanelFooter>
        </SidePanelContent>
      </div>
    </SidePanel>
  );
}

/**
 * In a low window below the breakpoint — here a landscape phone's width, with
 * more guidance than the capture's height — the panel opens as the modal
 * Sheet, keeps its header at the top and its footer at the bottom, and only
 * the guidance scrolls between them. The focus starts on the checkbox at its
 * end, revealed wholly between them (WCAG 2.4.11). LowWindowInline covers the
 * inline form.
 */
export const LowWindow: Story = {
  render: () => <GuidancePanel defaultOpen />,
  parameters: { visual: { modes: { 'landscape-phone': { width: 844 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    // The story test runs on a screen wider than the breakpoint, where the
    // panel is inline (LowWindowInline checks it); the capture runs at 844px.
    const inline = page.queryByRole('complementary', { name: 'New action' });
    if (inline !== null) {
      await expect(inline).toHaveAttribute('data-pharos-mode', 'inline');
      return;
    }
    const panel = await page.findByRole('dialog', { name: 'New action' });
    await expect(panel).toHaveAttribute('data-pharos-mode', 'modal');
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
    await expect(panel).not.toHaveAttribute('data-pharos-unpinned');

    // Opening the modal form moves the focus to its first focusable control,
    // the checkbox at the end of the guidance. Only wait for it: pressing Tab
    // before that focus lands raced with it and left the focus on Cancel.
    const agree = page.getByRole('checkbox', { name: 'I have read how actions work' });
    await waitFor(() => expect(agree).toHaveFocus());
    const header = panel.querySelector('[data-pharos-slot="side-panel-header"]')!;
    const footer = panel.querySelector('[data-pharos-slot="side-panel-footer"]')!;
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(isSeen(agree)).toBe(true);
    });

    await expect(panel.scrollTop).toBeGreaterThan(0);
    await expect(isSeen(page.getByRole('heading', { name: 'New action' }))).toBe(true);
    await expect(isSeen(page.getByRole('button', { name: 'Add the action' }))).toBe(true);
    await expect(isSeen(page.getByText(ACTION_GUIDANCE[0]!))).toBe(false);
  },
};

/**
 * The same guidance beside the content, from the breakpoint up — here a small
 * laptop window's width (1038px), with more guidance than the capture's
 * height. The inline body is as tall as the viewport below where it starts,
 * keeps its header at the top and its footer at the bottom, both in view, and
 * only the guidance scrolls between them. Opening it moves the focus to the
 * checkbox at the end, revealed wholly between them (WCAG 2.4.11).
 */
export const LowWindowInline: Story = {
  render: () => <GuidancePanel />,
  parameters: { visual: { modes: { 'small-laptop': { width: 1038 } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(page.getByRole('button', { name: 'Add action' }));
    const panel = await page.findByRole('complementary', { name: 'New action' });
    await expect(panel).toHaveAttribute('data-pharos-mode', 'inline');
    const body = panel.querySelector<HTMLElement>('[data-pharos-slot="side-panel-body"]')!;
    await waitFor(() => expect(body).toHaveAttribute('data-pharos-scrollable'));
    // The aside grows from its first frame: wait for the growth to start, then
    // to end, so nothing is still clipped by it.
    await waitFor(() => expect(panel).not.toHaveAttribute('data-starting-style'));
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
    await expect(body).not.toHaveAttribute('data-pharos-unpinned');

    // Opening moves the focus to the first focusable control, the checkbox
    // at the end of the guidance: wait for it, without pressing anything.
    const agree = page.getByRole('checkbox', { name: 'I have read how actions work' });
    await waitFor(() => expect(agree).toHaveFocus());
    const header = panel.querySelector('[data-pharos-slot="side-panel-header"]')!;
    const footer = panel.querySelector('[data-pharos-slot="side-panel-footer"]')!;
    await waitFor(() => {
      const focused = agree.getBoundingClientRect();
      expect(focused.top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom - 1);
      expectRevealedAboveFooter(agree, footer);
      expect(isSeen(agree)).toBe(true);
    });

    // The whole body is in the viewport, under what comes before it.
    const view = canvasElement.ownerDocument.defaultView!;
    await expect(body.getBoundingClientRect().top).toBeGreaterThan(0);
    await expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(view.innerHeight + 1);
    // The row is as tall as the fitted body, not as its whole guidance: the
    // page beside it gains no height to scroll through.
    await expect(view.document.documentElement.scrollHeight).toBeLessThanOrEqual(
      view.innerHeight + 1,
    );
    await expect(body.scrollTop).toBeGreaterThan(0);
    await expect(isSeen(page.getByRole('heading', { name: 'New action' }))).toBe(true);
    await expect(isSeen(page.getByRole('button', { name: 'Add the action' }))).toBe(true);
    await expect(isSeen(page.getByText(ACTION_GUIDANCE[0]!))).toBe(false);
  },
};

/**
 * SidePanel's padding is public: `--pharos-side-panel-padding-inline` and
 * `--pharos-side-panel-padding-block`, `spacing.6` when unset, in both forms
 * (`phone` captures the modal one). Here both are `spacing.4`; the pinned
 * header and footer and the edge shadows follow it, so the body spans
 * exactly the panel's width and never scrolls sideways.
 */
export const OwnPadding: Story = {
  render: () => (
    <SidePanel defaultOpen>
      {/* Only the panel: what it narrows is not what this story is about. */}
      <div style={{ display: 'flex', minHeight: '24rem' }}>
        <div style={{ flex: 1 }} />
        <SidePanelContent
          style={
            {
              '--pharos-side-panel-padding-inline': 'var(--pharos-spacing-4)',
              '--pharos-side-panel-padding-block': 'var(--pharos-spacing-4)',
            } as CSSProperties
          }
        >
          <SidePanelHeader>
            <SidePanelTitle>New action</SidePanelTitle>
            <SidePanelDescription>Add a step to the coaching plan.</SidePanelDescription>
          </SidePanelHeader>
          <p style={{ margin: 0 }}>Write the onboarding guide.</p>
          <SidePanelFooter>
            <SidePanelClose render={<Button intent="ghost">Cancel</Button>} />
            <SidePanelClose render={<Button>Save</Button>} />
          </SidePanelFooter>
        </SidePanelContent>
      </div>
    </SidePanel>
  ),
  parameters: {
    visual: { modes: { base: { width: 1200 }, phone: { width: 375 } } },
  },
  play: async ({ canvasElement }) => {
    const room = resolvedPixels('var(--pharos-spacing-4)');
    const page = within(canvasElement.ownerDocument.body);
    // Inline beside the report on a wide screen; the modal Sheet on a phone.
    const panel = await waitFor(function theOpenPanel() {
      const found =
        page.queryByRole('complementary', { name: 'New action' }) ??
        page.queryByRole('dialog', { name: 'New action' });
      expect(found).not.toBeNull();
      return found!;
    });
    if (panel.dataset.pharosMode === 'inline') {
      await waitFor(() => expect(panel).not.toHaveAttribute('data-starting-style'));
      const body = panel.querySelector<HTMLElement>('[data-pharos-slot="side-panel-body"]')!;
      await expectPaddingWithoutScrollingSideways(body, { inline: room, block: room });
      return;
    }
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
    await expectPaddingWithoutScrollingSideways(panel, { inline: room, block: room });
  },
};
