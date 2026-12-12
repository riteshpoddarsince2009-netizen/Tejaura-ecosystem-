import { expect, test } from '@playwright/test';
import {
  ROUTES,
  expectComposerVisible,
  expectNoOverflow,
  expectTouchTargets,
  gotoAndExpect,
  gotoRoute,
  openDeleteDialog,
  openMobileDrawer,
} from './helpers.ts';

const WIDTHS = [320, 375, 430, 768, 1024, 1440];
const TOUCH_WIDTHS = [320, 375, 430];

test.describe('responsive layout', () => {
  for (const width of WIDTHS) {
    test(`routes fit and the composer stays visible at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });

      for (const route of ROUTES) {
        await gotoAndExpect(page, route);
        await expectNoOverflow(page);
        if (route.hash.startsWith('#/chat')) {
          await expectComposerVisible(page);
        }
      }
    });
  }

  for (const width of TOUCH_WIDTHS) {
    test(`primary controls meet 44px touch targets at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of [
        '#/chat/conv-atlas',
        '#/chat',
        '#/projects',
        '#/projects/proj-atlas',
        '#/agents',
        '#/approvals',
        '#/settings',
        '#/vault',
      ]) {
        await gotoRoute(page, route);
        await expectTouchTargets(page);
      }
    });
  }

  test('navigation adapts between mobile drawer and desktop rail', async ({ page }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await gotoRoute(page, '#/chat/conv-atlas');

      const drawerTrigger = page.getByRole('button', { name: 'Open conversation history' });
      const sidebar = page.locator('aside');
      if (width < 1024) {
        await expect(drawerTrigger).toBeVisible();
        await expect(sidebar).toBeHidden();
      } else {
        await expect(drawerTrigger).toBeHidden();
        await expect(sidebar).toBeVisible();
      }

      await expect(page.getByRole('banner').getByRole('button', { name: 'Project History' })).toBeVisible();
      await expect(page.getByRole('banner').getByRole('button', { name: /AI & Agents/ })).toBeVisible();
    }
  });

  for (const width of TOUCH_WIDTHS) {
    test(`delete dialog is usable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoRoute(page, '#/chat/conv-atlas');
      const dialog = await openDeleteDialog(page);
      const box = await dialog.boundingBox();
      const viewport = page.viewportSize();
      expect(box).not.toBeNull();
      expect(viewport).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);
      expect(box!.y).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1);
      await expectTouchTargets(page);
      await dialog.getByRole('button', { name: 'Cancel' }).click();
    });
  }

  for (const width of TOUCH_WIDTHS) {
    test(`history drawer is usable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoRoute(page, '#/chat/conv-atlas');
      const drawer = await openMobileDrawer(page);
      const box = await drawer.locator('div').first().boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeLessThanOrEqual(width * 0.88 + 1);
      expect(box!.height).toBeLessThanOrEqual(900 + 1);
      await expectTouchTargets(page);
      await page.keyboard.press('Escape');
      await expect(drawer).toHaveCount(0);
    });
  }
});
