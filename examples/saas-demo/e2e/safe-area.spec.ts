import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { isOnTop, overflowOf, scrollPanelBy, settle } from './low-window';
import {
  KEYBOARD,
  closeKeyboard,
  installOnScreenKeyboard,
  openKeyboard,
} from './on-screen-keyboard';

// On a phone whose system takes part of the screen — an iPhone's home bar at
// the bottom, its island at the top, and the sides when it is turned — a
// layer that reaches an edge of the screen keeps its header, its actions and
// its content out of those areas, with the header and the footer still
// pinned: the actions of a bottom Sheet's footer sit above the home bar, not
// under it. The areas are emulated with Chromium's safe-area override, which
// is what `env(safe-area-inset-*)` reads on an app that fills the screen
// (`viewport-fit=cover`, as this demo's index.html declares).

interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** An iPhone held upright: the island at the top, the home bar at the bottom. */
const UPRIGHT = {
  viewport: { width: 390, height: 844 },
  insets: { top: 59, right: 0, bottom: 34, left: 0 },
};
/** The same iPhone turned sideways: the island on one side, the home bar lower. */
const SIDEWAYS = {
  viewport: { width: 844, height: 390 },
  insets: { top: 0, right: 59, bottom: 21, left: 59 },
};

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];
const SIDE_LABELS: Record<Side, string> = {
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
};

/**
 * Only Chromium lets a test reserve the system's areas (through CDP, which
 * WebKit and Firefox do not speak), so a flow that needs them runs in the
 * Chromium profiles and is skipped, not failed, in the others. Flows here
 * that reserve nothing run in every profile.
 */
async function reserveSystemAreas(page: Page, insets: Insets) {
  const engine = page.context().browser()!.browserType().name();
  test.skip(engine !== 'chromium', 'safe areas can only be emulated in Chromium (CDP)');
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
}

interface Layer {
  panel: Locator;
  header: Locator;
  footer: Locator;
  title: Locator;
  actions: Locator;
}

