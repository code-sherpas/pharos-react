import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CopyButton } from './CopyButton';
import { Input } from './Input';

/**
 * `CopyButton` copies a text with one press — a click, Enter or Space — and
 * says whether it was copied: the copy icon turns into a check and the label
 * into `copiedLabel` for two seconds, announced to screen readers. Use it
 * wherever a person takes a text elsewhere: a link for an administrator, an
 * invitation, a code, a caption for a social network.
 *
 * Where the browser refuses the clipboard it copies the older way; if that
 * fails too, a popover offers the text, selected, to copy by hand. The
 * application writes every word — the label, `copiedLabel`, `failedLabel`
 * and `manualCopyHint` — in the person's language.
 *
 * When the person should see what is copied, show it in a read-only `Input`
 * beside the button (see "See what is copied"). Not for sharing through the
 * phone's share menu, nor for copying something the person selected
 * themselves.
 */
const meta: Meta<typeof CopyButton> = {
  title: 'Components/CopyButton',
  component: CopyButton,
};

export default meta;
type Story = StoryObj<typeof CopyButton>;

const ADMIN_LINK = 'https://login.example.com/adminconsent?client_id=alexandria';

const texts = {
  copiedLabel: 'Link copied',
  failedLabel: "The link couldn't be copied",
  manualCopyHint: 'Select it and copy it with Ctrl+C, or press and hold on a phone.',
};

/**
 * The browser of these stories copies when asked: the stories show how the
 * button looks in each state, and the consumer harness copies through the
 * real clipboard. Restored after the story.
 */
function aBrowserThatCopies() {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: function writeText() {
        return Promise.resolve();
      },
    },
  });
  return function restoreTheClipboard() {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else Reflect.deleteProperty(navigator, 'clipboard');
  };
}

/** A browser that refuses the clipboard and whose copy command copies nothing. */
function aBrowserThatCannotCopy() {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: function writeText() {
        return Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'));
      },
    },
  });
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value: function execCommand() {
      return false;
    },
  });
  return function restoreTheBrowser() {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
    if (originalExecCommand) Object.defineProperty(document, 'execCommand', originalExecCommand);
    else Reflect.deleteProperty(document, 'execCommand');
  };
}

/**
 * The confirmation stays on screen for as long as the story is looked at:
 * the two seconds after which it goes are held, so its capture does not
 * depend on how long the capture takes. Every other timer runs.
 */
function holdTheConfirmation() {
  const original = window.setTimeout;
  window.setTimeout = function setTimeoutExceptTheConfirmation(
    handler: TimerHandler,
    delay?: number,
    ...args: unknown[]
  ) {
    if (delay === 2000) return 0;
    return original(handler, delay, ...args);
  } as typeof window.setTimeout;
  return function releaseTheConfirmation() {
    window.setTimeout = original;
  };
}

/** A label that says what is copied. */
export const Default: Story = {
  parameters: { visual: { states: ['hover', 'focus'] } },
  render: function Default() {
    return (
      <CopyButton value={ADMIN_LINK} {...texts}>
        Copy the link for your administrator
      </CopyButton>
    );
  },
  play: async function namedByItsLabel({ canvasElement }) {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Copy the link for your administrator' });
    await expect(button).toHaveAttribute('data-pharos-copy-state', 'idle');
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
  },
};

/**
 * Just copied: a check and `copiedLabel`, announced from the live region.
 * The button is as wide as before — it always makes room for the longer
 * label — so nothing beside it moves.
 */
export const Copied: Story = {
  beforeEach: function aBrowserThatCopiesAndAConfirmationThatStays() {
    const restoreTheClipboard = aBrowserThatCopies();
    const releaseTheConfirmation = holdTheConfirmation();
    return function restore() {
      releaseTheConfirmation();
      restoreTheClipboard();
    };
  },
  render: function Copied() {
    return (
      <CopyButton value={ADMIN_LINK} {...texts}>
        Copy the link for your administrator
      </CopyButton>
    );
  },
  play: async function copyAndSayIt({ canvasElement }) {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Copy the link for your administrator' });
    const widthBefore = button.getBoundingClientRect().width;

    await userEvent.click(button);

    await waitFor(() => expect(canvas.getByRole('button', { name: 'Link copied' })).toBeVisible());
    await expect(canvas.getByRole('status')).toHaveTextContent('Link copied');
    await expect(button.getBoundingClientRect().width).toBe(widthBefore);
  },
};

/**
 * Neither way of copying worked: the popover says so, how to copy it by hand,
 * and holds the text selected in a read-only field that has the focus.
 * Escape closes it and the focus goes back to the button.
 */
