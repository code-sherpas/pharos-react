import { err, ok, Result, ResultAsync } from 'neverthrow';

/**
 * Neither way of copying worked: the browser offers no clipboard to this page
 * (an origin that is not secure, an embedded browser), refused it (a
 * permission, an `<iframe>` whose `allow` leaves out `clipboard-write`), or
 * the copy command did nothing. Carries what each way failed with, for
 * whoever reports it.
 */
export type CopyToClipboardError = {
  readonly type: 'CopyToClipboardError';
  /** What `navigator.clipboard.writeText` threw or rejected with. */
  readonly clipboardApiCause: unknown;
  /** What copying the selection (`document.execCommand('copy')`) failed with. */
  readonly selectionCause: unknown;
};

/**
 * Copies `text`: through the Clipboard API, and where the browser refuses it,
 * by selecting the text in a hidden field and running the browser's copy
 * command, which still works in many of those places — an `<iframe>` without
 * the clipboard permission, an origin that is not secure. Fails only when
 * both fail; the focus is where it was either way.
 */
export function copyToClipboard(text: string): ResultAsync<void, CopyToClipboardError> {
  return writeWithClipboardApi(text).orElse(function copyTheSelectionInstead(clipboardApiCause) {
    return copyBySelection(text).mapErr(function bothWaysFailed(selectionCause) {
      return { type: 'CopyToClipboardError' as const, clipboardApiCause, selectionCause };
    });
  });
}

function keepCause(cause: unknown): unknown {
  return cause;
}

/** `navigator.clipboard` is absent where the page is not secure: reading it throws, and that is a failure too. */
const writeWithClipboardApi = ResultAsync.fromThrowable(function writeText(text: string) {
  return navigator.clipboard.writeText(text);
}, keepCause);

/** The copy command answered that it copied nothing. */
class NothingWasCopied extends Error {
  constructor() {
    super('document.execCommand("copy") copied nothing');
    this.name = 'NothingWasCopied';
  }
}

function copyBySelection(text: string): Result<void, unknown> {
  return Result.fromThrowable(
    copyThroughHiddenField,
    keepCause,
  )(text).andThen(function copiedOrNot(copied) {
    return copied ? ok(undefined) : err(new NothingWasCopied());
  });
}

/**
 * The way to copy before the Clipboard API: a field holding the text, its
 * text selected, the copy command. The field sits inside the viewport (iOS
 * selects nothing outside it), transparent and out of the accessibility tree,
 * with a 16 px font so iOS does not zoom into it.
 */
function copyThroughHiddenField(text: string): boolean {
  const previouslyFocused = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.setAttribute('aria-hidden', 'true');
  field.tabIndex = -1;
  Object.assign(field.style, {
    position: 'fixed',
    insetBlockStart: '0',
    insetInlineStart: '0',
    width: '1px',
    height: '1px',
    padding: '0',
    border: '0',
    opacity: '0',
    fontSize: '16px',
  });
  document.body.append(field);
  // `finally`: the field leaves and the focus goes back even when the command
  // throws; what it throws is the failure the caller wraps above.
  try {
    // Selecting a field the focus is not in selects nothing to copy in some
    // browsers: the field takes the focus for the command, and gives it back.
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } finally {
    field.remove();
    if (previouslyFocused instanceof HTMLElement) {
      previouslyFocused.focus({ preventScroll: true });
    }
  }
}