async function openExport(page: Page, side: Side): Promise<Layer> {
  await signIn(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('radio', { name: SIDE_LABELS[side] }).click();
  await page.getByRole('button', { name: 'Export workspace' }).click();
  const panel = page.getByRole('dialog', { name: 'Export the workspace' });
  await expect(panel).toHaveAttribute('data-pharos-side', side);
  await settle(panel);
  return {
    panel,
    header: panel.locator('[data-pharos-slot="sheet-header"]'),
    footer: panel.locator('[data-pharos-slot="sheet-footer"]'),
    title: panel.getByRole('heading', { name: 'Export the workspace' }),
    actions: panel.locator('[data-pharos-slot="sheet-footer"]').getByRole('button'),
  };
}

async function openNewPillar(page: Page): Promise<Layer> {
  await signIn(page);
  await page.getByRole('button', { name: 'Taxonomy', exact: true }).click();
  await page.getByRole('button', { name: 'New pillar' }).click();
  const panel = page.getByRole('dialog', { name: 'New pillar' });
  await expect(panel).toHaveAttribute('data-pharos-mode', 'fullscreen');
  await settle(panel);
  return {
    panel,
    header: panel.locator('[data-pharos-slot="dialog-header"]'),
    footer: panel.locator('[data-pharos-slot="dialog-footer"]'),
    title: panel.getByRole('heading', { name: 'New pillar' }),
    actions: panel.locator('[data-pharos-slot="dialog-footer"]').getByRole('button'),
  };
}

async function openNewAction(page: Page): Promise<Layer> {
  await signIn(page);
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByRole('button', { name: 'Add action' }).click();
  const panel = page.getByRole('dialog', { name: 'New action' });
  await expect(panel).toHaveAttribute('data-pharos-mode', 'modal');
  await settle(panel);
  return {
    panel,
    header: panel.locator('[data-pharos-slot="side-panel-header"]'),
    footer: panel.locator('[data-pharos-slot="side-panel-footer"]'),
    title: panel.getByRole('heading', { name: 'New action' }),
    actions: panel.locator('[data-pharos-slot="side-panel-footer"]').getByRole('button'),
  };
}

/** The part of the screen the system leaves to the page: what the title and the actions must stay in. */
function clearArea(page: Page, insets: Insets) {
  const { width, height } = page.viewportSize()!;
  return {
    top: insets.top,
    right: width - insets.right,
    bottom: height - insets.bottom,
    left: insets.left,
  };
}

/** Every box lies wholly inside the area the system leaves, and is what the person sees. */
async function expectClearOfTheSystem(page: Page, insets: Insets, targets: Locator[]) {
  const area = clearArea(page, insets);
  for (const target of targets) {
    const box = (await target.boundingBox())!;
    const name = await target.evaluate((node) => node.textContent.trim() || node.tagName);
    expect(box.y, `top of «${name}»`).toBeGreaterThanOrEqual(area.top);
    expect(box.y + box.height, `bottom of «${name}»`).toBeLessThanOrEqual(area.bottom);
    expect(box.x, `left of «${name}»`).toBeGreaterThanOrEqual(area.left);
    expect(box.x + box.width, `right of «${name}»`).toBeLessThanOrEqual(area.right);
    expect(await isOnTop(target), `«${name}» is seen`).toBe(true);
  }
}

/** The box inside the panel's borders: what its header and footer must span. */
function innerBoxOf(panel: Locator) {
  return panel.evaluate(function readInnerBox(node) {
    const box = node.getBoundingClientRect();
    const top = box.top + node.clientTop;
    const left = box.left + node.clientLeft;
    return { top, left, width: node.clientWidth, bottom: top + node.clientHeight };
  });
}

/**
 * The header and the footer are pinned, span the panel's width and reach its
 * very edges, so they paint the system's area there and nothing scrolls into
 * view through it — at rest and with the body scrolled to its end.
 */
async function expectPinnedToTheEdges(layer: Layer) {
  const { panel, header, footer } = layer;
  await expect(header).toHaveCSS('position', 'sticky');
  await expect(footer).toHaveCSS('position', 'sticky');
  async function check(when: string) {
    const inner = await innerBoxOf(panel);
    const headerBox = (await header.boundingBox())!;
    const footerBox = (await footer.boundingBox())!;
    expect(headerBox.y, `header at the panel's top ${when}`).toBeCloseTo(inner.top, 0);
    expect(footerBox.y + footerBox.height, `footer at the panel's bottom ${when}`).toBeCloseTo(
      inner.bottom,
      0,
    );
    for (const [name, box] of [
      ['header', headerBox],
      ['footer', footerBox],
    ] as const) {
      expect(box.x, `${name} at the panel's left ${when}`).toBeCloseTo(inner.left, 0);
      expect(box.width, `${name} as wide as the panel ${when}`).toBeCloseTo(inner.width, 0);
    }
  }
  await check('at rest');
  const overflow = await overflowOf(panel);
  if (overflow > 0) {
    await scrollPanelBy(panel, overflow);
    await check('scrolled to the end');
  }
}

/** Makes the Export sheet's list longer than any screen, as content can be. */
function lengthenTheExport(panel: Locator) {
  return panel.locator('.leave-list').evaluate(function addItems(list) {
    for (let index = 0; index < 40; index += 1) {
      const item = document.createElement('li');
      item.textContent = `Extra item ${index + 1}`;
      list.appendChild(item);
    }
  });
}

for (const phone of [
  { name: 'upright', ...UPRIGHT },
  { name: 'turned sideways', ...SIDEWAYS },
]) {
  test.describe(`An iPhone ${phone.name}, with the system's areas reserved`, () => {
    test.use({ viewport: phone.viewport });

    for (const side of SIDES) {
      test(`a Sheet from the ${side} keeps its title and its actions clear of the system`, async ({
        page,
      }) => {
        await reserveSystemAreas(page, phone.insets);
        const layer = await openExport(page, side);
        await expectPinnedToTheEdges(layer);
        await expectClearOfTheSystem(page, phone.insets, [
          layer.title,
          ...(await layer.actions.all()),
        ]);
      });
    }

    for (const side of ['top', 'bottom'] as const) {
      test(`a Sheet from the ${side} taller than the screen stops short of the far edge’s area`, async ({
        page,
      }) => {
        await reserveSystemAreas(page, phone.insets);
        const layer = await openExport(page, side);
        await lengthenTheExport(layer.panel);
        await expect(layer.panel).toHaveAttribute('data-pharos-scrollable', '');
        const panel = (await layer.panel.boundingBox())!;
        if (side === 'bottom') expect(panel.y).toBeCloseTo(phone.insets.top, 0);
        else {
          expect(panel.y + panel.height).toBeCloseTo(
            phone.viewport.height - phone.insets.bottom,
            0,
          );
        }
        await expectPinnedToTheEdges(layer);
        await expectClearOfTheSystem(page, phone.insets, [
          layer.title,
          ...(await layer.actions.all()),
        ]);
      });
    }

    test('the bottom Sheet’s primary action works with a tap above the home bar', async ({
      page,
    }) => {
      await reserveSystemAreas(page, phone.insets);
      const layer = await openExport(page, 'bottom');
      const start = layer.panel.getByRole('button', { name: 'Start the export' });
      const box = (await start.boundingBox())!;
      // The lowest point of the button is above the home bar's area.
      expect(box.y + box.height).toBeLessThanOrEqual(phone.viewport.height - phone.insets.bottom);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height - 1);
      await expect(layer.panel).toBeHidden();
    });

    test('a SidePanel in its modal form keeps its title and its actions clear of the system', async ({
      page,
    }) => {
      await reserveSystemAreas(page, phone.insets);
      const layer = await openNewAction(page);
      await expectPinnedToTheEdges(layer);
      await expectClearOfTheSystem(page, phone.insets, [
        layer.title,
        ...(await layer.actions.all()),
      ]);
    });
  });
}

