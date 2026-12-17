'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { cn } from '../lib/cn';
import { copyToClipboard, type CopyToClipboardError } from '../lib/copyToClipboard';
import { useSafeAreaCollisionPadding } from '../lib/useSafeAreaCollisionPadding';
import { Button, type ButtonProps } from './Button';
import { IconButton } from './IconButton';
import { PopoverTitle } from './Popover';
import { Textarea } from './Textarea';
import popoverStyles from './Popover.module.css';
import styles from './CopyButton.module.css';

/**
 * Copies a text with one press — a click, Enter or Space — and says whether
 * it was copied (decision D50). The text is `value`; the person does not
 * select it by hand.
 *
 * - **Copied.** The copy icon turns into a check and the label into
 *   `copiedLabel` for two seconds, and `copiedLabel` is announced from a
 *   polite live region that exists before it is needed (`role="status"`).
 *   The button keeps its width: both labels take the same place, so nothing
 *   around it moves. Pressing it again copies again and the two seconds
 *   start over; changing `value` ends the confirmation at once, since it
 *   spoke of the old text.
 * - **Could not be copied.** Where the browser refuses the Clipboard API —
 *   no permission, an `<iframe>` without `clipboard-write`, a page that is
 *   not secure — it copies the selection the older way instead. Only if
 *   that fails too, a popover opens next to the button: `failedLabel` as its
 *   title, `manualCopyHint` saying how to copy it by hand, and the text in
 *   a read-only field, focused and selected, so Ctrl+C (⌘C), or a long press
 *   on a phone, copies it. Escape or a press outside closes it, and the
 *   focus goes back to the button. `onCopyError` receives the failure, for
 *   the application to report if it matters there.
 * - **Seeing what is copied.** When the person should see the text before
 *   copying it — an invitation link — show it in a read-only `Input` beside
 *   the button; the button does not show it.
 * - **Icon only.** Without `children`, it is an `IconButton` (`ghost` by
 *   default) named by the required `aria-label`; copying turns its icon into
 *   a check and announces `copiedLabel`.
 *
 * Pharos puts no text in it: the label, `copiedLabel`, `failedLabel` and
 * `manualCopyHint` come from the application, localised. `intent` and
 * `size` are `Button`'s; the default intent is `secondary`, since copying is
 * seldom the main action of a view. The press is the button's own: there is
 * no `onClick`, `onCopy` says that it copied.
 *
 * @example
 * <CopyButton
 *   value={adminConsentUrl}
 *   copiedLabel="Link copied"
 *   failedLabel="The link couldn't be copied"
 *   manualCopyHint="Select it and copy it with Ctrl+C, or press and hold on a phone."
 * >
 *   Copy the link for your administrator
 * </CopyButton>
 */
export type CopyButtonProps = Omit<
  ButtonProps,
  'children' | 'render' | 'onClick' | 'value' | 'aria-label' | 'aria-labelledby'
