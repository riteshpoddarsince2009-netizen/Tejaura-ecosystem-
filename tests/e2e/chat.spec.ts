import { expect, test } from '@playwright/test';
import { gotoRoute } from './helpers.ts';

const SAMPLE_RESPONSE = /Sample response — no model is connected/;

test.describe('chat and composer', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('creates a conversation and returns the fixed local response', async ({ page }) => {
    await gotoRoute(page, '#/chat');
    const composer = page.getByRole('textbox', { name: 'Message composer' });

    await composer.fill('Create a sample launch plan');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page).toHaveURL(/#\/chat\/conv-local-\d+/);
    await expect(page.getByRole('article', { name: 'Your message' })).toContainText(
      'Create a sample launch plan',
    );
    await expect(page.getByRole('button', { name: 'Stop sample response' })).toBeVisible();
    await expect(composer).toHaveValue('');
    await expect(page.getByText(SAMPLE_RESPONSE)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();
  });

  test('stops the active sample response', async ({ page }) => {
    await gotoRoute(page, '#/chat');
    const composer = page.getByRole('textbox', { name: 'Message composer' });

    await composer.fill('Stop this sample response');
    await page.getByRole('button', { name: 'Send message' }).click();
    const stop = page.getByRole('button', { name: 'Stop sample response' });
    await expect(stop).toBeVisible();
    await stop.click();

    await expect(page.getByRole('status').filter({ hasText: 'Sample response stopped.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();
    await page.waitForTimeout(900);
    await expect(page.getByText(SAMPLE_RESPONSE)).toHaveCount(0);
  });

  test('preserves the new-chat draft and per-conversation drafts', async ({ page }) => {
    await gotoRoute(page, '#/chat');
    const composer = page.getByRole('textbox', { name: 'Message composer' });
    const sidebar = page.locator('aside');

    await composer.fill('Unsaved new-chat draft');
    await sidebar.getByRole('button', { name: 'New chat' }).click();
    await expect(composer).toHaveValue('Unsaved new-chat draft');

    await sidebar.getByTitle('Shape the AI ATLAS launch narrative').click();
    await composer.fill('Atlas draft');
    await sidebar.getByTitle('Model Vault onboarding flow').click();
    await composer.fill('Vault draft');
    await sidebar.getByTitle('Shape the AI ATLAS launch narrative').click();
    await expect(composer).toHaveValue('Atlas draft');

    await sidebar.getByRole('button', { name: 'New chat' }).click();
    await expect(composer).toHaveValue('Unsaved new-chat draft');
  });

  test('keeps two simultaneous conversations independent', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    const composer = page.getByRole('textbox', { name: 'Message composer' });
    const sidebar = page.locator('aside');

    await composer.fill('Atlas follow-up');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('button', { name: 'Stop sample response' })).toBeVisible();

    await sidebar.getByTitle('Model Vault onboarding flow').click();
    await composer.fill('Vault follow-up');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('button', { name: 'Stop sample response' })).toBeVisible();
    await expect(page.getByText(SAMPLE_RESPONSE)).toHaveCount(1);

    await sidebar.getByTitle('Shape the AI ATLAS launch narrative').click();
    await expect(page.getByText(SAMPLE_RESPONSE)).toHaveCount(1);
  });

  test('uses no live AI or API requests', async ({ page }) => {
    const apiRequests: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') {
        apiRequests.push(request.url());
      }
    });

    await gotoRoute(page, '#/chat');
    const composer = page.getByRole('textbox', { name: 'Message composer' });
    await composer.fill('Prove this is sample data');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText(SAMPLE_RESPONSE)).toBeVisible();

    expect(apiRequests, apiRequests.join('\n')).toEqual([]);
  });

  test('sends with Enter and keeps Shift+Enter for a new line', async ({ page }) => {
    await gotoRoute(page, '#/chat');
    const composer = page.getByRole('textbox', { name: 'Message composer' });

    await composer.fill('First line');
    await composer.press('Shift+Enter');
    await composer.type('Second line');
    await expect(composer).toHaveValue('First line\nSecond line');

    await composer.press('Enter');
    await expect(page).toHaveURL(/#\/chat\/conv-local-\d+/);
    await expect(page.getByRole('article', { name: 'Your message' })).toContainText(
      'First line',
    );
  });
});