test.describe('A full-screen Dialog on an upright iPhone, with the system’s areas reserved', () => {
  test.use({ viewport: UPRIGHT.viewport });

  test('keeps its title and its actions clear of the island and the home bar', async ({ page }) => {
    await reserveSystemAreas(page, UPRIGHT.insets);
    const layer = await openNewPillar(page);
    await expectPinnedToTheEdges(layer);
    await expectClearOfTheSystem(page, UPRIGHT.insets, [
      layer.title,
      ...(await layer.actions.all()),
    ]);
  });

  test('keeps no room for the home bar above the keyboard, and takes it back', async ({ page }) => {
    await page.addInitScript(installOnScreenKeyboard);
    await reserveSystemAreas(page, UPRIGHT.insets);
    const layer = await openNewPillar(page);
    const create = layer.panel.getByRole('button', { name: 'Create pillar' });
    /** Room between the bottom of the actions and the bottom of the panel. */
    async function roomUnderTheActions() {
      const inner = await innerBoxOf(layer.panel);
      const box = (await create.boundingBox())!;
      return inner.bottom - (box.y + box.height);
    }
    expect(await roomUnderTheActions()).toBeCloseTo(24 + UPRIGHT.insets.bottom, 0);

    // The keyboard covers the home bar; the browser has scrolled what it shows
    // all the way down, so it ends where the window does.
    await openKeyboard(page, KEYBOARD);
    await expect.poll(roomUnderTheActions).toBeCloseTo(24, 0);
    const footer = (await layer.footer.boundingBox())!;
    expect(footer.y + footer.height).toBeCloseTo(UPRIGHT.viewport.height, 0);

    await closeKeyboard(page);
    await expect.poll(roomUnderTheActions).toBeCloseTo(24 + UPRIGHT.insets.bottom, 0);
  });
});

test.describe('With no area reserved by the system', () => {
  test.use({ viewport: UPRIGHT.viewport });

  test('a bottom Sheet keeps its actions where they always were', async ({ page }) => {
    const layer = await openExport(page, 'bottom');
    const footer = (await layer.footer.boundingBox())!;
    const start = (await layer.panel
      .getByRole('button', { name: 'Start the export' })
      .boundingBox())!;
    // The footer reaches the bottom of the screen and keeps 24 px under the actions.
    expect(footer.y + footer.height).toBeCloseTo(UPRIGHT.viewport.height, 0);
    expect(footer.y + footer.height - (start.y + start.height)).toBeCloseTo(24, 0);
  });
});

/**
 * The zoom is emulated with a window half as wide, which only a desktop
 * browser lays out as such: in a phone's profile the demo's top bar, wider
 * than 195 px, makes the browser zoom the page out to fit it. So these flows
 * run in the desktop Chromium profile only.
 */
const ZOOM_ON_A_DESKTOP = 'Safari’s 200 % zoom is emulated with a desktop window';
function onAPhone({ isMobile }: { isMobile: boolean }) {
  return isMobile;
}

/**
 * An upright iPhone with the text made twice as large (Safari's page zoom at
 * 200 %): the page sees a screen half as wide and half as tall, and the
 * system's areas halved too. Ordinary layers are then taller than the screen.
 */
const ZOOMED = {
  viewport: { width: 195, height: 422 },
  insets: { top: 30, right: 0, bottom: 17, left: 0 },
};

