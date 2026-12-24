import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';

/**
 * Giving the application a file: the workspace logo in Settings, a FileUpload
 * that takes one PNG or SVG of 2 MB at most. The file is chosen in the
 * system's picker, as a person does, or dropped from the desktop.
 */
async function openLogo(page: Page) {
  await signIn(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  const field = page.getByRole('group', { name: 'Logo' });
  await field.scrollIntoViewIfNeeded();
  await expect(field).toBeVisible();
  return field;
}

/** A PNG of `size` bytes, its content made up: the demo never reads it beyond its size. */
function aPng(name: string, size: number) {
  return { name, mimeType: 'image/png', buffer: Buffer.alloc(size, 1) };
}

/** Chooses `file` in the picker the button opens. */
async function chooseInThePicker(
  page: Page,
  button: Locator,
  file: ReturnType<typeof aPng>,
  press: 'click' | 'Enter' = 'click',
) {
  const picker = page.waitForEvent('filechooser');
  if (press === 'click') await button.click();
  else {
    await button.focus();
    await page.keyboard.press('Enter');
  }
  await (await picker).setFiles(file);
}

/**
 * Drops files on the zone the way a browser reports a drag from the desktop.
 * The events are built in the page: Playwright's `dispatchEvent` with a
 * DataTransfer crashes Firefox's page.
 */
async function dropOn(field: Locator, files: { name: string; type: string; size: number }[]) {
  const zone = field.locator('[data-pharos-slot="file-upload-zone"]');
  await zone.evaluate(function dropFromTheDesktop(node, list) {
    const transfer = new DataTransfer();
    for (const { name, type, size } of list) {
      transfer.items.add(new File([new Uint8Array(size)], name, { type }));
    }
    for (const type of ['dragenter', 'dragover', 'drop']) {
      node.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }),
      );
    }
  }, files);
}

