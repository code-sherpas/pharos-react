import { test, expect, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { afterTheMadeUpMove, middleOf } from './low-window';

// The flows about a resting mouse (low-window.spec.ts,
// low-window-listbox.spec.ts) rely on Playwright's WebKit reporting the mouse
// as Safari does: a real move carries its movement (`movementX` /
// `movementY`), and the move WebKit makes up when the content scrolls under a
// still mouse, at the same place, carries none. Base UI 1.7 and later tells
// the two apart by that alone (mui/base-ui#5265). Playwright 1.65.2 reports it
// so; 1.61.1 reported no movement for any move (measured 2026-12-11 in the
// pinned container), and then no real move highlighted an option in WebKit.
// This flow fails first if a Playwright release goes back to that.

/** Why this flow runs in WebKit only. */
const WEBKIT_ONLY = 'only WebKit makes up a move when the content scrolls under a still mouse';

interface Move {
  x: number;
  y: number;
  movementX: number;
  movementY: number;
}

/** Starts noting every `mousemove` the page sees, before the page's own listeners. */
function noteTheMoves(page: Page): Promise<void> {
  return page.evaluate(function startNoting() {
    const moves: Move[] = [];
    (window as unknown as { pharosE2eMoves: Move[] }).pharosE2eMoves = moves;
    document.addEventListener(
      'mousemove',
      function noteMove(event) {
        moves.push({
          x: event.clientX,
          y: event.clientY,
          movementX: event.movementX,
          movementY: event.movementY,
        });
      },
      true,
    );
  });
}

function movesSoFar(page: Page): Promise<Move[]> {
  return page.evaluate(function readTheMoves() {
    return (window as unknown as { pharosE2eMoves: Move[] }).pharosE2eMoves;
  });
}

function hasMovement(move: Move): boolean {
  return move.movementX !== 0 || move.movementY !== 0;
}

test.use({ viewport: { width: 320, height: 256 } });

test('a real move of the mouse reports a movement, the one made up under a still mouse none', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'webkit', WEBKIT_ONLY);
  await signIn(page);
  await page.getByRole('button', { name: 'Account menu' }).focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu');
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
  const middle = await middleOf(menu);
  // A first move, so the one measured has a previous one to be measured from:
  // the first move a document sees reports no movement in WebKit and Firefox.
  await page.mouse.move(middle.x - 20, middle.y - 20);
  await noteTheMoves(page);

  await page.mouse.move(middle.x, middle.y);
  const real = await movesSoFar(page);
  expect(real.length, 'the real move reached the page').toBeGreaterThan(0);
  expect(real.every(hasMovement), 'every real move reports a movement').toBe(true);

  // The arrow keys scroll the list under the still mouse.
  await page.keyboard.press('End');
  await afterTheMadeUpMove(page);
  const madeUp = (await movesSoFar(page)).slice(real.length);
  expect(madeUp.length, 'WebKit made up a move when the list scrolled').toBeGreaterThan(0);
  const last = real[real.length - 1]!;
  for (const move of madeUp) {
    expect({ x: move.x, y: move.y }, 'the made-up move is where the mouse rests').toEqual({
      x: last.x,
      y: last.y,
    });
    expect(hasMovement(move), 'the made-up move reports no movement').toBe(false);
  }
});
