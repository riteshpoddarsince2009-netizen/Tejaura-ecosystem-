import { expect, test } from '@playwright/test';
import { expectFocusRing, gotoRoute } from './helpers.ts';

test.describe('keyboard navigation and focus management', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('skip link is the first Tab stop, visible on focus, and targets main', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expectFocusRing(page);

    await page.keyboard.press('Enter');
    await expect(page.locator('#prototype-main')).toBeFocused();
  });

  test('Tab focus is visible on shell controls', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    await expectFocusRing(page);

    await page.keyboard.press('Tab');
    await expect(page.locator('aside').getByRole('button', { name: /TEJAURA/ })).toBeFocused();
    await expectFocusRing(page);

    await page.keyboard.press('Tab');
    await expect(page.locator('aside').getByRole('button', { name: 'New chat' })).toBeFocused();
    await expectFocusRing(page);
  });

  test('route changes focus main, then the composer for a conversation', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');

    await page.getByRole('banner').getByRole('button', { name: 'Project History' }).click();
    await expect(page.locator('#prototype-main')).toBeFocused();

    await page.locator('aside').getByTitle('Shape the AI ATLAS launch narrative').click();
    await expect(page.getByRole('textbox', { name: 'Message composer' })).toBeFocused();
  });

  test('Ctrl+K moves focus to conversation search', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('searchbox', { name: 'Search conversations' })).toBeFocused();
  });
});
