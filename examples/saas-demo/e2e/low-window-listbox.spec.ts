import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import {
  afterTheMadeUpMove,
  middleOf,
  moveTheMouseAsSafariDoes,
  settle,
  type Point,
} from './low-window';

// In the WCAG 1.4.10 / 400 % zoom window (320×256) the Settings page's Select
// (Profile visibility) and Combobox (Timezone) have more options than fit, so
// their lists scroll. A mouse resting over the list while the arrow keys walk
// it does not take the option they reached: only a real move of the mouse
// does. Safari sends a made-up `mousemove`, with no movement, to whatever the
// scroll brings under a still mouse; Base UI 1.6 took it for a hover (Pharos's
// guard, src/lib/useStationaryPointer.tsx, stops it), 1.7 and later ignore it.

test.use({ viewport: { width: 320, height: 256 } });

test.beforeEach(async ({ page, browserName }) => {
  await moveTheMouseAsSafariDoes(page, browserName);
  await signIn(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

const LONGEST_VISIBILITY = 'Only the people I invite, one by one, to each of my projects';
const LONGEST_TIMEZONE = '(GMT-06:00) America/Mexico_City — Central Standard Time (Mexico)';

/**
 * Scrolls the page so the field sits in the middle of the window: its list
 * then has less room than it needs on either side, wherever the page was.
 */
function centreInTheWindow(field: Locator): Promise<void> {
  return field.evaluate(function centre(element) {
    element.scrollIntoView({ block: 'center' });
  });
}

/** Whether the surface has more content than it shows: what makes this a low window. */
function scrollsItsContent(surface: Locator): Promise<boolean> {
  return surface.evaluate(function overflows(element) {
    return element.scrollHeight > element.clientHeight;
  });
}

/** The option the list shows as the active one: the highlighted option. */
function highlighted(page: Page): Locator {
  return page.locator('[role="option"][data-highlighted]');
}

/** Whether the highlighted option is the one under the mouse at the point given. */
function highlightIsUnderTheMouse(point: Point): boolean {
  const under = document.elementFromPoint(point.x, point.y)?.closest('[role="option"]');
  return under != null && under.hasAttribute('data-highlighted');
}

/** Rests the mouse on the middle of the option, in sight: a real move, which highlights it. */
async function restTheMouseOn(page: Page, option: Locator) {
  await option.scrollIntoViewIfNeeded();
  const middle = await middleOf(option);
  await page.mouse.move(middle.x, middle.y);
  await expect.poll(() => page.evaluate(highlightIsUnderTheMouse, middle)).toBe(true);
  await expect(highlighted(page)).toHaveText((await option.textContent()) ?? '');
}

async function pressDownUntilHighlighted(page: Page, name: string) {
  for (let presses = 0; presses < 20; presses++) {
    if ((await highlighted(page).textContent()) === name) return;
    const before = await highlighted(page).textContent();
    await page.keyboard.press('ArrowDown');
    // Each press moves the highlight on before the next one is judged.
    await expect(highlighted(page)).not.toHaveText(before ?? '');
  }
  await expect(highlighted(page)).toHaveText(name);
}

test('with the mouse resting over the Select’s list, the arrow keys keep the option they reached', async ({
  page,
}) => {
  const trigger = page.getByRole('combobox', { name: 'Profile visibility' });
  await centreInTheWindow(trigger);
  await trigger.focus();
  await page.keyboard.press('Enter');
  const list = page.locator('[data-pharos-slot="select-content"]');
  await expect(page.getByRole('listbox')).toBeVisible();
  // Where the mouse lands is measured once the list has stopped opening.
  await settle(list);
  // Base UI caps the list at the room left once it has placed it.
  await expect
    .poll(() => scrollsItsContent(list), { message: 'the list has more than fits' })
    .toBe(true);

  await restTheMouseOn(page, page.getByRole('option', { name: 'Organization' }));
  await pressDownUntilHighlighted(page, LONGEST_VISIBILITY);
  await afterTheMadeUpMove(page);
  const last = page.getByRole('option', { name: LONGEST_VISIBILITY });
  await expect(highlighted(page)).toHaveText(LONGEST_VISIBILITY);
  await expect(last).toBeFocused();

  // A real move still takes the highlight, and the focus, to the option under the mouse.
  const public_ = page.getByRole('option', { name: 'Public' });
  await restTheMouseOn(page, public_);
  await expect(public_).toBeFocused();

  await pressDownUntilHighlighted(page, LONGEST_VISIBILITY);
  await afterTheMadeUpMove(page);
  await expect(last).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveText(/only the people I invite/i);
});

test('with the mouse resting over the Combobox’s list, the arrow keys keep the option they reached', async ({
  page,
}) => {
  const input = page.getByRole('combobox', { name: 'Timezone' });
  await centreInTheWindow(input);
  await input.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.locator('[data-pharos-slot="combobox-content"]');
  await expect(page.getByRole('listbox')).toBeVisible();
  // Where the mouse lands is measured once the list has stopped opening.
  await settle(list);
  // Base UI caps the list at the room left once it has placed it.
  await expect
    .poll(() => scrollsItsContent(list), { message: 'the list has more than fits' })
    .toBe(true);

  await restTheMouseOn(page, page.getByRole('option', { name: 'Europe/Madrid' }));
  await pressDownUntilHighlighted(page, LONGEST_TIMEZONE);
  await afterTheMadeUpMove(page);
  await expect(highlighted(page)).toHaveText(LONGEST_TIMEZONE);
  await expect(input).toBeFocused();

  // A real move still takes the highlight to the option under the mouse.
  await restTheMouseOn(page, page.getByRole('option', { name: 'Asia/Tokyo' }));
  // The focus stays in the input throughout (APG combobox).
  await expect(input).toBeFocused();

  await pressDownUntilHighlighted(page, LONGEST_TIMEZONE);
  await afterTheMadeUpMove(page);
  await expect(highlighted(page)).toHaveText(LONGEST_TIMEZONE);
  await page.keyboard.press('Enter');
  await expect(input).toHaveValue(LONGEST_TIMEZONE);
});
