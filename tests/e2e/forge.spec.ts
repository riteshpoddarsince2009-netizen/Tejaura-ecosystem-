import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const APP = '/forge-app.html';

const ROUTES = [
  { hash: '#command', heading: 'Shape the AI ATLAS launch narrative' },
  { hash: '#project', heading: 'AI ATLAS' },
  { hash: '#research', heading: 'Research' },
  { hash: '#studio', heading: 'Design Studio' },
  { hash: '#agents', heading: 'Agent Control' },
  { hash: '#settings', heading: 'Settings & Security' },
  { hash: '#connections', heading: 'AI Connections' },
  { hash: '#operations', heading: 'Operations Control' },
];

async function open(page: import('@playwright/test').Page, hash = '#command') {
  await page.goto(`${APP}${hash}`, { waitUntil: 'networkidle' });
  await expect(page.locator('main h1')).toHaveCount(1);
}

test.describe('Phase 2.5A forge app', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  for (const route of ROUTES) {
    test(`renders ${route.hash} with one h1`, async ({ page }) => {
      await open(page, route.hash);
      await expect(page.locator('main h1')).toHaveText(route.heading);
    });
  }

  test('has no horizontal overflow or backend requests', async ({ page }) => {
    const backendRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/')) backendRequests.push(request.url());
    });

    await open(page);
    const result = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      mainOverflow: (() => {
        const main = document.querySelector('main');
        return main ? main.scrollWidth > main.clientWidth + 1 : false;
      })(),
    }));

    expect(result.scrollWidth).toBeLessThanOrEqual(result.viewport + 1);
    expect(result.mainOverflow).toBe(false);
    expect(backendRequests).toEqual([]);
  });

  test('command palette, evidence sheet, approvals, and theme work', async ({ page }) => {
    await open(page);

    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command index' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Command index' }).getByRole('button', { name: /Research/ }).click();
    await expect(page.locator('main h1')).toHaveText('Research');

    await page.getByRole('button', { name: /Open evidence: Product brief/ }).click();
    await expect(page.getByRole('dialog', { name: /Product brief/ })).toBeVisible();
    await page.getByRole('button', { name: 'Close evidence detail' }).last().click();

    await page.locator('.tj-rail-item', { hasText: 'Work' }).click();
    await page.getByRole('button', { name: 'Open approval' }).click();
    await expect(page.getByRole('dialog', { name: 'Approvals' })).toBeVisible();
    await page.getByRole('button', { name: 'Approve sample' }).first().click();
    await expect(page.getByRole('status')).toContainText('Sample only');
    await page.getByRole('button', { name: 'Close approvals' }).last().click();

    await page.getByRole('button', { name: /Switch to dark theme/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('AI Connections switches views and keeps the sample boundary', async ({ page }) => {
    await open(page, '#connections');

    await page.getByRole('tab', { name: /Model registry/ }).click();
    await expect(page.getByText('Llama 3.3 70B Versatile')).toBeVisible();
    await expect(page.getByText('Owner-provided').first()).toBeVisible();

    await page.getByRole('tab', { name: /Secret Vault/ }).click();
    await expect(page.getByText('GROQ_API_KEY')).toBeVisible();
    await expect(page.getByText(/Metadata only/).first()).toBeVisible();

    await page.getByRole('tab', { name: /Routing preview/ }).click();
    await page.getByRole('button', { name: 'Preview decision' }).click();
    await expect(page.getByText('Preview only. Routing is not operational.')).toBeVisible();

    await page.getByRole('tab', { name: /Connections/ }).click();
    await page.getByRole('button', { name: 'Add connection' }).click();
    await expect(page.getByRole('dialog', { name: 'Add connection' })).toBeVisible();
    await page.getByRole('button', { name: 'Save and validate' }).click();
    await expect(page.getByRole('status')).toContainText('Sample only');
  });

  test('Operations switches product and team workspaces without losing the sample boundary', async ({ page }) => {
    await open(page, '#operations');

    await expect(page.getByText('Product portfolio')).toBeVisible();
    await page.getByRole('tab', { name: /Product Operations/ }).click();
    await expect(page.getByRole('heading', { name: 'AI ATLAS', level: 2 })).toBeVisible();

    await page.getByRole('group', { name: 'Select product' }).getByRole('button', { name: /TEJAURA Launcher/ }).click();
    await expect(page.getByRole('heading', { name: 'TEJAURA Launcher', level: 2 })).toBeVisible();
    await expect(page.getByText('Windows ARM crash in native bridge')).toBeVisible();

    await page.getByRole('tab', { name: /Team Workspace/ }).click();
    await expect(page.getByRole('heading', { name: 'AI ATLAS Operations Team', level: 2 })).toBeVisible();
    await page.getByRole('group', { name: 'Select team' }).getByRole('button', { name: /TEJAURA Launcher Operations Team/ }).click();
    await expect(page.getByRole('heading', { name: 'TEJAURA Launcher Operations Team', level: 2 })).toBeVisible();
    await expect(page.getByText('Owner approval remains required for production and cross-product changes')).toBeVisible();
  });

  test('axe WCAG 2.2 AA scan passes on every route', async ({ page }) => {
    for (const route of ROUTES) {
      await open(page, route.hash);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations, `${route.hash}\n${JSON.stringify(results.violations, null, 2)}`).toEqual([]);
    }
  });

  test('construction workbench shows live preview and all six open findings', async ({ page }) => {
    await page.goto('/forge.html', { waitUntil: 'networkidle' });
    await expect(page.locator('iframe')).toBeVisible();
    await expect(page.locator('.wb-audit-row')).toHaveCount(6);
    await expect(page.locator('.wb-preview-title')).toContainText('Live product preview');
    await expect(page.locator('iframe')).toHaveAttribute('src', /forge-app\.html/);
  });
});

test.describe('Phase 2.5A mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('mobile shell has no overflow and opens context', async ({ page }) => {
    await open(page);
    const result = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(result.scrollWidth).toBeLessThanOrEqual(result.viewport + 1);
    await expect(page.locator('.tj-mobile-bar')).toBeVisible();

    await page.getByRole('button', { name: 'Open workspace context' }).click();
    await expect(page.locator('.tj-context.is-open')).toBeVisible();
    await page.getByRole('button', { name: 'Close context' }).first().click();
    await expect(page.locator('.tj-context.is-open')).toHaveCount(0);
  });

  test('mobile AI Connections has no overflow and passes axe', async ({ page }) => {
    await open(page, '#connections');
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(390);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  test('mobile Operations has no overflow and passes axe', async ({ page }) => {
    await open(page, '#operations');
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(390);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  test('mobile axe scan passes', async ({ page }) => {
    await open(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  test('mobile construction workbench has no overflow and passes axe', async ({ page }) => {
    await page.goto('/forge.html', { waitUntil: 'networkidle' });
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(390);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
});
