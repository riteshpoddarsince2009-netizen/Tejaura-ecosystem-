import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const APP = '/forge-app.html';

const ROUTES = [
  { hash: '#chats', heading: 'Chats' },
  { hash: '#projects', heading: 'Projects' },
  { hash: '#modules', heading: 'Modules & Agents' },
  { hash: '#scheduling', heading: 'Schedules & Operations' },
  { hash: '#command', heading: 'Shape the AI ATLAS launch narrative' },
  { hash: '#project', heading: 'AI ATLAS' },
  { hash: '#research', heading: 'Research' },
  { hash: '#studio', heading: 'Design Studio' },
  { hash: '#agents', heading: 'Agent Control' },
  { hash: '#settings', heading: 'Settings & Connections' },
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

    await page.locator('.tj-rail-item', { hasText: 'Chats' }).click();
    await expect(page.locator('main h1')).toHaveText('Chats');

    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'Command index' }).getByRole('button', { name: /Work \(legacy\)/ }).click();
    await expect(page.locator('main h1')).toHaveText('Shape the AI ATLAS launch narrative');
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

  test('Projects opens a project workspace with progressive sections', async ({ page }) => {
    await open(page, '#projects');
    await page.locator('.tj-project-row').first().click();
    await expect(page.locator('main h1')).toHaveText('AI ATLAS');

    await page.getByRole('tab', { name: 'Build & preview' }).click();
    await expect(page.getByText('Live visual construction')).toBeVisible();
    await expect(page.locator('.tj-preview').first()).toBeVisible();

    await page.getByRole('button', { name: 'Mobile', exact: true }).click();
    await expect(page.locator('.tj-preview-mobile').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Work', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Project chat' })).toBeVisible();
  });

  test('Chats turns a prompt into a local plan and opens the canvas', async ({ page }) => {
    await open(page, '#chats');
    await page.getByRole('button', { name: 'New conversation' }).click();
    await page.locator('.tj-prompt-button').filter({ hasText: 'Design the AI ATLAS homepage' }).click();
    await expect(page.getByText('Open live canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Open live canvas' }).click();
    await expect(page.locator('main h1')).toHaveText('Design Studio');
  });

  test('Design Studio applies a local visual instruction and switches viewport', async ({ page }) => {
    await open(page, '#studio');
    await page.getByLabel('Design instruction').fill('Make the navigation simpler');
    await page.getByRole('button', { name: 'Apply locally' }).click();
    await expect(page.getByText(/Navigation simplified to a minimal menu/)).toBeVisible();
    await expect(page.locator('.tj-preview-nav-minimal').first()).toBeVisible();

    await page.getByRole('button', { name: 'Mobile', exact: true }).click();
    await expect(page.locator('.tj-preview-mobile').first()).toBeVisible();
  });

  test('Module Center distinguishes installed from operational and records local actions', async ({ page }) => {
    await open(page, '#modules');
    await expect(page.locator('.tj-module-detail .tj-module-state')).toHaveText('Installed');
    await expect(page.getByText(/Downloaded or installed does not mean operational/)).toBeVisible();

    await page.getByRole('button', { name: 'Run capability test' }).click();
    await expect(page.locator('.tj-module-detail .tj-module-state')).toHaveText('Tested');
    await expect(page.getByText(/Capability test completed/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Enable for project' }).click();
    await expect(page.locator('.tj-module-detail .tj-module-state')).toHaveText('Enabled');
  });

  test('Scheduling prepares a local schedule draft without claiming a run', async ({ page }) => {
    await open(page, '#scheduling');
    await page.getByLabel('Schedule instruction').fill('Create a weekly SEO audit for the TEJAURA Website every Monday at 9am');
    await page.getByRole('button', { name: 'Prepare local draft' }).click();
    await expect(page.getByText(/Draft created for TEJAURA Website/)).toBeVisible();
    await expect(page.locator('.tj-schedule-row').first()).toContainText('Weekly SEO audit');
    await expect(page.getByText('Not run yet').first()).toBeVisible();
  });

  test('Projects creates a local draft and opens its workspace', async ({ page }) => {
    await open(page, '#projects');
    await page.getByRole('button', { name: 'New project' }).click();
    await expect(page.getByRole('dialog', { name: 'Create a project' })).toBeVisible();
    await page.getByLabel('Project name').fill('Harbour Notes');
    await page.getByLabel('Project type').selectOption('Business');
    await page.getByLabel('What is this project for?').fill('A quiet publishing project for coastal field notes.');
    await page.getByRole('button', { name: 'Create project', exact: true }).click();
    await expect(page.locator('main h1')).toHaveText('Harbour Notes');
    await expect(page.getByText('Local draft project created')).toBeVisible();
    await expect(page.getByText('Define the first outcome').first()).toBeVisible();
  });

  test('Project workspace provides a scoped local chat', async ({ page }) => {
    await open(page, '#project');
    await page.getByRole('tab', { name: 'Work', exact: true }).click();
    await page.getByLabel('Project chat message').fill('What should we do next?');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText(/I have the AI ATLAS context/)).toBeVisible();
  });

  test('Studio returns to the project workspace', async ({ page }) => {
    await open(page, '#studio');
    await page.getByRole('button', { name: 'Back to project' }).click();
    await expect(page.locator('main h1')).toHaveText('AI ATLAS');
  });

  test('Schedules filters by operation category', async ({ page }) => {
    await open(page, '#scheduling');
    await page.getByLabel('Filter by category').selectOption('SEO');
    await expect(page.locator('.tj-schedule-row')).toHaveCount(1);
    await expect(page.locator('.tj-schedule-row').first()).toContainText('Weekly SEO audit');
  });

  test('Modules shows installed agents and their authority', async ({ page }) => {
    await open(page, '#modules');
    await page.getByRole('button', { name: 'Installed agents' }).click();
    await expect(page.getByRole('heading', { name: 'Strategy Lead' }).first()).toBeVisible();
    await page.locator('.tj-module-row').filter({ hasText: 'Strategy Lead' }).click();
    await expect(page.getByText('Permitted actions')).toBeVisible();
    await expect(page.getByText('Owner approval remains the L4 gate.')).toBeVisible();
  });

  test('Settings & Connections exposes the connections boundary', async ({ page }) => {
    await open(page, '#settings');
    await expect(page.getByText('AI Connections').first()).toBeVisible();
    await page.getByRole('button', { name: 'Open AI Connections' }).click();
    await expect(page.locator('main h1')).toHaveText('AI Connections');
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

  test('mobile new workspaces have no overflow and pass axe', async ({ page }) => {
    for (const hash of ['#chats', '#projects', '#project', '#modules', '#scheduling', '#studio', '#settings']) {
      await open(page, hash);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, hash).toBeLessThanOrEqual(390);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations, `${hash}\n${JSON.stringify(results.violations, null, 2)}`).toEqual([]);
    }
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
