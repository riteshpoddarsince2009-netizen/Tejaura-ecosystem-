import { expect, test } from '@playwright/test';
import { gotoRoute, openDeleteDialog } from './helpers.ts';

test.describe('menus, dialogs, and drawers', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('account menu supports arrows, Escape, and focus return', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    const trigger = page.getByRole('button', { name: 'Open account menu' });

    await trigger.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Use light theme' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('conversation and agent menus use the shared keyboard model', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    const actions = page.getByRole('button', { name: 'Conversation actions' });

    await actions.click();
    await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(actions).toBeFocused();

    const agentTrigger = page.getByRole('button', { name: /Choose a sample agent/ });
    await agentTrigger.click();
    await expect(page.getByRole('menuitem', { name: 'Auto agent' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'CEO Strategy' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(agentTrigger).toBeFocused();
  });

  test('non-destructive dialog traps focus, closes on Escape, and restores focus', async ({ page }) => {
    await gotoRoute(page, '#/approvals');
    const trigger = page.getByRole('main').getByRole('button', { name: 'Open sample' }).first();
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Publish a sample project note' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(dialog.getByText('This is a static prototype detail.')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('destructive dialog stays open on Escape and restores focus after Cancel', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    const trigger = page.getByRole('button', { name: 'Conversation actions' });
    const dialog = await openDeleteDialog(page);

    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Delete sample' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Delete sample' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('mobile history drawer traps focus, marks the background inert, and closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await gotoRoute(page, '#/chat/conv-atlas');
    const trigger = page.getByRole('button', { name: 'Open conversation history' });
    await trigger.click();

    const drawer = page.getByRole('dialog', { name: 'Conversation history' });
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute('aria-modal', 'true');
    await expect(
      drawer.getByRole('button', { name: 'Close conversation history' }),
    ).toBeFocused();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const appSurface = document.querySelector('main')?.parentElement;
          return {
            inert: Boolean(appSurface?.hasAttribute('inert')),
            hidden: appSurface?.getAttribute('aria-hidden'),
          };
        }),
      )
      .toEqual({ inert: true, hidden: 'true' });

    const box = await drawer.locator('div').first().boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(375 * 0.88 + 1);

    await page.keyboard.press('Shift+Tab');
    const focusInside = await page.evaluate(
      () => document.activeElement?.closest('[role="dialog"]') !== null,
    );
    expect(focusInside).toBe(true);

    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
});
