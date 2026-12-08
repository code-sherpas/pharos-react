import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { hasMouseWheel, wheelUntil } from './low-window';

/** Why the flows about the wheel itself do not run on the iPhone. */
const NO_WHEEL = 'a phone has no mouse wheel, and Playwright cannot turn one in mobile WebKit';

// A low window — a phone held sideways, a small laptop window, 400 % zoom —
// leaves less room than the account menu and the notifications popover need.
// Neither may leave the window: each stays within it and scrolls its content,
// so every option and every line is reached by scrolling inside it, with the
// keyboard and with the mouse. With room to spare they look as they always
// did. Sizes: a landscape iPhone (844×390), a small laptop window (1038×485)
// and the WCAG 1.4.10 / 400 % zoom extreme (320×256).

const LOW_WINDOWS = [
  { width: 844, height: 390 },
  { width: 1038, height: 485 },
  { width: 320, height: 256 },
] as const;

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function boxOf(locator: Locator): Promise<Box> {
  return locator.evaluate(function readBox(element) {
    const { top, bottom, left, right } = element.getBoundingClientRect();
    return { top, bottom, left, right };
  });
}

/** Whether the surface has more content than it shows: what makes this a low window. */
function scrollsItsContent(surface: Locator): Promise<boolean> {
  return surface.evaluate(function overflows(element) {
    return element.scrollHeight > element.clientHeight;
  });
}

async function expectInsideTheWindow(page: Page, surface: Locator) {
  const viewport = page.viewportSize()!;
  const box = await boxOf(surface);
  expect(box.top, 'starts below the top of the window').toBeGreaterThanOrEqual(0);
  expect(box.bottom, 'ends above the bottom of the window').toBeLessThanOrEqual(viewport.height);
  expect(box.left, 'starts inside the left edge').toBeGreaterThanOrEqual(0);
  expect(box.right, 'ends inside the right edge').toBeLessThanOrEqual(viewport.width);
}

/** The element is wholly in sight: inside the surface's visible part, which is inside the window. */
async function expectInSight(element: Locator, surface: Locator) {
  const shown = await boxOf(surface);
  const box = await boxOf(element);
  expect(box.top, 'its top is in sight').toBeGreaterThanOrEqual(Math.floor(shown.top));
  expect(box.bottom, 'its bottom is in sight').toBeLessThanOrEqual(Math.ceil(shown.bottom));
}

async function pressDownUntilFocused(page: Page, item: Locator) {
  for (let presses = 0; presses < 30; presses++) {
    if (await item.evaluate(isFocused)) return;
    await page.keyboard.press('ArrowDown');
  }
  await expect(item).toBeFocused();
}

function isFocused(element: Element): boolean {
  return element === document.activeElement;
}

