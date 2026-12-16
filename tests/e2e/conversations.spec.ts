import { expect, test } from '@playwright/test';
import { gotoRoute } from './helpers.ts';

test.describe('conversation lifecycle', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('renames, archives, restores, and deletes a conversation', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-pricing');
    const main = page.getByRole('main');
    const sidebar = page.locator('aside');

    await main.getByRole('button', { name: 'Pricing page critique' }).click();
    const titleInput = page.getByRole('textbox', { name: 'Conversation title' });
    await titleInput.fill('Renamed pricing critique');
    await titleInput.press('Enter');
    await expect(
      page.getByRole('status').filter({ hasText: 'Sample conversation renamed.' }),
    ).toBeVisible();
    await expect(main.locator('h1')).toHaveText('Renamed pricing critique');

    await main.getByRole('button', { name: 'Conversation actions' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page).toHaveURL(/#\/chat$/);
    await expect(sidebar.getByTitle('Renamed pricing critique')).toHaveCount(0);
    await expect(
      page.getByRole('status').filter({ hasText: 'Sample conversation archived.' }),
    ).toBeVisible();

    await sidebar.getByRole('button', { name: /Show archived/ }).click();
    const archivedRow = sidebar.getByTitle('Renamed pricing critique');
    await expect(archivedRow).toBeVisible();

    await sidebar
      .getByRole('button', { name: 'Actions for Renamed pricing critique' })
      .click();
    await page.getByRole('menuitem', { name: 'Restore' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Sample conversation restored.' }),
    ).toBeVisible();
    await expect(sidebar.getByTitle('Renamed pricing critique')).toBeVisible();

    await sidebar
      .getByRole('button', { name: 'Actions for Renamed pricing critique' })
      .click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete this sample conversation?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Delete sample' }).click();

    await expect(sidebar.getByTitle('Renamed pricing critique')).toHaveCount(0);
    await expect(
      page.getByRole('status').filter({ hasText: 'Sample conversation deleted.' }),
    ).toBeVisible();
  });

  test('archives from the conversation header and restores from the archived row', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-research');
    const main = page.getByRole('main');
    const sidebar = page.locator('aside');

    await main.getByRole('button', { name: 'Conversation actions' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page).toHaveURL(/#\/chat$/);

    await sidebar.getByRole('button', { name: /Show archived/ }).click();
    await sidebar
      .getByRole('button', { name: 'Actions for Research: open-weight model hosting' })
      .click();
    await expect(page.getByRole('menuitem', { name: 'Restore' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Restore' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Sample conversation restored.' }),
    ).toBeVisible();
  });
});