export const CouldNotCopy: Story = {
  beforeEach: aBrowserThatCannotCopy,
  render: function CouldNotCopy() {
    return (
      <CopyButton value={ADMIN_LINK} {...texts}>
        Copy the link for your administrator
      </CopyButton>
    );
  },
  play: async function offerItToCopyByHand({ canvasElement }) {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Copy the link for your administrator' }),
    );

    const dialog = await page.findByRole('dialog', { name: "The link couldn't be copied" });
    const field = within(dialog).getByRole('textbox', { name: texts.manualCopyHint });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field).toHaveValue(ADMIN_LINK);
    const textarea = field as HTMLTextAreaElement;
    await expect(textarea.selectionEnd - textarea.selectionStart).toBe(ADMIN_LINK.length);
  },
};

/**
 * The person sees what is copied: the text in a read-only `Input`, named,
 * and the button beside it. They wrap onto two lines when the row is
 * narrow.
 */
export const SeeWhatIsCopied: Story = {
  render: function SeeWhatIsCopied() {
    return (
      <div style={{ display: 'grid', gap: 'var(--pharos-spacing-2)', maxWidth: '32rem' }}>
        <label htmlFor="invitation-link" style={{ fontSize: 'var(--pharos-font-size-sm)' }}>
          Invitation link
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--pharos-spacing-2)' }}>
          <Input
            id="invitation-link"
            readOnly
            value="https://example.com/live/abc-defg-hij"
            style={{ flex: '1 1 14rem' }}
          />
          <CopyButton
            value="https://example.com/live/abc-defg-hij"
            copiedLabel="Copied"
            failedLabel="The invitation link couldn't be copied"
            manualCopyHint={texts.manualCopyHint}
          >
            Copy
          </CopyButton>
        </div>
      </div>
    );
  },
  play: async function theTextAndItsButton({ canvasElement }) {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('textbox', { name: 'Invitation link' })).toHaveAttribute(
      'readonly',
    );
    await expect(canvas.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
  },
};

/**
 * Icon only, an `IconButton` named by `aria-label` — inside a dense row, next
 * to the code it copies.
 */
export const IconOnly: Story = {
  parameters: { visual: { states: ['hover', 'focus'] } },
  render: function IconOnly() {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--pharos-spacing-2)' }}>
        <code style={{ fontSize: 'var(--pharos-font-size-sm)' }}>ABC-DEF-123</code>
        <CopyButton
          value="ABC-DEF-123"
          aria-label="Copy the code"
          copiedLabel="Code copied"
          failedLabel="The code couldn't be copied"
          manualCopyHint={texts.manualCopyHint}
        />
      </div>
    );
  },
  play: async function namedByItsLabel({ canvasElement }) {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Copy the code' });
    await expect(button).toHaveAttribute('data-pharos-intent', 'ghost');
  },
};

/** The sizes and intents of `Button`; `secondary` unless given. */
export const SizesAndIntents: Story = {
  render: function SizesAndIntents() {
    return (
      <div style={{ display: 'grid', gap: 'var(--pharos-spacing-3)', justifyItems: 'start' }}>
        <CopyButton value={ADMIN_LINK} {...texts} size="sm">
          Copy the link
        </CopyButton>
        <CopyButton value={ADMIN_LINK} {...texts}>
          Copy the link
        </CopyButton>
        <CopyButton value={ADMIN_LINK} {...texts} size="lg">
          Copy the link
        </CopyButton>
        <CopyButton value={ADMIN_LINK} {...texts} intent="primary">
          Copy the link
        </CopyButton>
        <CopyButton value={ADMIN_LINK} {...texts} intent="ghost">
          Copy the link
        </CopyButton>
      </div>
    );
  },
};

/**
 * On a phone, 288 px of room: a long label wraps between words inside the
 * button instead of overflowing, and the popover to copy by hand fits the
 * screen.
 */
export const OnAPhone: Story = {
  beforeEach: aBrowserThatCannotCopy,
  parameters: { visual: { modes: { phone: { width: 320 } } } },
  decorators: [
    function Phone(Story) {
      return (
        <div style={{ inlineSize: '288px' }}>
          <Story />
        </div>
      );
    },
  ],
  render: function OnAPhone() {
    return (
      <CopyButton value={ADMIN_LINK} {...texts}>
        Copy the link for your Microsoft 365 administrator
      </CopyButton>
    );
  },
  play: async function nothingOverflows({ canvasElement }) {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const button = canvas.getByRole('button', {
      name: 'Copy the link for your Microsoft 365 administrator',
    });
    await expect(button.getBoundingClientRect().width).toBeLessThanOrEqual(288);

    await userEvent.click(button);
    const dialog = await page.findByRole('dialog');
    const { left, right } = dialog.getBoundingClientRect();
    await expect(left).toBeGreaterThanOrEqual(0);
    await expect(right).toBeLessThanOrEqual(
      canvasElement.ownerDocument.documentElement.clientWidth,
    );
  },
};
