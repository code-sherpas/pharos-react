import { expect, type Locator, type Page } from '@playwright/test';

/** Sign in and land on the Dashboard — the entry point for shell/page specs. */
export async function signIn(page: Page, email = 'ada@nimbus.io') {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
}

/**
 * Goes to Settings and waits until its Billing section is no longer loading,
 * as a person waits for a page to stop moving before pressing what lies
 * below. Billing shows «Loading billing…» until the demo backend answers, a
 * second later, and what replaces it moves everything below it — Export
 * workspace, Leave Nimbus, … A press that came just then was released over
 * the page, so the click opened nothing.
 */
export async function openSettingsOnceLoaded(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const billing = page.getByRole('region', { name: 'Billing', exact: true });
  await expect(billing).toBeVisible();
  await expect(billing.getByText('Loading billing…')).toHaveCount(0);
}

/**
 * The z-index layer an element paints on: that of its outermost ancestor
 * that sets one (a Select's list takes it from its positioner). A z-index
 * inside a layer only orders what that layer holds — a full-screen Dialog's
 * pinned header (1) is on the modal layer with its panel.
 */
export function layerOf(locator: Locator): Promise<number> {
  return locator.evaluate(function readLayer(element) {
    let layer = 0;
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      const zIndex = getComputedStyle(node).zIndex;
      if (zIndex !== 'auto') layer = Number(zIndex);
    }
    return layer;
  });
}

/**
 * The layer of what covers the page at its top-left corner, outside `panel`:
 * the backdrop, when there is one. Where the panel fills the screen (a phone)
 * the panel is what shows at the corner, and the backdrop lies under it.
 */
export function layerOverThePageAtTheCorner(panel: Locator): Promise<number> {
  return panel.evaluate(function readCoverLayer(panelNode) {
    const cover = document.elementsFromPoint(1, 1).find(function outsideThePanel(node) {
      return !panelNode.contains(node);
    });
    let layer = 0;
    for (let node: Element | null = cover ?? null; node !== null; node = node.parentElement) {
      const zIndex = getComputedStyle(node).zIndex;
      if (zIndex !== 'auto') layer = Number(zIndex);
    }
    return layer;
  });
}

/** Makes the demo backend wait for {@link answerRequests} instead of a timer. */
export async function holdRequests(page: Page) {
  await page.addInitScript(function holdDemoRequests() {
    (window as Window & { demoRequests?: unknown }).demoRequests = { held: true, waiting: [] };
  });
}

/** Answers every request the demo backend is holding. */
export async function answerRequests(page: Page) {
  await page.evaluate(function answerHeldRequests() {
    const held = (window as Window & { demoRequests?: { waiting: (() => void)[] } }).demoRequests;
    held?.waiting.splice(0).forEach(function answer(respond) {
      respond();
    });
  });
}

/**
 * Waits for an inline SidePanel's growth to start and then to end. It grows
 * from its first frame and what it holds slides in with it; those first
 * frames can stand still, so Playwright can find a control still there,
 * press it and release it where it slid from: click inside only once grown.
 */
export async function untilGrown(panel: Locator) {
  await expect(panel).toBeVisible();
  await expect(panel).not.toHaveAttribute('data-starting-style');
  await panel.evaluate(function waitForGrowth(node) {
    return Promise.all(node.getAnimations().map((animation) => animation.finished));
  });
}
