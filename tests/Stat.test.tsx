import { describe, it, expect, vi } from 'vitest';
import { createRef } from 'react';
import { render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { Stat, StatGroup, StatLabel, StatValue } from '../src/components/Stat';

/** What someone hosts in one organization: one figure per kind. */
function HostingInOneOrganization({ onOpenMeetings }: { onOpenMeetings?: () => void }) {
  return (
    <>
      <p id="hosting">Lessons and meetings ahead that you host</p>
      <StatGroup aria-labelledby="hosting">
        <Stat>
          <StatValue>5</StatValue>
          <StatLabel>lessons</StatLabel>
        </Stat>
        <Stat render={<button type="button" onClick={onOpenMeetings} />}>
          <StatValue>2</StatValue>
          <StatLabel>meetings</StatLabel>
        </Stat>
        <Stat render={<a href="/recordings" />}>
          <StatValue>1,204</StatValue>
          <StatLabel>recordings</StatLabel>
        </Stat>
      </StatGroup>
    </>
  );
}

describe('Stat', () => {
  it('reads the figure and what it counts as one text, figure first', () => {
    render(
      <Stat data-testid="stat">
        <StatValue>5</StatValue>
        <StatLabel>lessons and meetings ahead</StatLabel>
      </Stat>,
    );
    expect(screen.getByTestId('stat')).toHaveTextContent(/^5 lessons and meetings ahead$/);
  });

  it('is a div with its parts marked, so consumers can select them', () => {
    render(
      <Stat data-testid="stat" className="custom">
        <StatValue>5</StatValue>
        <StatLabel>lessons</StatLabel>
      </Stat>,
    );
    const stat = screen.getByTestId('stat');
    expect(stat.tagName).toBe('DIV');
    expect(stat).toHaveAttribute('data-pharos-slot', 'stat');
    expect(stat).toHaveClass('custom');
    expect(screen.getByText('5')).toHaveAttribute('data-pharos-slot', 'stat-value');
    expect(screen.getByText('lessons')).toHaveAttribute('data-pharos-slot', 'stat-label');
  });

  it('forwards its ref to the element it renders', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Stat ref={ref}>
        <StatValue>5</StatValue>
        <StatLabel>lessons</StatLabel>
      </Stat>,
    );
    expect(ref.current).toHaveAttribute('data-pharos-slot', 'stat');
  });

  it('is not a list item outside a group', () => {
    render(
      <Stat>
        <StatValue>5</StatValue>
        <StatLabel>lessons</StatLabel>
      </Stat>,
    );
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('renders on the server with the figure a word apart from what it counts', () => {
    const html = renderToString(
      <Stat>
        <StatValue>5</StatValue>
        <StatLabel>lessons</StatLabel>
      </Stat>,
    );
    expect(html).toContain('5</span> <span');
  });
});

describe('StatGroup', () => {
  it('is a list named by the sentence that says what it counts, one item per figure', () => {
    render(<HostingInOneOrganization />);
    const list = screen.getByRole('list', { name: 'Lessons and meetings ahead that you host' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent(/^5 lessons$/);
    expect(items[0]).toHaveAttribute('data-pharos-slot', 'stat-group-item');
  });

  it('keeps a linked figure inside its list item', () => {
    render(<HostingInOneOrganization />);
    const link = screen.getByRole('link', { name: '1,204 recordings' });
    expect(link).toHaveAttribute('href', '/recordings');
    expect(link.parentElement).toHaveAttribute('data-pharos-slot', 'stat-group-item');
  });

  it('can name itself with aria-label when no sentence on screen says it', () => {
    render(
      <StatGroup aria-label="Deleted with the lesson">
        <Stat>
          <StatValue>3</StatValue>
          <StatLabel>recordings</StatLabel>
        </Stat>
      </StatGroup>,
    );
    expect(screen.getByRole('list', { name: 'Deleted with the lesson' })).toBeInTheDocument();
  });
});

describe('Stat that leads to what it counts', () => {
  it('is a button named by the figure and what it counts, and runs its action', async () => {
    const onOpenMeetings = vi.fn();
    render(<HostingInOneOrganization onOpenMeetings={onOpenMeetings} />);
    await userEvent.click(screen.getByRole('button', { name: '2 meetings' }));
    expect(onOpenMeetings).toHaveBeenCalledTimes(1);
  });

  it('is reached with Tab, the figures that are not controls are not', async () => {
    render(<HostingInOneOrganization />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: '2 meetings' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: '1,204 recordings' })).toHaveFocus();
  });
});