/** The box lies wholly inside the part of the screen the system leaves. */
async function expectInsideTheClearArea(page: Page, insets: Insets, target: Locator) {
  const area = clearArea(page, insets);
  const box = (await target.boundingBox())!;
  expect(box.y, 'top').toBeGreaterThanOrEqual(area.top);
  expect(box.y + box.height, 'bottom').toBeLessThanOrEqual(area.bottom);
}

test.describe('An upright iPhone at 200 % zoom, with the system’s areas reserved', () => {
  test.skip(onAPhone, ZOOM_ON_A_DESKTOP);
  test.use({ viewport: ZOOMED.viewport });

  test.beforeEach(async ({ page }) => {
    await reserveSystemAreas(page, ZOOMED.insets);
  });

  test('a centered AlertDialog taller than the screen starts below the island and ends above the home bar', async ({
    page,
  }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: 'Leave Nimbus' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Leave Nimbus?' });
    await settle(confirm);
    const box = (await confirm.boundingBox())!;
    // 24 px from the edge of what the system leaves, on both edges.
    expect(box.y).toBeCloseTo(ZOOMED.insets.top + 24, 0);
    expect(box.y + box.height).toBeCloseTo(ZOOMED.viewport.height - ZOOMED.insets.bottom - 24, 0);
    // So narrow, the header and the footer would leave the body less than 3rem:
    // the whole panel scrolls (D5). Its title, at the top, and its actions, at
    // the end, are each seen clear of the system.
    await expect(confirm).toHaveAttribute('data-pharos-unpinned', '');
    await confirm.evaluate((node) => node.scrollTo(0, 0));
    await expectClearOfTheSystem(page, ZOOMED.insets, [
      confirm.getByRole('heading', { name: 'Leave Nimbus?' }),
    ]);
    await confirm.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await expectClearOfTheSystem(page, ZOOMED.insets, [
      confirm.getByRole('button', { name: 'Leave Nimbus' }),
      confirm.getByRole('button', { name: 'Stay in Nimbus' }),
    ]);
  });

  test('a menu that fills the space below its trigger ends above the home bar', async ({
    page,
  }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Account menu' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expectInsideTheClearArea(page, ZOOMED.insets, menu);
    // Its last option, scrolled to, is seen above the home bar.
    const signOut = page.getByRole('menuitem', { name: 'Sign out' });
    await signOut.scrollIntoViewIfNeeded();
    await expectClearOfTheSystem(page, ZOOMED.insets, [signOut]);
  });

  test('a popover that fills the space below its trigger ends above the home bar', async ({
    page,
  }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Notifications' }).click();
    const popover = page.getByRole('dialog', { name: 'Notifications' });
    await expect(popover).toBeVisible();
    await expectInsideTheClearArea(page, ZOOMED.insets, popover);
  });
});

/** The bottom edge of a floating panel, once it has settled where Base UI puts it. */
async function bottomOf(target: Locator) {
  await expect(target).toBeVisible();
  await settle(target);
  const box = (await target.boundingBox())!;
  return box.y + box.height;
}

/** Whether a list holds more than it shows: it filled all the room it had. */
function fillsItsRoom(list: Locator) {
  return list.evaluate(function overflows(node) {
    const scroller = [node, ...node.querySelectorAll('*')].find(
      (element) => element.scrollHeight > element.clientHeight + 1,
    );
    return scroller !== undefined;
  });
}

