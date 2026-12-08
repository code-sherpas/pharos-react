import { test, expect, type Locator, type Page } from '@playwright/test';
import { signIn } from './helpers';
import { focusInView, isOnTop, settle } from './low-window';

// A Sheet, a Dialog and an AlertDialog whose content does not start with the
// header nor end with the footer: a label comes first (Owner only, Beta,
// Cannot be undone) and a note comes last. In a low window — a phone turned
// sideways (844×390), a small laptop window (1038×485), 400 % zoom
// (320×256) — the pinned header sticks to the panel's very top edge and the
// footer to its very bottom edge, so nothing scrolling shows above the title
// or below the actions, and the control with the focus is never covered by
// them, not even in part (WCAG 2.4.11). The label and the note stay
// reachable, with the room the panel's padding gave them. Until 5.3.3 the
// panel kept its padding above the header, which then stuck 24px below the
// edge: the content showed through that strip and a focused field ended up
// half under the header.
const LOW_WINDOWS = [
  { width: 844, height: 390 },
  { width: 1038, height: 485 },
  { width: 320, height: 256 },
] as const;

/** The panel's padding (`spacing.6`), which the label and the note keep. */
const PANEL_PADDING = 24;

interface LayerSpec {
  trigger: string;
  role: 'dialog' | 'alertdialog';
  name: string;
  label: string;
  note: string;
  action: string;
  /** Sizes at which the header and footer would leave the body less than 3rem. */
  unpinnedAt: string[];
}

const LAYERS: LayerSpec[] = [
  {
    trigger: 'Change the billing contact',
    role: 'dialog',
    name: 'Change the billing contact',
    label: 'Owner only',
    note: 'Invoices already sent keep the contact they had.',
    action: 'Save contact',
    unpinnedAt: [],
  },
  {
    trigger: 'Report a problem',
    role: 'dialog',
    name: 'Report a problem',
    label: 'Beta',
    note: 'We reply within two working days.',
    action: 'Send report',
    unpinnedAt: [],
  },
  {
    // A wrapped question and two stacked actions at 320 px wide leave the
    // list less than 3rem: there the whole confirmation scrolls.
    trigger: 'Delete every draft',
    role: 'alertdialog',
    name: 'Delete every draft?',
    label: 'Cannot be undone',
    note: 'Published projects are not affected.',
    action: 'Delete drafts',
    unpinnedAt: ['320×256'],
  },
];

async function open(page: Page, layer: LayerSpec): Promise<Locator> {
  await signIn(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: layer.trigger }).click();
  const panel = page.getByRole(layer.role, { name: layer.name });
  await expect(panel).toBeVisible();
  await settle(panel);
  // In mobile WebKit the opening motion can start a frame after the panel is
  // visible, so `settle` finds nothing to wait for and a measurement lands
  // mid-motion (the label 20–23 px from the top instead of 24): wait until
  // nothing in the panel moves.
  await expect
    .poll(function animationsRunning() {
      return panel.evaluate((node) => node.getAnimations({ subtree: true }).length);
    })
    .toBe(0);
  await expect(panel).toHaveAttribute('data-pharos-scrollable', '');
  return panel;
}

/**
 * Where the header starts and the footer ends while they are still in the
 * flow: the header's distance from the panel's top with the panel scrolled to
 * the top, and the footer's distance from its bottom scrolled to the end.
 */
function flowEdges(panel: Locator) {
  return panel.evaluate(function measureFlowEdges(node) {
    const header = node.querySelector('[data-pharos-slot$="-header"]')!;
    const footer = node.querySelector('[data-pharos-slot$="-footer"]')!;
    node.scrollTop = 0;
    const headerTop = header.getBoundingClientRect().top - node.getBoundingClientRect().top;
    node.scrollTop = node.scrollHeight;
    const footerBottom =
      node.getBoundingClientRect().bottom - footer.getBoundingClientRect().bottom;
    node.scrollTop = 0;
    return { headerTop, footerBottom };
  });
}

/**
 * Whether nothing shows past the pinned edges at the panel's current scroll:
 * once the header has reached the top it sits at the panel's very edge and is
 * what the person sees just inside it, across the panel's width; the same for
 * the footer at the bottom. Returns `true`, or what is wrong. The left and
 * right points are where each rounded corner's curve meets the straight edge:
 * nearer the side they would fall outside the panel's curve, where the person
 * sees the backdrop — and where Firefox's hit testing, which follows the
 * curve, finds it.
 */