for (const window of LOW_WINDOWS) {
  test.describe(`In a ${window.width}×${window.height} window`, () => {
    test.use({ viewport: window });

    test.beforeEach(async ({ page }) => {
      await signIn(page);
    });

    test('the arrow keys reach the account menu’s last option, in sight', async ({ page }) => {
      const trigger = page.getByRole('button', { name: 'Account menu' });
      await trigger.focus();
      await page.keyboard.press('Enter');
      const menu = page.getByRole('menu');
      await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();

      await expectInsideTheWindow(page, menu);
      expect(await scrollsItsContent(menu), 'the menu has more than fits').toBe(true);

      const signOut = page.getByRole('menuitem', { name: 'Sign out' });
      await pressDownUntilFocused(page, signOut);
      await expectInSight(signOut, menu);
      await expectInsideTheWindow(page, menu);

      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    });

    // A mouse that rests over the menu while the arrow keys scroll it does not
    // take the option they reached: only a real move of the mouse does. Safari
    // sends a made-up `mousemove` to whatever the scroll brings under a still
    // mouse, a moment after the scroll.
    test('with the mouse resting over the account menu, the arrow keys keep the option they reached', async ({
      page,
    }) => {
      await page.getByRole('button', { name: 'Account menu' }).focus();
      await page.keyboard.press('Enter');
      const menu = page.getByRole('menu');
      await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
      expect(await scrollsItsContent(menu), 'the menu has more than fits').toBe(true);

      const middle = await middleOf(menu);
      await page.mouse.move(middle.x, middle.y);
      await page.keyboard.press('Home');
      const signOut = page.getByRole('menuitem', { name: 'Sign out' });
      await pressDownUntilFocused(page, signOut);
      await afterTheMadeUpMove(page);
      await expect(signOut).toBeFocused();

      // A real move still takes the highlight to the option under the mouse.
      const moved = { x: middle.x, y: middle.y + 4 };
      await page.mouse.move(moved.x, moved.y);
      await expect.poll(() => page.evaluate(focusIsUnderTheMouse, moved)).toBe(true);
      await expect(signOut).not.toBeFocused();
      await page.keyboard.press('End');
      await expect(signOut).toBeFocused();
      await afterTheMadeUpMove(page);
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    });

    // The same when the mouse came to rest there before the menu opened: the
    // menu follows the mouse only while it is open, so it never saw where it
    // is, and takes Safari's first made-up move, after its list scrolled, for
    // what it is.
    test('with the mouse resting where the account menu opens, the arrow keys keep the option they reached', async ({
      page,
    }) => {
      const trigger = page.getByRole('button', { name: 'Account menu' });
      await trigger.focus();
      await page.keyboard.press('Enter');
      const menu = page.getByRole('menu');
      await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
      const middle = await middleOf(menu);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);

      await page.mouse.move(middle.x, middle.y);
      await expect(trigger).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
      const signOut = page.getByRole('menuitem', { name: 'Sign out' });
      await pressDownUntilFocused(page, signOut);
      await afterTheMadeUpMove(page);
      await expect(signOut).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    });

    test('the mouse wheel reaches the account menu’s last option', async ({ page }) => {
      test.skip(!hasMouseWheel(page), NO_WHEEL);
      await page.getByRole('button', { name: 'Account menu' }).click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expectInsideTheWindow(page, menu);

      const shown = await boxOf(menu);
      await page.mouse.move((shown.left + shown.right) / 2, (shown.top + shown.bottom) / 2);
      await wheelUntil(page, 2000, () => menu.evaluate(atTheEnd));
      const signOut = page.getByRole('menuitem', { name: 'Sign out' });
      await expectInSight(signOut, menu);

      await signOut.click();
      await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    });

    test('a long popover stays in the window and is read whole with the keyboard', async ({
      page,
    }) => {
      await page.getByRole('button', { name: 'Notifications' }).focus();
      await page.keyboard.press('Enter');
      const popover = page.getByRole('dialog', { name: 'Notifications' });
      await expect(popover).toBeVisible();
      await expectInsideTheWindow(page, popover);
      expect(await scrollsItsContent(popover), 'the popover has more than fits').toBe(true);

      // Focus lands on the popover's only control, at its end, in sight.
      const close = popover.getByRole('button', { name: 'Close' });
      await expect(close).toBeFocused();
      await expectInSight(close, popover);

      // Home scrolls back to the title and the first notification…
      await page.keyboard.press('Home');
      await expect.poll(() => popover.evaluate(atTheStart)).toBe(true);
      await expectInSight(page.getByRole('heading', { name: 'Notifications' }), popover);
      await expectInSight(popover.getByText('Grace commented on “Q3 roadmap”.'), popover);

      // …and End to the last one and the action, which still closes it.
      await page.keyboard.press('End');
      await expect.poll(() => popover.evaluate(atTheEnd)).toBe(true);
      await expectInSight(popover.getByText('Billing: your plan renews on 1 January.'), popover);
      await page.keyboard.press('Enter');
      await expect(popover).toHaveCount(0);
    });

    test('a long popover is read whole with the mouse wheel', async ({ page }) => {
      test.skip(!hasMouseWheel(page), NO_WHEEL);
      await page.getByRole('button', { name: 'Notifications' }).click();
      const popover = page.getByRole('dialog', { name: 'Notifications' });
      await expect(popover).toBeVisible();
      await expectInsideTheWindow(page, popover);

      const shown = await boxOf(popover);
      await page.mouse.move((shown.left + shown.right) / 2, (shown.top + shown.bottom) / 2);
      await wheelUntil(page, -2000, () => popover.evaluate(atTheStart));
      await expectInSight(popover.getByText('Grace commented on “Q3 roadmap”.'), popover);

      await wheelUntil(page, 2000, () => popover.evaluate(atTheEnd));
      await expectInSight(popover.getByText('Billing: your plan renews on 1 January.'), popover);
      await popover.getByRole('button', { name: 'Close' }).click();
      await expect(popover).toHaveCount(0);
    });
  });
}

test.describe('In a window with room to spare (1280×900)', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('the menu and the popover show everything below their trigger, with nothing to scroll', async ({
    page,
  }) => {
    const accountMenu = page.getByRole('button', { name: 'Account menu' });
    await accountMenu.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    expect(await scrollsItsContent(menu)).toBe(false);
    expect((await boxOf(menu)).top).toBeGreaterThanOrEqual((await boxOf(accountMenu)).bottom);
    await page.keyboard.press('Escape');

    const bell = page.getByRole('button', { name: 'Notifications' });
    await bell.click();
    const popover = page.getByRole('dialog', { name: 'Notifications' });
    await expect(popover).toBeVisible();
    expect(await scrollsItsContent(popover)).toBe(false);
    expect((await boxOf(popover)).top).toBeGreaterThanOrEqual((await boxOf(bell)).bottom);
  });
});

interface Point {
  x: number;
  y: number;
}

async function middleOf(surface: Locator): Promise<Point> {
  const box = await boxOf(surface);
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

/**
 * Safari sends its made-up `mousemove` a moment after the content stops moving
 * under a still mouse: two frames, then 300ms, leave it time to arrive.
 */
async function afterTheMadeUpMove(page: Page) {
  await page.evaluate(function twoFrames() {
    return new Promise(function waitTwoFrames(resolve) {
      requestAnimationFrame(function firstFrame() {
        requestAnimationFrame(resolve);
      });
    });
  });
  await page.waitForTimeout(300);
}

/** Whether the focused option is the one under the mouse at the point given. */
function focusIsUnderTheMouse(point: Point): boolean {
  const under = document.elementFromPoint(point.x, point.y)?.closest('[role="menuitem"]');
  return under != null && under === document.activeElement;
}

function atTheStart(element: Element): boolean {
  return element.scrollTop === 0;
}

function atTheEnd(element: Element): boolean {
  return Math.ceil(element.scrollTop + element.clientHeight) >= element.scrollHeight;
}