test.describe('Floating lists on an iPhone at 200 % zoom, with the system’s areas reserved', () => {
  test.skip(onAPhone, ZOOM_ON_A_DESKTOP);
  test.use({ viewport: ZOOMED.viewport });

  test.beforeEach(async ({ page }) => {
    await reserveSystemAreas(page, ZOOMED.insets);
    await signIn(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
  });

  test('a Select opened near the bottom keeps its whole list clear of the home bar', async ({
    page,
  }) => {
    const trigger = page.getByRole('combobox', { name: 'Profile visibility' });
    // Its list is short; measure it once, opened with room to spare.
    await trigger.evaluate((node) => node.scrollIntoView({ block: 'start' }));
    await trigger.click();
    const panel = page.locator('[data-pharos-slot="select-content"]');
    await settle(panel);
    const listHeight = (await panel.boundingBox())!.height;
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toBeHidden();
    // Scroll the trigger down so that, opened below it 8 px away, the list
    // would end 8 px from the screen's edge: inside the home bar's 17 px.
    const wouldEndAt = ZOOMED.viewport.height - 8;
    const triggerBottom = await trigger.evaluate((node) => node.getBoundingClientRect().bottom);
    const desiredTriggerBottom = wouldEndAt - 8 - listHeight;
    await page.evaluate((by) => window.scrollBy(0, by), triggerBottom - desiredTriggerBottom);
    await expect
      .poll(() => trigger.evaluate((node) => node.getBoundingClientRect().bottom))
      .toBeCloseTo(desiredTriggerBottom, 0);
    await trigger.click();
    await expect(panel).toBeVisible();
    await settle(panel);
    // What shows of the list is the panel, which scrolls it when it is clipped.
    await expectInsideTheClearArea(page, ZOOMED.insets, panel);
  });

  test('a Combobox’s list that fills the room below it ends above the home bar', async ({
    page,
  }) => {
    const input = page.getByRole('combobox', { name: 'Timezone' });
    await input.evaluate((node) => node.scrollIntoView({ block: 'start' }));
    await input.click();
    const list = page.locator('[data-pharos-slot="combobox-content"]');
    await expect(list).toBeVisible();
    await settle(list);
    expect(await fillsItsRoom(list), 'the list has more than fits').toBe(true);
    expect(await bottomOf(list)).toBeCloseTo(ZOOMED.viewport.height - ZOOMED.insets.bottom - 5, 0);
  });
});

test.describe('An iPhone at 200 % zoom with the on-screen keyboard open', () => {
  test.skip(onAPhone, ZOOM_ON_A_DESKTOP);
  test.use({ viewport: ZOOMED.viewport });

  test('a Combobox’s list ends just above the keyboard, which covers the home bar', async ({
    page,
  }) => {
    await page.addInitScript(installOnScreenKeyboard);
    await reserveSystemAreas(page, ZOOMED.insets);
    await signIn(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const input = page.getByRole('combobox', { name: 'Timezone' });
    await input.evaluate((node) => node.scrollIntoView({ block: 'start' }));
    // Typing in it is what opens the keyboard.
    const keyboard = 168;
    await openKeyboard(page, 0, keyboard);
    await input.click();
    const list = page.locator('[data-pharos-slot="combobox-content"]');
    await expect(list).toBeVisible();
    await settle(list);
    expect(await fillsItsRoom(list), 'the list has more than fits').toBe(true);
    // Base UI's 5 px from what the keyboard leaves, and nothing for the home bar under it.
    expect(await bottomOf(list)).toBeCloseTo(ZOOMED.viewport.height - keyboard - 5, 0);
  });
});

test.describe('Turning the iPhone with the system’s areas reserved', () => {
  test.use({ viewport: UPRIGHT.viewport });

  test('a menu opened after turning keeps clear of the areas of the new orientation', async ({
    page,
  }) => {
    await reserveSystemAreas(page, UPRIGHT.insets);
    await signIn(page);
    // Turning gives the system's areas to other edges, then resizes the window.
    await reserveSystemAreas(page, SIDEWAYS.insets);
    await page.setViewportSize(SIDEWAYS.viewport);
    await page.getByRole('button', { name: 'Account menu' }).click();
    const menu = page.getByRole('menu');
    expect(await fillsItsRoom(menu), 'the menu has more than fits').toBe(true);
    expect(await bottomOf(menu)).toBeCloseTo(
      SIDEWAYS.viewport.height - SIDEWAYS.insets.bottom - 5,
      0,
    );
  });
});

test.describe('A centered Dialog on an iPhone turned sideways, with the system’s areas reserved', () => {
  test.use({ viewport: SIDEWAYS.viewport });

  test('taller than the screen, it ends 24 px above the home bar', async ({ page }) => {
    await reserveSystemAreas(page, SIDEWAYS.insets);
    await signIn(page);
    await page.getByRole('button', { name: 'Taxonomy', exact: true }).click();
    await page.getByRole('button', { name: 'New pillar' }).click();
    const dialog = page.getByRole('dialog', { name: 'New pillar' });
    await expect(dialog).toHaveAttribute('data-pharos-mode', 'centered');
    await settle(dialog);
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeCloseTo(24, 0);
    expect(box.y + box.height).toBeCloseTo(
      SIDEWAYS.viewport.height - SIDEWAYS.insets.bottom - 24,
      0,
    );
    await expectClearOfTheSystem(page, SIDEWAYS.insets, [
      dialog.getByRole('heading', { name: 'New pillar' }),
      dialog.getByRole('button', { name: 'Create pillar' }),
    ]);
  });
});
