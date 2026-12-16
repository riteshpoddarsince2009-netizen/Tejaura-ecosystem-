import { expect, test } from '@playwright/test';
import {
  MISSING_ROUTES,
  ROUTES,
  expectRouteHeading,
  gotoAndExpect,
  gotoRoute,
  trackConsoleErrors,
} from './helpers.ts';

test.describe('application routes', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  for (const route of ROUTES) {
    test(`renders ${route.name}`, async ({ page }) => {
      const consoleErrors = trackConsoleErrors(page);
      await gotoAndExpect(page, route);
      await expect(page.getByRole('main')).toHaveAttribute('aria-label', 'Main content');
      expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
    });
  }

  for (const route of MISSING_ROUTES) {
    test(`renders ${route.name} without a dead end`, async ({ page }) => {
      const consoleErrors = trackConsoleErrors(page);
      await gotoAndExpect(page, route);
      await page.getByRole('main').getByRole('button').first().click();
      await expectRouteHeading(page, route.backHeading);
      expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
    });
  }

  test('uses one main landmark, one h1, and labelled navigation regions', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    await expectRouteHeading(page, 'Shape the AI ATLAS launch narrative');
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.getByRole('complementary', { name: 'Conversation history' })).toBeVisible();
    await expect(page.getByRole('banner')).toBeVisible();
  });

  test('unknown top-level route falls back to the new-chat view', async ({ page }) => {
    await gotoRoute(page, '#/does-not-exist');
    await expectRouteHeading(page, 'What should we work on?');
    await expect(page.getByRole('textbox', { name: 'Message composer' })).toBeVisible();
  });
});
