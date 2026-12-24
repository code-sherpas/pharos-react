import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Progress, type ProgressStatus } from './Progress';
import { Button } from './Button';

/**
 * `Progress` says how far a task that takes a while has got, when the part
 * done is known — uploading a file, exporting a report — and whether it is
 * still moving. The application says where the task stands with `status`:
 * `progressing`, `stalled`, `failed` or `complete`; with `value={null}`
 * nobody knows yet how much is done. Every status but `progressing` has an
 * icon and its own words, so none rests on colour.
 *
 * A screen reader reads the bar's value — the application's `valueText` —
 * whenever the person goes to it, and is told once, politely, when the status
 * changes; never at each step. What the person can do — "Cancel", "Retry" —
 * goes in `action`, beside the bar. The application writes every word.
 *
 * Use `Spinner` when nothing about how much is done can be said, and for a
 * short wait inside a control.
 */
const meta: Meta<typeof Progress> = {
  title: 'Components/Progress',
  component: Progress,
  decorators: [
    function Column(Story) {
      return (
        <div style={{ maxInlineSize: '32rem' }}>
          <Story />
        </div>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof Progress>;

const cancel = (
  <Button intent="secondary" size="sm">
    Cancel
  </Button>
);

/** Uploading a file: how much is done, in the application's words, and Cancel beside the bar. */
export const Default: Story = {
  args: {
    label: 'Uploading panama.html',
    value: 4.2,
    max: 11,
    valueText: '4.2 MB of 11 MB',
    action: cancel,
  },
  parameters: {
    visual: { modes: { base: { width: 1200 }, narrow: { width: 320 } } },
  },
  play: async function aNamedBar({ canvasElement }) {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole('progressbar', { name: 'Uploading panama.html' });
    await expect(bar).toHaveAttribute('aria-valuetext', '4.2 MB of 11 MB');
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
  },
};

/**
 * Each status, as the application says it. The bar keeps where it stopped
 * when the task fails, and fills when it completes. While nobody knows how
 * much is done, a segment travels across the bar; with reduced motion the
 * whole bar is striped instead, and nothing moves.
 */
export const Statuses: Story = {
  render: function StatusesStory() {
    return (
      <div style={{ display: 'grid', gap: '1.5rem' }}>
        <Progress
          label="Uploading panama.html"
          value={4.2}
          max={11}
          valueText="4.2 MB of 11 MB"
          statusText="About 2 minutes left"
          action={cancel}
        />
        <Progress
          label="Checking panama.html"
          value={null}
          statusText="Reading the slides. This takes a few seconds."
        />
        <Progress
          label="Uploading alexandria.html"
          value={6.8}
          max={11}
          valueText="6.8 MB of 11 MB"
          status="stalled"
          statusText="No connection. It carries on by itself when it is back."
          action={cancel}
        />
        <Progress
          label="Uploading onboarding.html"
          value={2.1}
          max={11}
          valueText="2.1 MB of 11 MB"
          status="failed"
          statusText="The upload failed. Nothing was saved."
          action={
            <Button intent="secondary" size="sm">
              Retry
            </Button>
          }
        />
        <Progress
          label="Uploading q4-report.html"
          value={11}
          max={11}
          valueText="11 MB of 11 MB"
          status="complete"
          statusText="Uploaded."
        />
      </div>
    );
  },
  parameters: {
    visual: {
      modes: {
        base: { width: 1200 },
        narrow: { width: 320 },
        'reduced-motion': { width: 1200, reducedMotion: true },
      },
    },
  },
  play: async function everyStatusIsNamed({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(5);
    await expect(
      canvas.getByRole('progressbar', { name: 'Uploading onboarding.html' }),
    ).toHaveAccessibleDescription('The upload failed. Nothing was saved.');
    await expect(
      canvas.getByRole('progressbar', { name: 'Checking panama.html' }),
    ).not.toHaveAttribute('aria-valuenow');
  },
};

/**
 * A change of status is announced once, politely: the label, then the
 * status's words. The value moving is not announced; going back to
 * `progressing` with words announces the recovery.
 */
export const StatusChangesAreAnnounced: Story = {
  render: function StatusChangesStory() {
    const [status, setStatus] = useState<ProgressStatus>('progressing');
    const [stalledOnce, setStalledOnce] = useState(false);
    const words: Record<ProgressStatus, string | undefined> = {
      progressing: stalledOnce ? 'Connection back.' : undefined,
      stalled: 'No connection. It carries on by itself when it is back.',
      failed: 'The upload failed. Nothing was saved.',
      complete: 'Uploaded.',
    };
    function show(next: ProgressStatus) {
      return function showStatus() {
        if (next === 'stalled') setStalledOnce(true);
        setStatus(next);
      };
    }
    const statusText = words[status];
    return (
      <div style={{ display: 'grid', gap: '1rem' }}>
        {status === 'progressing' ? (
          <Progress
            label="Uploading panama.html"
            value={6.8}
            max={11}
            valueText="6.8 MB of 11 MB"
            statusText={statusText}
          />
        ) : (
          <Progress
            label="Uploading panama.html"
            value={6.8}
            max={11}
            valueText="6.8 MB of 11 MB"
            status={status}
            statusText={statusText ?? ''}
          />
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <Button intent="secondary" size="sm" onClick={show('stalled')}>
            Lose the connection
          </Button>
          <Button intent="secondary" size="sm" onClick={show('progressing')}>
            Get it back
          </Button>
          <Button intent="secondary" size="sm" onClick={show('failed')}>
            Fail
          </Button>
          <Button intent="secondary" size="sm" onClick={show('complete')}>
            Finish
          </Button>
        </div>
      </div>
    );
  },
  parameters: { visual: { disable: true } },
  play: async function announcesEachChange({ canvasElement }) {
    const canvas = within(canvasElement);
    const region = canvas.getByRole('status');
    await expect(region).toHaveTextContent('');
    await userEvent.click(canvas.getByRole('button', { name: 'Lose the connection' }));
    await expect(region).toHaveTextContent(
      'Uploading panama.html No connection. It carries on by itself when it is back.',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Get it back' }));
    await expect(region).toHaveTextContent('Uploading panama.html Connection back.');
    await userEvent.click(canvas.getByRole('button', { name: 'Finish' }));
    await expect(region).toHaveTextContent('Uploading panama.html Uploaded.');
    await expect(canvas.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '11');
  },
};

/** A long label and long words wrap inside the column; nothing scrolls sideways at 320 px. */
export const LongTexts: Story = {
  args: {
    label: 'Uploading code-sherpas-panama-final-version-with-every-client-and-figure.html',
    value: 82,
    valueText: '82 % · about 30 seconds left',
    status: 'stalled',
    statusText:
      'The connection is too slow to go on right now. The upload carries on by itself as soon as it improves; you do not need to stay on this page.',
    action: cancel,
  },
  parameters: { visual: { modes: { narrow: { width: 320 } } } },
  play: async function staysInsideItsColumn({ canvasElement }) {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
