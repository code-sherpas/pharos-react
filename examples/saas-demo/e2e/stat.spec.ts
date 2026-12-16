import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { signIn } from './helpers';

// The Dashboard's figures are Pharos Stats: each figure large with what it
// counts under it, a StatGroup of open tasks named by its card's title, and the
// team's size as a Stat that leads to the team. Checked as a screen reader
// reads them, by mouse and keyboard, with axe, and on a 320px phone.

function fontSizeOf(element: Element): number {
  return parseFloat(getComputedStyle(element).fontSize);
}

function sidewaysOverflowOf(element: Element): number {
  return element.scrollWidth - element.clientWidth;
}

function pageSidewaysOverflow(): number {
  return document.documentElement.scrollWidth - document.documentElement.clientWidth;
}

function card(page: Page, title: string) {
  const cardTitle = page
    .locator('[data-pharos-slot="card-title"]')
    .getByText(title, { exact: true });
  return page.locator('[data-pharos-slot="card-header"]', { has: cardTitle }).locator('..');
}

test.describe('Stat on the Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('each figure reads with what it counts, figure first', async ({ page }) => {
    const projects = card(page, 'Projects').locator('[data-pharos-slot="stat"]');
    await expect(projects).toHaveText('3 active this quarter');
    // The figure stands out: larger than what it counts, in tabular digits.
    const value = projects.locator('[data-pharos-slot="stat-value"]');
    const label = projects.locator('[data-pharos-slot="stat-label"]');
    const [valueSize, labelSize] = await Promise.all([
      value.evaluate(fontSizeOf),
      label.evaluate(fontSizeOf),
    ]);
    expect(valueSize).toBeGreaterThan(labelSize);
    await expect(value).toHaveCSS('font-variant-numeric', 'tabular-nums');
  });

  test('the figures of one question are a list named by it', async ({ page }) => {
    await expect(card(page, 'Open tasks')).toMatchAriaSnapshot(`
      - list "Open tasks":
        - listitem: 12 open
        - listitem: 4 due this week
    `);
  });

  test('the team’s size leads to the team, by mouse', async ({ page }) => {
    await page.getByRole('link', { name: /^\d+ members$/ }).click();
    await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeFocused();
  });

  test('the team’s size leads to the team, by keyboard', async ({ page }) => {
    const link = page.getByRole('link', { name: /^\d+ members$/ });
    // Focused as Tab would leave it (Safari's Tab skips links by default).
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeFocused();
  });

  test('has no axe violations', async ({ page }) => {
    const results = await new AxeBuilder({ page }).include('.card-grid').analyze();
    expect(results.violations).toEqual([]);
  });

  test.describe('on a 320px phone', () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test('every figure fits its card', async ({ page }) => {
      const stats = page.locator('[data-pharos-slot="stat"]');
      await expect(stats).toHaveCount(4);
      for (const stat of await stats.all()) {
        expect(await stat.evaluate(sidewaysOverflowOf)).toBe(0);
      }
      expect(await page.evaluate(pageSidewaysOverflow)).toBe(0);
    });
  });
});
