import { test, expect, type Page } from '@playwright/test';
import { layerOf, signIn } from './helpers';

const INVITE_LINK = 'https://nimbus.io/join/k7Qp-2mXr';

/**
 * Copying a text with one press and knowing it was copied, from inside a
 * modal: the invite link of the Invite teammate dialog, shown in a read-only
 * field with a CopyButton beside it.
 */
async function openInvite(page: Page) {
  await page.getByRole('button', { name: 'Invite teammate' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite teammate' });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * A browser that refuses the clipboard — the permission denied, an
 * `<iframe>` without `clipboard-write` — and whose copy command copies
 * nothing: the situation in which the person has to copy by hand.
 */
async function aBrowserThatCannotCopy(page: Page) {
  await page.addInitScript(function refuseTheClipboard() {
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
  });
}

test.describe('Copy button', () => {
  test('copies the invite link with one press, says so, and the link is on the clipboard', async ({
    page,
    browserName,
    context,
  }) => {
    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }
    await signIn(page);
    const dialog = await openInvite(page);
    await expect(dialog.getByRole('textbox', { name: 'Or share this link' })).toHaveValue(
      INVITE_LINK,
    );

    await dialog.getByRole('button', { name: 'Copy', exact: true }).click();

    const copied = dialog.getByRole('button', { name: 'Copied', exact: true });
    await expect(copied).toBeVisible();
    await expect(copied).toHaveAttribute('data-pharos-copy-state', 'copied');
    await expect(dialog.getByRole('status')).toHaveText('Copied');

    // What the person pastes is the link: paste it into the email field.
    const email = dialog.getByLabel('Email');
    await email.focus();
    await page.keyboard.press('ControlOrMeta+V');
    await expect(email).toHaveValue(INVITE_LINK);

    // Two seconds later the button offers to copy again.
    await expect(dialog.getByRole('button', { name: 'Copy', exact: true })).toBeVisible({
      timeout: 4000,
    });
    await expect(dialog.getByRole('status')).toHaveText('');
  });

  test('copies with the keyboard: Tab to it, Enter', async ({ page }) => {
    await signIn(page);
    const dialog = await openInvite(page);
    await dialog.getByRole('textbox', { name: 'Or share this link' }).focus();

    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Copy', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(dialog.getByRole('button', { name: 'Copied', exact: true })).toBeFocused();
    await expect(dialog.getByRole('status')).toHaveText('Copied');
  });

  test('where the browser cannot copy, offers the link selected above the dialog, and Escape closes only that', async ({
    page,
  }) => {
    await aBrowserThatCannotCopy(page);
    await signIn(page);
    const dialog = await openInvite(page);
    const copy = dialog.getByRole('button', { name: 'Copy', exact: true });

    await copy.click();

    const manualCopy = page.getByRole('dialog', { name: "The invite link couldn't be copied" });
    await expect(manualCopy).toBeVisible();
    expect(await layerOf(manualCopy)).toBeGreaterThan(await layerOf(dialog));
    const field = manualCopy.getByRole('textbox', {
      name: 'Select it and copy it with Ctrl+C, or press and hold on a phone.',
    });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(INVITE_LINK);
    expect(
      await field.evaluate(function selectedText(element) {
        const textarea = element as HTMLTextAreaElement;
        return textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
      }),
    ).toBe(INVITE_LINK);
    await expect(copy).toHaveAttribute('data-pharos-copy-state', 'failed');

    // The innermost layer first: the popover closes, the dialog stays.
    await page.keyboard.press('Escape');
    await expect(manualCopy).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await expect(copy).toBeFocused();
    await expect(copy).toHaveAttribute('data-pharos-copy-state', 'idle');
  });
});
