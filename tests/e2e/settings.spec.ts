import { expect, test } from '@playwright/test';
import { gotoRoute } from './helpers.ts';

test.describe('settings and preferences', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('switches themes and updates the document tokens', async ({ page }) => {
    await gotoRoute(page, '#/settings');
    const html = page.locator('html');

    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /^Light/ }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--tj-canvas').trim(),
        ),
      )
      .toBe('#f7f7f3');

    await page.getByRole('button', { name: /^Dark/ }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--tj-canvas').trim(),
        ),
      )
      .toBe('#0b0d12');
  });

  test('toggles compact density and reduced motion', async ({ page }) => {
    await gotoRoute(page, '#/settings');
    const compact = page.getByRole('switch', { name: /Compact conversation list/ });
    const reduced = page.getByRole('switch', { name: /Reduce motion/ });

    await expect(compact).toHaveAttribute('aria-checked', 'false');
    await compact.click();
    await expect(compact).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');

    await expect(reduced).toHaveAttribute('aria-checked', 'false');
    await reduced.click();
    await expect(reduced).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');

    await page.locator('aside').getByTitle('Shape the AI ATLAS launch narrative').click();
    const messageAnimation = await page
      .locator('.tj-message')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(messageAnimation).toBe('none');
  });

  test('resets renamed sample data', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Shape the AI ATLAS launch narrative' }).click();
    const titleInput = page.getByRole('textbox', { name: 'Conversation title' });
    await titleInput.fill('Temporary rename');
    await titleInput.press('Enter');
    await expect(main.locator('h1')).toHaveText('Temporary rename');

    await page.locator('aside').getByRole('button', { name: 'Open settings' }).click();
    await page.getByRole('button', { name: 'Reset sample data' }).click();
    await expect(page).toHaveURL(/#\/chat$/);
    await expect(page.locator('aside').getByTitle('Shape the AI ATLAS launch narrative')).toBeVisible();
  });
});
