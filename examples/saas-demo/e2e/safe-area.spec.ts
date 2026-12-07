import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { isOnTop, settle } from './low-window';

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

async function reserveSystemAreas(page: Page, insets: Insets) {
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

/** The header and the footer are still pinned, and still fill the panel's width and edges. */
async function expectPinnedToTheEdges(layer: Layer, side: Side | 'full') {
  const { panel, header, footer } = layer;
  await expect(header).toHaveCSS('position', 'sticky');
  await expect(footer).toHaveCSS('position', 'sticky');
  const panelBox = (await panel.boundingBox())!;
  const headerBox = (await header.boundingBox())!;
  const footerBox = (await footer.boundingBox())!;
  // The header and the footer paint the area they leave clear, edge to edge,
  // so nothing scrolls into view through it.
  expect(headerBox.x).toBeCloseTo(panelBox.x + (side === 'right' ? 1 : 0), 0);
  expect(headerBox.width).toBeCloseTo(
    panelBox.width - (side === 'left' || side === 'right' ? 1 : 0),
    0,
  );
  expect(footerBox.width).toBeCloseTo(headerBox.width, 0);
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
        await expectPinnedToTheEdges(layer, side);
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
      await expectPinnedToTheEdges(layer, 'right');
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
    await expectPinnedToTheEdges(layer, 'full');
    await expectClearOfTheSystem(page, UPRIGHT.insets, [
      layer.title,
      ...(await layer.actions.all()),
    ]);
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