> &
  CopyButtonLabel & {
    /** The text that is copied. */
    value: string;
    /** Shown in place of the label for two seconds after copying, and announced. */
    copiedLabel: string;
    /** Title of the popover that opens when the text could not be copied. */
    failedLabel: string;
    /**
     * How to copy it by hand, under `failedLabel`; it also names the field
     * that holds the text. "Select it and copy it with Ctrl+C, or press and
     * hold on a phone."
     */
    manualCopyHint: string;
    /** The text was copied. */
    onCopy?: () => void;
    /** Neither way of copying worked; the person was shown the text to copy by hand. */
    onCopyError?: (error: CopyToClipboardError) => void;
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * A visible label names the button; without one it is icon-only, and
 * `aria-label` is required (WCAG 4.1.2), as on `IconButton`.
 */
type CopyButtonLabel =
  { children: ReactNode; 'aria-label'?: never } | { children?: never; 'aria-label': string };

export type { CopyToClipboardError };

/** How long the check and `copiedLabel` stay after copying. */
const COPIED_FOR_MS = 2000;

/**
 * Where a copy stands. `copied` remembers which text it copied and which
 * press it answers, so a confirmation never speaks of another text and
 * pressing again restarts its two seconds.
 */
type CopyState =
  | { status: 'idle' }
  | { status: 'copying' }
  | { status: 'copied'; value: string; press: number }
  | { status: 'failed' };

export function CopyButton({
  value,
  copiedLabel,
  failedLabel,
  manualCopyHint,
  onCopy,
  onCopyError,
  children,
  intent,
  size,
  className,
  ref,
  ...rest
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>({ status: 'idle' });
  const pressCount = useRef(0);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const manualCopyField = useRef<HTMLTextAreaElement | null>(null);
  const hintId = useId();
  const collisionPadding = useSafeAreaCollisionPadding();

  const showsCopied = state.status === 'copied' && state.value === value;
  const copiedPress = state.status === 'copied' ? state.press : null;

  useEffect(
    function endTheConfirmation() {
      if (copiedPress === null) return;
      const timer = setTimeout(function backToIdle() {
        setState({ status: 'idle' });
      }, COPIED_FOR_MS);
      return function cancelTheTimer() {
        clearTimeout(timer);
      };
    },
    [copiedPress],
  );

  function copy() {
    // A press while the text is on its way is the same press twice.
    if (state.status === 'copying') return;
    pressCount.current += 1;
    const press = pressCount.current;
    const copiedValue = value;
    setState({ status: 'copying' });
    void copyToClipboard(copiedValue).match(
      function copied() {
        setState({ status: 'copied', value: copiedValue, press });
        onCopy?.();
      },
      function couldNotCopy(error) {
        setState({ status: 'failed' });
        onCopyError?.(error);
      },
    );
  }

  function closeManualCopy(open: boolean) {
    if (!open) setState({ status: 'idle' });
  }

  function setButtonRef(node: HTMLButtonElement | null) {
    buttonRef.current = node;
    if (typeof ref === 'function') return ref(node);
    if (ref) ref.current = node;
  }

  const copyState = stateAttribute(state, showsCopied);
  const iconOnlyFaces = (
    <span className={styles.faces} aria-hidden="true">
      <CopyIcon className={cn(styles.face, styles.glyph, showsCopied && styles.concealed)} />
      <CheckIcon className={cn(styles.face, styles.glyph, !showsCopied && styles.concealed)} />
    </span>
  );

  const commonProps = {
    ...rest,
    ref: setButtonRef,
    onClick: copy,
    'data-pharos-copy-state': copyState,
  };

  return (
    <>
      {children === undefined ? (
        <IconButton
          {...commonProps}
          aria-label={rest['aria-label'] as string}
          intent={intent ?? 'ghost'}
          size={size}
          className={cn(styles.iconOnly, className)}
        >
          {iconOnlyFaces}
        </IconButton>
      ) : (
        <Button
          {...commonProps}
          intent={intent ?? 'secondary'}
          size={size}
          className={cn(styles.copyButton, className)}
        >
          {/* Two faces in one cell, each its icon and its label centred as a
              unit: the button is as wide as the wider face, whichever shows. */}
          <span className={styles.faces}>
            <span
              className={cn(styles.face, showsCopied && styles.concealed)}
              aria-hidden={showsCopied || undefined}
            >
              <CopyIcon className={styles.glyph} />
              <span>{children}</span>
            </span>
            <span
              className={cn(styles.face, !showsCopied && styles.concealed)}
              aria-hidden={!showsCopied || undefined}
            >
              <CheckIcon className={styles.glyph} />
              <span>{copiedLabel}</span>
            </span>
          </span>
        </Button>
      )}
      <span role="status" className={styles.visuallyHidden}>
        {showsCopied ? copiedLabel : ''}
      </span>
      <BasePopover.Root open={state.status === 'failed'} onOpenChange={closeManualCopy}>
        <BasePopover.Portal>
          <BasePopover.Positioner
            anchor={buttonRef}
            className={popoverStyles.positioner}
            side="bottom"
            align="start"
            sideOffset={8}
            collisionAvoidance={{ fallbackAxisSide: 'none' }}
            collisionPadding={collisionPadding}
          >
            <BasePopover.Popup
              data-pharos-slot="copy-button-manual-copy"
              className={cn(popoverStyles.content, styles.manualCopy)}
              initialFocus={manualCopyField}
              finalFocus={buttonRef}
            >
              <PopoverTitle>{failedLabel}</PopoverTitle>
              <p id={hintId} className={popoverStyles.description}>
                {manualCopyHint}
              </p>
              <Textarea
                ref={manualCopyField}
                readOnly
                value={value}
                rows={rowsFor(value)}
                aria-labelledby={hintId}
                className={styles.manualCopyField}
                onFocus={selectAll}
              />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    </>
  );
}

CopyButton.displayName = 'CopyButton';

/** `data-pharos-copy-state`: what the button shows now. */
function stateAttribute(state: CopyState, showsCopied: boolean): 'idle' | 'copied' | 'failed' {
  switch (state.status) {
    case 'idle':
    case 'copying':
      return 'idle';
    case 'copied':
      // A confirmation of another text is no confirmation.
      return showsCopied ? 'copied' : 'idle';
    case 'failed':
      return 'failed';
  }
}

/** As many rows as the text has lines, from one to six; longer texts scroll. */
function rowsFor(text: string): number {
  return Math.min(Math.max(text.split('\n').length, 1), 6);
}

function selectAll(event: { currentTarget: HTMLTextAreaElement }) {
  event.currentTarget.select();
}

/** Lucide `copy` (ISC; see THIRD-PARTY-NOTICES.md). */
function CopyIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

/** Lucide `check` (ISC; see THIRD-PARTY-NOTICES.md). */
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