test.describe('File upload', () => {
  test('says what it accepts, takes an image chosen in the picker, and can remove it', async ({
    page,
  }) => {
    const field = await openLogo(page);
    const choose = field.getByRole('button', { name: 'Choose an image' });
    await expect(choose).toHaveAccessibleDescription(
      'One PNG or SVG image, 2 MB at most. It shows in the top bar.',
    );

    await chooseInThePicker(page, choose, aPng('nimbus-logo.png', 48_000));
    await expect(field.getByText('nimbus-logo.png', { exact: true })).toBeVisible();
    await expect(field.getByText('48 kB', { exact: true })).toBeVisible();
    const change = field.getByRole('button', { name: 'Choose another' });
    await expect(change).toBeFocused();
    await expect(change).toHaveAccessibleDescription(
      'nimbus-logo.png 48 kB One PNG or SVG image, 2 MB at most. It shows in the top bar.',
    );

    await chooseInThePicker(page, change, aPng('nimbus-logo-dark.png', 1_200_000));
    await expect(field.getByText('nimbus-logo-dark.png', { exact: true })).toBeVisible();
    await expect(field.getByText('1.2 MB', { exact: true })).toBeVisible();

    await field.getByRole('button', { name: 'Remove' }).click();
    await expect(field.getByText('nimbus-logo-dark.png', { exact: true })).toHaveCount(0);
    await expect(field.getByRole('button', { name: 'Choose an image' })).toBeFocused();
  });

  // Firefox does not open the picker again from a native field that already
  // opened it, every time: about one choice in four after the first, and more
  // when the person waits. FileUpload gives each choice a new field.
  test('opens the picker every time it is asked, choice after choice', async ({ page }) => {
    const field = await openLogo(page);
    for (let choice = 0; choice < 6; choice += 1) {
      const tooLarge = choice % 2 === 0;
      const name = `logo-${choice}.png`;
      await chooseInThePicker(
        page,
        field.getByRole('button', { name: 'Choose an image' }),
        aPng(name, tooLarge ? 3_400_000 : 48_000),
      );
      if (tooLarge) {
        await expect(field.getByRole('alert')).toContainText(name);
        continue;
      }
      await expect(field.getByText(name, { exact: true })).toBeVisible();
      await field.getByRole('button', { name: 'Remove' }).click();
    }
  });

  test('opens the picker from the keyboard', async ({ page }) => {
    const field = await openLogo(page);
    await chooseInThePicker(
      page,
      field.getByRole('button', { name: 'Choose an image' }),
      aPng('nimbus-logo.png', 48_000),
      'Enter',
    );
    await expect(field.getByRole('button', { name: 'Choose another' })).toBeFocused();
  });

  test('turns away an image over the size, says why, and takes one that fits after', async ({
    page,
  }) => {
    const field = await openLogo(page);
    await chooseInThePicker(
      page,
      field.getByRole('button', { name: 'Choose an image' }),
      aPng('poster.png', 3_400_000),
    );
    const error = field.getByRole('alert');
    await expect(error).toHaveText(
      'poster.png is 3.4 MB, over the 2 MB limit. Choose a smaller image.',
    );
    await expect(field).toHaveAttribute('data-pharos-state', 'empty');
    const choose = field.getByRole('button', { name: 'Choose an image' });
    await expect(choose).toHaveAccessibleDescription(
      'One PNG or SVG image, 2 MB at most. It shows in the top bar. poster.png is 3.4 MB, over the 2 MB limit. Choose a smaller image.',
    );

    await chooseInThePicker(page, choose, aPng('nimbus-logo.png', 48_000));
    await expect(field.getByText('nimbus-logo.png', { exact: true })).toBeVisible();
    await expect(error).toHaveText('');
  });

  test('takes an image dropped from the desktop, and turns away the wrong type or several at once', async ({
    page,
  }) => {
    const field = await openLogo(page);
    await dropOn(field, [{ name: 'brief.pdf', type: 'application/pdf', size: 20_000 }]);
    await expect(field.getByRole('alert')).toHaveText(
      'brief.pdf is not a PNG or SVG image. Choose your logo as a .png or .svg file.',
    );
    await dropOn(field, [
      { name: 'a.png', type: 'image/png', size: 1_000 },
      { name: 'b.png', type: 'image/png', size: 1_000 },
    ]);
    await expect(field.getByRole('alert')).toHaveText(
      'You dropped 2 files. Choose only your logo.',
    );

    await dropOn(field, [{ name: 'nimbus-logo.svg', type: 'image/svg+xml', size: 3_000 }]);
    await expect(field.getByText('nimbus-logo.svg', { exact: true })).toBeVisible();
    await expect(field.getByRole('alert')).toHaveText('');
  });

  test('a dropped file that misses the zone leaves the page where it was', async ({ page }) => {
    await openLogo(page);
    const url = page.url();
    const heading = page.getByRole('heading', { name: 'Settings' });
    const prevented = await heading.evaluate(function dropBesideTheZone(node) {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['x'], 'nimbus-logo.png', { type: 'image/png' }));
      const drop = new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
      });
      node.dispatchEvent(drop);
      return drop.defaultPrevented;
    });
    expect(prevented).toBe(true);
    expect(page.url()).toBe(url);
  });

  test('an empty file is chosen, then the page says what is wrong with it', async ({ page }) => {
    const field = await openLogo(page);
    await chooseInThePicker(
      page,
      field.getByRole('button', { name: 'Choose an image' }),
      aPng('empty.png', 0),
    );
    await expect(field.getByText('empty.png', { exact: true })).toBeVisible();
    await expect(field.getByRole('alert')).toHaveText('empty.png is empty. Choose another image.');
    await expect(field.getByRole('button', { name: 'Choose another' })).toBeVisible();
  });

  test('stays inside a 320 px wide screen with a long file name', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const field = await openLogo(page);
    await chooseInThePicker(
      page,
      field.getByRole('button', { name: 'Choose an image' }),
      aPng('nimbus-workspace-logo-final-version-for-the-top-bar-dark-mode.png', 48_000),
    );
    await expect(field.getByRole('button', { name: 'Choose another' })).toBeVisible();
    const box = await field.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
    expect(
      await page.evaluate(function scrollsSideways() {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      }),
    ).toBe(false);
  });
});