function edgesFlush(panel: Locator, flow: { headerTop: number; footerBottom: number }) {
  return panel.evaluate(function checkEdges(node, { headerTop, footerBottom }) {
    // Too low to pin them, nothing is pinned: there is no edge to check.
    if (node.hasAttribute('data-pharos-unpinned')) return true;
    const header = node.querySelector('[data-pharos-slot$="-header"]')!;
    const footer = node.querySelector('[data-pharos-slot$="-footer"]')!;
    const box = node.getBoundingClientRect();
    const corner = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
    const side = Math.max(corner, 4);
    const xs = [box.left + side, box.left + box.width / 2, box.right - side];
    const toEnd = node.scrollHeight - node.clientHeight - node.scrollTop;
    function seenAt(x: number, y: number) {
      const seen = document.elementFromPoint(x, y);
      return seen === null ? 'nothing' : `${seen.tagName} «${seen.textContent.slice(0, 30)}»`;
    }
    if (node.scrollTop >= headerTop) {
      const gap = header.getBoundingClientRect().top - box.top;
      if (Math.abs(gap) > 1) return `header pinned ${gap}px from the top edge`;
      for (const x of xs) {
        if (!header.contains(document.elementFromPoint(x, box.top + 1))) {
          return `above the header: ${seenAt(x, box.top + 1)}`;
        }
      }
    }
    if (toEnd >= footerBottom) {
      const gap = box.bottom - footer.getBoundingClientRect().bottom;
      if (Math.abs(gap) > 1) return `footer pinned ${gap}px from the bottom edge`;
      for (const x of xs) {
        if (!footer.contains(document.elementFromPoint(x, box.bottom - 2))) {
          return `below the footer: ${seenAt(x, box.bottom - 2)}`;
        }
      }
    }
    return true;
  }, flow);
}

/**
 * Whether every corner of the control with the focus — just inside it, and
 * inside the curve of a rounded corner — is what the person sees there, when
 * it fits between the pinned header and footer. (A control taller than that
 * space, such as a textarea at 400 % zoom, shows the part that fits:
 * `focusInView` checks it.) Returns `true`, or the corners that are covered
 * and by what.
 */
function focusCornersSeen(page: Page): Promise<true | string> {
  return page.evaluate(function checkCorners() {
    const node = document.activeElement as HTMLElement;
    const box = node.getBoundingClientRect();
    const panel = node.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]')!;
    const header = panel.querySelector('[data-pharos-slot$="-header"]')!;
    const footer = panel.querySelector('[data-pharos-slot$="-footer"]')!;
    const inEdges = header.contains(node) || footer.contains(node);
    const body = footer.getBoundingClientRect().top - header.getBoundingClientRect().bottom;
    const pinned = !panel.hasAttribute('data-pharos-unpinned');
    if (pinned && !inEdges && box.height > body) return true;
    const radius = Math.min(
      parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0,
      box.width / 2,
      box.height / 2,
    );
    const inset = Math.ceil(radius * 0.3) + 1;
    const covered = [
      [box.left + inset, box.top + inset],
      [box.right - inset, box.top + inset],
      [box.left + inset, box.bottom - inset],
      [box.right - inset, box.bottom - inset],
    ].flatMap(function coveredCorner([x, y]) {
      const seen = document.elementFromPoint(x!, y!);
      if (seen !== null && (seen === node || node.contains(seen))) return [];
      const by =
        seen?.closest('[data-pharos-slot]')?.getAttribute('data-pharos-slot') ?? seen?.tagName;
      return [`(${Math.round(x!)}, ${Math.round(y!)}) by ${by}`];
    });
    if (covered.length === 0) return true;
    return `${node.tagName}#${node.id} «${node.textContent}» covered at ${covered.join(', ')}`;
  });
}

/**
 * Presses `key` around the panel; at every control that takes the focus, the
 * control is seen whole and nothing shows past the pinned edges.
 */
