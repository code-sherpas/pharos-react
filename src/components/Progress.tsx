'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { Progress as BaseProgress } from '@base-ui/react/progress';
import { cn } from '../lib/cn';
import styles from './Progress.module.css';

/**
 * How far a task that takes a while has got, when the part done is known —
 * uploading a file, exporting a report — and whether it is still moving
 * (decision D51). Not a `Spinner`, which says that something is under way but
 * not how much of it is done.
 *
 * - **The application says where the task stands** with `status`; Pharos
 *   never guesses it. Only the application knows whether the connection
 *   dropped, the server refused the file, or a pause is normal for that step.
 *   - `progressing` — moving. With `value={null}` nobody knows how much is
 *     done yet (a server processing what was uploaded): the bar moves
 *     continuously, and stands still, striped, when the person asks for
 *     reduced motion.
 *   - `stalled` — still under way, but not moving for a while: the warning
 *     colour and icon.
 *   - `failed` — it will not finish: the error colour and icon; the bar stays
 *     where it stopped.
 *   - `complete` — done: the success colour and icon; the bar is full.
 *
 *   Each status but `progressing` has an icon and its own `statusText`, so
 *   none rests on colour alone.
 * - **What a screen reader hears.** The bar is a `progressbar` named by
 *   `label` whose value is `valueText`, the application's words for what is
 *   done ("4.2 MB of 11 MB"): the person reads it whenever they go to it. It
 *   is not announced as it moves. A change of `status` is announced once,
 *   politely — `label` then `statusText` — from a live region that exists
 *   before the first change, so it never interrupts at each step. The status
 *   the bar mounts with is not announced: it is read with the page.
 * - **What the person can do** — "Cancel" while it moves, "Retry" once it
 *   failed — goes in `action`: one or more Pharos `Button`s, beside the bar,
 *   always in the same place.
 *
 * Pharos puts no text in it: `label`, `valueText` and `statusText` come from
 * the application, localised and formatted with `Intl`. A `statusText` is
 * required for `stalled`, `failed` and `complete`, since it is what is
 * announced; for `progressing` it is optional ("About 2 minutes left"), and
 * giving one when the task moves again after a stall announces the recovery.
 *
 * @example
 * <Progress
 *   label="Uploading panama.html"
 *   value={uploaded}
 *   max={total}
 *   valueText="4.2 MB of 11 MB"
 *   status="progressing"
 *   action={<Button intent="secondary" size="sm" onClick={cancel}>Cancel</Button>}
 * />
 *
 * @example
 * <Progress
 *   label="Uploading panama.html"
 *   value={uploaded}
 *   max={total}
 *   valueText="4.2 MB of 11 MB"
 *   status="stalled"
 *   statusText="No connection. It carries on by itself when it is back."
 * />
 */
export type ProgressProps = ProgressBaseProps & ProgressStatusProps;

/** Where the task stands, as the application knows it. */
export type ProgressStatus = 'progressing' | 'stalled' | 'failed' | 'complete';

interface ProgressBaseProps {
  /** What the task is, visible above the bar; it names the `progressbar`. */
  label: ReactNode;
  /**
   * How much is done, between `min` and `max`. `null` while nobody knows
   * (the bar is indeterminate).
   */
  value: number | null;
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /**
   * What is done, in the application's words, shown beside the label and
   * read as the bar's value: "4.2 MB of 11 MB", "45 %". Optional while the
   * value is unknown.
   */
  valueText?: string;
  /**
   * What the person can do about the task — Pharos `Button`s, "Cancel" or
   * "Retry" — beside the bar.
   */
  action?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/** A status the person must be told about carries its words. */
type ProgressStatusProps =
  | {
      /** @default 'progressing' */
      status?: 'progressing';
      /** An optional note under the bar; announced when the task moves again after a stall. */
      statusText?: string;
    }
  | {
      status: 'stalled' | 'failed' | 'complete';
      /** What happened and what comes next, under the bar; announced when the status changes. */
      statusText: string;
    };

export function Progress({
  label,
  value,
  min = 0,
  max = 100,
  valueText,
  action,
  status = 'progressing',
  statusText,
  className,
  ref,
}: ProgressProps) {
  const labelId = useId();
  const statusTextId = useId();
  const announcement = useStatusAnnouncement(status, statusText);
  const shownValue = status === 'complete' ? max : value;
  const indeterminate = shownValue === null;

  return (
    <div
      ref={ref}
      data-pharos-status={status}
      data-pharos-indeterminate={indeterminate || undefined}
      className={cn(styles.progress, styles[status], className)}
    >
      <div className={styles.header}>
        <span id={labelId} data-pharos-slot="progress-label" className={styles.label}>
          {label}
        </span>
        {valueText !== undefined && (
          // The value is read through the bar's `aria-valuetext`.
          <span data-pharos-slot="progress-value" className={styles.value} aria-hidden="true">
            {valueText}
          </span>
        )}
      </div>
      <div className={styles.row}>
        <BaseProgress.Root
          value={shownValue}
          min={min}
          max={max}
          aria-labelledby={labelId}
          aria-valuetext={valueText}
          aria-describedby={statusText ? statusTextId : undefined}
          className={styles.root}
        >
          <BaseProgress.Track data-pharos-slot="progress-track" className={styles.track}>
            <BaseProgress.Indicator
              data-pharos-slot="progress-indicator"
              className={styles.indicator}
            />
          </BaseProgress.Track>
        </BaseProgress.Root>
        {action !== undefined && (
          <div data-pharos-slot="progress-action" className={styles.action}>
            {action}
          </div>
        )}
      </div>
      {statusText ? (
        <p id={statusTextId} data-pharos-slot="progress-status" className={styles.status}>
          <StatusIcon status={status} />
          <span>{statusText}</span>
        </p>
      ) : null}
      <span role="status" className={styles.visuallyHidden}>
        {announcement && (
          <>
            <span>{label}</span> <span>{announcement.text}</span>
          </>
        )}
      </span>
    </div>
  );
}

Progress.displayName = 'Progress';

interface Announcement {
  /** Which change it answers, so the same words twice are announced twice. */
  change: number;
  text: string;
}

/**
 * What the live region says: nothing until `status` changes after mounting,
 * then the new status's words. A status without words (a `progressing` with
 * no `statusText`) clears the region, so the next change is announced afresh.
 */
function useStatusAnnouncement(status: ProgressStatus, statusText: string | undefined) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const previousStatus = useRef(status);
  const changes = useRef(0);

  useEffect(
    function announceAChangeOfStatus() {
      if (previousStatus.current === status) return;
      previousStatus.current = status;
      changes.current += 1;
      setAnnouncement(statusText ? { change: changes.current, text: statusText } : null);
    },
    [status, statusText],
  );

  return announcement;
}

/**
 * The status's icon: the same Lucide glyphs as `Alert` and `Toast` for a
 * warning, an error and a success, inlined (D4). Decorative to assistive
 * technology: `statusText` says it.
 */
function StatusIcon({ status }: { status: ProgressStatus }) {
  switch (status) {
    case 'progressing':
      return null;
    case 'stalled':
      return (
        <Glyph name="triangle-alert">
          <path
            className={styles.warningFill}
            d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
          />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </Glyph>
      );
    case 'failed':
      return (
        <Glyph name="circle-alert">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </Glyph>
      );
    case 'complete':
      return (
        <Glyph name="circle-check">
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </Glyph>
      );
  }
}

function Glyph({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg
      data-pharos-slot="progress-icon"
      data-pharos-icon={name}
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
