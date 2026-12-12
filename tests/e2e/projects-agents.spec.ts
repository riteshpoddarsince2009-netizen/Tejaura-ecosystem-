import { expect, test } from '@playwright/test';
import { expectRouteHeading, gotoRoute } from './helpers.ts';

test.describe('project history and agents', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('filters projects and navigates to a project detail', async ({ page }) => {
    await gotoRoute(page, '#/projects');
    const main = page.getByRole('main');
    const rows = main.locator('ul > li');
    const search = page.getByRole('searchbox', { name: 'Search projects' });

    await expect(rows).toHaveCount(4);
    await search.fill('vault');
    await expect(rows).toHaveCount(1);
    await expect(main.getByText('TEJAURA Model Vault', { exact: true })).toBeVisible();
    await expect(main.getByText('AI ATLAS', { exact: true })).toHaveCount(0);

    await search.fill('');
    await page.getByLabel('Filter projects by type').selectOption('Website');
    await expect(rows).toHaveCount(1);
    await expect(main.getByText('tejaura.com', { exact: true })).toBeVisible();

    await page.getByLabel('Filter projects by status').selectOption('Draft');
    await expect(rows).toHaveCount(0);
    await expect(main.getByText('No matching projects')).toBeVisible();

    await page.getByLabel('Filter projects by type').selectOption('All types');
    await expect(rows).toHaveCount(1);
    await expect(main.getByText('Future TEJAURA product', { exact: true })).toBeVisible();

    await page.getByLabel('Filter projects by status').selectOption('All statuses');
    await expect(rows).toHaveCount(4);

    await main.getByRole('button', { name: /AI ATLAS/ }).click();
    await expectRouteHeading(page, 'AI ATLAS');
    await expect(page).toHaveURL(/#\/projects\/proj-atlas$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Evidence' })).toBeVisible();

    await main.getByRole('button', { name: /Project History/ }).first().click();
    await expectRouteHeading(page, 'Project History');
    await expect(page).toHaveURL(/#\/projects$/);
  });

  test('filters agents, opens an agent detail, and switches tabs with the keyboard', async ({ page }) => {
    await gotoRoute(page, '#/agents');
    const main = page.getByRole('main');
    const rows = main.locator('ul').last().locator('> li');

    await expect(rows).toHaveCount(6);
    const engineering = main.getByRole('button', { name: 'Engineering', exact: true });
    await engineering.click();
    await expect(engineering).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Engineering');

    await main.getByRole('button', { name: 'All', exact: true }).click();
    await expect(rows).toHaveCount(6);

    await main.getByRole('button', { name: /CEO Strategy/ }).click();
    await expectRouteHeading(page, 'CEO Strategy');
    await expect(page).toHaveURL(/#\/agents\/agent-ceo$/);
    await main.getByRole('button', { name: /AI & Agents/ }).first().click();
    await expectRouteHeading(page, 'AI & Agents');

    const agentsTab = page.getByRole('tab', { name: 'Agents' });
    const modelsTab = page.getByRole('tab', { name: 'Models' });
    await agentsTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(modelsTab).toBeFocused();
    await expect(modelsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/#\/agents\?tab=models$/);
    await expect(page.getByRole('tabpanel')).toContainText('Models are runtime categories');

    await page.keyboard.press('Home');
    await expect(agentsTab).toBeFocused();
    await expect(agentsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/#\/agents$/);
  });

  test('opens the Models tab directly from a deep link', async ({ page }) => {
    await gotoRoute(page, '#/agents?tab=models');
    await expectRouteHeading(page, 'AI & Agents');
    await expect(page.getByRole('tab', { name: 'Models' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Models');
  });
});
