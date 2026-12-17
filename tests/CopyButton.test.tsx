import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopyButton, type CopyButtonProps } from '../src/components/CopyButton';

/**
 * The clipboard is the browser's: jsdom has neither `navigator.clipboard`
 * nor `document.execCommand`, so each test says which of them works, the
 * way a browser would answer — that is the only thing doubled.
 */
type ClipboardApi = 'writes' | 'refuses' | 'absent' | 'pending';
type CopyCommand = 'copies' | 'copies nothing';

const written: string[] = [];
const copiedBySelection: string[] = [];

function theBrowser(clipboardApi: ClipboardApi, copyCommand: CopyCommand = 'copies nothing') {
  written.length = 0;
  copiedBySelection.length = 0;
  const clipboard =
    clipboardApi === 'absent'
      ? undefined
      : {
          writeText: vi.fn(function writeText(text: string) {
            if (clipboardApi === 'refuses') {
              return Promise.reject(
                new DOMException('Write permission denied.', 'NotAllowedError'),
              );
            }
            if (clipboardApi === 'pending') return new Promise<void>(function never() {});
            written.push(text);
            return Promise.resolve();
          }),
        };
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value: function execCommand(command: string) {
      if (command !== 'copy' || copyCommand === 'copies nothing') return false;
      const selected = document.activeElement;
      if (selected instanceof HTMLTextAreaElement) copiedBySelection.push(selected.value);
      return true;
    },
  });
  return clipboard;
}

const texts = {
  copiedLabel: 'Link copied',
  failedLabel: "The link couldn't be copied",
  manualCopyHint: 'Select it and copy it with Ctrl+C.',
};

function renderCopyButton(props: Partial<CopyButtonProps> = {}) {
  const all = {
    value: 'https://example.com/consent',
    ...texts,
    children: 'Copy the link',
    ...props,
  } as CopyButtonProps;
  return render(
    <>
      <CopyButton {...all} />
      <button type="button">Something else</button>
    </>,
  );
}

function copyButton(name: string | RegExp = /copy the link|link copied/i) {
  return screen.getByRole('button', { name });
}

function status() {
  return screen.getByRole('status');
}

afterEach(function restoreTimers() {
  vi.useRealTimers();
});

describe('CopyButton — copying', () => {
  beforeEach(function aBrowserWithAClipboard() {
    theBrowser('writes');
  });

  it('copies `value` with one click and says so on the button and in the live region', async () => {
    const onCopy = vi.fn();
    const user = userEvent.setup();
    renderCopyButton({ onCopy });
    theBrowser('writes');

    expect(status()).toHaveTextContent('');
    await user.click(copyButton('Copy the link'));

    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
    expect(written).toEqual(['https://example.com/consent']);
    expect(status()).toHaveTextContent('Link copied');
    expect(copyButton('Link copied')).toHaveAttribute('data-pharos-copy-state', 'copied');
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('copies with Enter and with Space, as a button does', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    theBrowser('writes');

    copyButton('Copy the link').focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(written).toHaveLength(1));
    await user.keyboard(' ');
    await waitFor(() => expect(written).toHaveLength(2));
  });

  it('goes back to its label after two seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCopyButton();
    theBrowser('writes');

    await user.click(copyButton('Copy the link'));
    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());

    act(() => vi.advanceTimersByTime(1000));
    expect(copyButton('Link copied')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(copyButton('Copy the link')).toHaveAttribute('data-pharos-copy-state', 'idle');
    expect(status()).toHaveTextContent('');
  });

  it('pressing it again copies again and starts the two seconds over', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCopyButton();
    theBrowser('writes');

    await user.click(copyButton('Copy the link'));
    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
    act(() => vi.advanceTimersByTime(1500));
    await user.click(copyButton('Link copied'));
    await waitFor(() => expect(written).toHaveLength(2));

    act(() => vi.advanceTimersByTime(1000));
    expect(copyButton('Link copied')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(copyButton('Copy the link')).toBeInTheDocument();
  });

  it('a press while the text is still on its way is not a second copy', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    const clipboard = theBrowser('pending');

    await user.click(copyButton('Copy the link'));
    await user.click(copyButton('Copy the link'));

    expect(clipboard?.writeText).toHaveBeenCalledTimes(1);
  });

  it('a new `value` ends the confirmation of the old one at once', async () => {
    const user = userEvent.setup();
    const { rerender } = renderCopyButton();
    theBrowser('writes');

    await user.click(copyButton('Copy the link'));
    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());

    rerender(
      <CopyButton value="https://example.com/another" {...texts}>
        Copy the link
      </CopyButton>,
    );

    expect(copyButton('Copy the link')).toHaveAttribute('data-pharos-copy-state', 'idle');
    expect(status()).toHaveTextContent('');
  });

  it('keeps both labels in the button, showing one, so its width does not change', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    theBrowser('writes');

    expect(copyButton('Copy the link')).toHaveTextContent('Copy the link');
    expect(copyButton('Copy the link')).toHaveTextContent('Link copied');
    await user.click(copyButton('Copy the link'));
    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
  });
});