async function goAround(
  page: Page,
  panel: Locator,
  flow: { headerTop: number; footerBottom: number },
  key: 'Tab' | 'Shift+Tab',
) {
  const seen = new Set<string>();
  for (let step = 0; step < 30; step += 1) {
    await page.keyboard.press(key);
    // Base UI's focus guards hold the focus for a moment when it wraps.
    await expect.poll(() => focusInView(page)).toBe(true);
    await expect.poll(() => focusCornersSeen(page)).toBe(true);
    await expect.poll(() => edgesFlush(panel, flow)).toBe(true);
    const name = await page.evaluate(function describeFocus() {
      const node = document.activeElement as HTMLElement;
      return `${node.tagName}#${node.id}«${node.textContent}»`;
    });
    if (seen.has(name)) break;
    seen.add(name);
  }
  expect(seen.size).toBeGreaterThan(1);
}

for (const size of LOW_WINDOWS) {
  const sizeName = `${size.width}×${size.height}`;
  test.describe(`In a ${sizeName} window`, () => {
    test.use({ viewport: size });

    for (const layer of LAYERS) {
      const pinned = !layer.unpinnedAt.includes(sizeName);

      test(`${layer.name}, with a label before the header and a note after the footer: nothing shows past the pinned edges`, async ({
        page,
      }) => {
        const panel = await open(page, layer);
        if (!pinned) {
          // Too low to pin them: the whole panel scrolls, as before.
          await expect(panel).toHaveAttribute('data-pharos-unpinned', '');
        } else {
          await expect(panel).not.toHaveAttribute('data-pharos-unpinned');
          const flow = await flowEdges(panel);
          // Halfway down, the title and the action are on top, flush with the edges.
          await panel.evaluate(function scrollHalfway(node) {
            node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
          });
          await expect.poll(() => edgesFlush(panel, flow)).toBe(true);
          expect(await isOnTop(panel.getByRole('heading', { name: layer.name }))).toBe(true);
          expect(await isOnTop(panel.getByRole('button', { name: layer.action }))).toBe(true);
        }

        // The label and the note are reachable, with the panel's padding.
        const label = panel.getByText(layer.label, { exact: true });
        const note = panel.getByText(layer.note);
        await panel.evaluate(function scrollToTop(node) {
          node.scrollTop = 0;
        });
        expect(await isOnTop(label)).toBe(true);
        const panelBox = (await panel.boundingBox())!;
        expect((await label.boundingBox())!.y - panelBox.y).toBeCloseTo(PANEL_PADDING, 0);
        await panel.evaluate(function scrollToEnd(node) {
          node.scrollTop = node.scrollHeight;
        });
        expect(await isOnTop(note)).toBe(true);
        const noteBox = (await note.boundingBox())!;
        expect(panelBox.y + panelBox.height - (noteBox.y + noteBox.height)).toBeCloseTo(
          PANEL_PADDING,
          0,
        );
      });

      test(`${layer.name}, with a label before the header and a note after the footer: the control with the focus is never covered`, async ({
        page,
      }) => {
        const panel = await open(page, layer);
        const flow = await flowEdges(panel);
        // Let Base UI's initial focus settle before pressing Tab.
        await expect
          .poll(() => panel.evaluate((node) => node.contains(document.activeElement)))
          .toBe(true);
        await goAround(page, panel, flow, 'Tab');
        await goAround(page, panel, flow, 'Shift+Tab');
      });
    }
  });
}

// The flows still end where they should: the action works and the toast says so.
test.describe('In a 1038×485 window', () => {
  test.use({ viewport: { width: 1038, height: 485 } });

  test('saving the billing contact from the pinned footer', async ({ page }) => {
    const panel = await open(page, LAYERS[0]!);
    await panel.getByLabel('Email').fill('billing@nimbus.io');
    await panel.getByRole('button', { name: 'Save contact' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByText('Billing contact saved.')).toBeVisible();
  });

  test('sending a problem report from the pinned footer', async ({ page }) => {
    const panel = await open(page, LAYERS[1]!);
    await panel.getByLabel('Summary').fill('The export never arrives');
    await panel.getByRole('button', { name: 'Send report' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByText('Report sent.')).toBeVisible();
  });

  test('deleting every draft from the pinned footer', async ({ page }) => {
    const panel = await open(page, LAYERS[2]!);
    await panel.getByRole('button', { name: 'Delete drafts' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByText('Drafts deleted.')).toBeVisible();
  });
});
