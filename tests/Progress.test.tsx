import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Progress, type ProgressProps, type ProgressStatus } from '../src/components/Progress';
import { Button } from '../src/components/Button';

const uploading = {
  label: 'Uploading panama.html',
  value: 4.2,
  max: 11,
  valueText: '4.2 MB of 11 MB',
} as const;

function announcer() {
  return screen.getByRole('status');
}

describe('Progress', function describeProgress() {
  it('is a progressbar named by its label, whose value is the application’s words', function namedBar() {
    render(<Progress {...uploading} />);
    const bar = screen.getByRole('progressbar', { name: 'Uploading panama.html' });
    expect(bar).toHaveAttribute('aria-valuenow', '4.2');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '11');
    expect(bar).toHaveAttribute('aria-valuetext', '4.2 MB of 11 MB');
    expect(screen.getByText('4.2 MB of 11 MB')).toBeVisible();
  });

  it('has no value while nobody knows how much is done', function indeterminate() {
    render(<Progress label="Processing panama.html" value={null} />);
    const bar = screen.getByRole('progressbar', { name: 'Processing panama.html' });
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar.closest('[data-pharos-status]')).toHaveAttribute('data-pharos-indeterminate');
  });

  it('is full once complete, wherever the application’s value stood', function fullWhenComplete() {
    render(<Progress {...uploading} value={10.9} status="complete" statusText="Uploaded." />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '11');
  });

  it.each<[ProgressStatus, string | null]>([
    ['progressing', null],
    ['stalled', 'triangle-alert'],
    ['failed', 'circle-alert'],
    ['complete', 'circle-check'],
  ])(
    'shows %s with its icon and its words, which describe the bar',
    function statusWithIconAndWords(status, icon) {
      const props = { ...uploading, status, statusText: `It is ${status}.` } as ProgressProps;
      const { container } = render(<Progress {...props} />);
      const root = container.querySelector('[data-pharos-status]');
      expect(root).toHaveAttribute('data-pharos-status', status);
      const statusLine = screen.getByText(`It is ${status}.`).closest('p');
      expect(statusLine).toBeVisible();
      const glyph = statusLine?.querySelector('[data-pharos-icon]');
      if (icon === null) expect(glyph).toBeNull();
      else expect(glyph).toHaveAttribute('data-pharos-icon', icon);
      expect(screen.getByRole('progressbar')).toHaveAccessibleDescription(`It is ${status}.`);
    },
  );

  it('has no status line and no description while progressing without words', function noStatusLine() {
    render(<Progress {...uploading} />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-describedby');
    expect(document.querySelector('[data-pharos-slot="progress-status"]')).toBeNull();
  });

  it('puts the application’s action beside the bar', function action() {
    render(
      <Progress
        {...uploading}
        action={
          <Button intent="secondary" size="sm">
            Cancel
          </Button>
        }
      />,
    );
    const actionSlot = document.querySelector('[data-pharos-slot="progress-action"]');
    expect(within(actionSlot as HTMLElement).getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  describe('what a screen reader is told', function describeAnnouncements() {
    it('announces nothing for the status it mounts with', function nothingOnMount() {
      render(<Progress {...uploading} status="stalled" statusText="No connection." />);
      expect(announcer()).toHaveTextContent('');
    });

    it('does not announce the value as it moves', function quietWhileMoving() {
      const { rerender } = render(<Progress {...uploading} />);
      rerender(<Progress {...uploading} value={6} valueText="6 MB of 11 MB" />);
      rerender(<Progress {...uploading} value={9} valueText="9 MB of 11 MB" />);
      expect(announcer()).toHaveTextContent('');
    });

    it.each<[ProgressStatus, string]>([
      ['stalled', 'No connection. It carries on when it is back.'],
      ['failed', 'The upload failed.'],
      ['complete', 'Uploaded.'],
    ])(
      'announces a change to %s once, with the label and its words',
      function announcesTheChange(status, words) {
        const { rerender } = render(<Progress {...uploading} />);
        rerender(<Progress {...({ ...uploading, status, statusText: words } as ProgressProps)} />);
        expect(announcer()).toHaveTextContent(`Uploading panama.html ${words}`);
        rerender(
          <Progress
            {...({ ...uploading, value: 5, status, statusText: words } as ProgressProps)}
          />,
        );
        expect(announcer()).toHaveTextContent(`Uploading panama.html ${words}`);
      },
    );

    it('announces the recovery when the task moves again with words', function recovery() {
      const { rerender } = render(<Progress {...uploading} />);
      rerender(<Progress {...uploading} status="stalled" statusText="No connection." />);
      rerender(<Progress {...uploading} status="progressing" statusText="Connection back." />);
      expect(announcer()).toHaveTextContent('Uploading panama.html Connection back.');
    });

    it('clears the region when the task moves again without words, so the next stall is told afresh', function clears() {
      const { rerender } = render(<Progress {...uploading} />);
      rerender(<Progress {...uploading} status="stalled" statusText="No connection." />);
      rerender(<Progress {...uploading} status="progressing" />);
      expect(announcer()).toHaveTextContent('');
      rerender(<Progress {...uploading} status="stalled" statusText="No connection." />);
      expect(announcer()).toHaveTextContent('Uploading panama.html No connection.');
    });

    it('keeps its live region in the page before any change', function regionExistsFirst() {
      const { rerender } = render(<Progress {...uploading} />);
      const region = announcer();
      rerender(<Progress {...uploading} status="failed" statusText="The upload failed." />);
      expect(announcer()).toBe(region);
    });
  });
});