describe('CopyButton — where the browser refuses the Clipboard API', () => {
  it('copies the selection instead, and the focus stays on the button', async () => {
    const onCopy = vi.fn();
    const user = userEvent.setup();
    renderCopyButton({ onCopy });
    theBrowser('refuses', 'copies');

    await user.click(copyButton('Copy the link'));

    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
    expect(copiedBySelection).toEqual(['https://example.com/consent']);
    expect(copyButton('Link copied')).toHaveFocus();
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('copies the selection where the page has no Clipboard API at all', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    theBrowser('absent', 'copies');

    await user.click(copyButton('Copy the link'));

    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
    expect(copiedBySelection).toEqual(['https://example.com/consent']);
  });
});

describe('CopyButton — when it cannot be copied', () => {
  it('offers the text, selected, to copy by hand, and tells the application', async () => {
    const onCopy = vi.fn();
    const onCopyError = vi.fn();
    const user = userEvent.setup();
    renderCopyButton({ onCopy, onCopyError });
    theBrowser('refuses', 'copies nothing');

    await user.click(copyButton('Copy the link'));

    const dialog = await screen.findByRole('dialog', { name: "The link couldn't be copied" });
    const field = screen.getByRole('textbox', { name: 'Select it and copy it with Ctrl+C.' });
    expect(dialog).toContainElement(field);
    expect(field).toHaveValue('https://example.com/consent');
    expect(field).toHaveAttribute('readonly');
    await waitFor(() => expect(field).toHaveFocus());
    const textarea = field as HTMLTextAreaElement;
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe('https://example.com/consent'.length);

    expect(copyButton('Copy the link')).toHaveAttribute('data-pharos-copy-state', 'failed');
    expect(status()).toHaveTextContent('');
    expect(onCopy).not.toHaveBeenCalled();
    expect(onCopyError).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'CopyToClipboardError',
        clipboardApiCause: expect.objectContaining({ name: 'NotAllowedError' }),
        selectionCause: expect.objectContaining({ name: 'NothingWasCopied' }),
      }),
    );
  });

  it('Escape closes it and the focus goes back to the button', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    theBrowser('absent', 'copies nothing');

    await user.click(copyButton('Copy the link'));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(copyButton('Copy the link')).toHaveFocus();
    expect(copyButton('Copy the link')).toHaveAttribute('data-pharos-copy-state', 'idle');
  });

  it('pressing the button again tries again, and copies once the browser lets it', async () => {
    const user = userEvent.setup();
    renderCopyButton();
    theBrowser('refuses', 'copies nothing');

    await user.click(copyButton('Copy the link'));
    await screen.findByRole('dialog');
    theBrowser('writes');
    await user.click(copyButton('Copy the link'));

    await waitFor(() => expect(copyButton('Link copied')).toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(written).toEqual(['https://example.com/consent']);
  });

  it('shows a long text of several lines in full, up to six rows', async () => {
    const user = userEvent.setup();
    const invitation = ['Line 1', 'Line 2', 'Line 3'].join('\n');
    renderCopyButton({ value: invitation });
    theBrowser('absent');

    await user.click(copyButton('Copy the link'));

    const field = await screen.findByRole('textbox');
    expect(field).toHaveValue(invitation);
    expect(field).toHaveAttribute('rows', '3');
  });
});

describe('CopyButton — icon only', () => {
  it('is named by `aria-label`, and copying announces `copiedLabel`', async () => {
    const user = userEvent.setup();
    render(<CopyButton value="ABC-123" {...texts} aria-label="Copy the code" />);
    theBrowser('writes');

    await user.click(screen.getByRole('button', { name: 'Copy the code' }));

    await waitFor(() => expect(status()).toHaveTextContent('Link copied'));
    const button = screen.getByRole('button', { name: 'Copy the code' });
    expect(button).toHaveAttribute('data-pharos-copy-state', 'copied');
    expect(button).toHaveAttribute('data-pharos-intent', 'ghost');
    expect(written).toEqual(['ABC-123']);
  });
});

describe('CopyButton — as a Button', () => {
  it('is a secondary Button by default and takes intent, size, disabled and ref', () => {
    const ref = { current: null as HTMLButtonElement | null };
    renderCopyButton({ intent: 'primary', size: 'sm', ref });
    const button = copyButton('Copy the link');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-pharos-intent', 'primary');
    expect(button).toHaveAttribute('data-pharos-size', 'sm');
    expect(ref.current).toBe(button);
  });

  it('is secondary when no intent is given', () => {
    renderCopyButton();
    expect(copyButton('Copy the link')).toHaveAttribute('data-pharos-intent', 'secondary');
  });

  it('copies nothing while disabled', async () => {
    const user = userEvent.setup();
    renderCopyButton({ disabled: true });
    const clipboard = theBrowser('writes');

    await user.click(copyButton('Copy the link'));

    expect(clipboard?.writeText).not.toHaveBeenCalled();
  });
});
