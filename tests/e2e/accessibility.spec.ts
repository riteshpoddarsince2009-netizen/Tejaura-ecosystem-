import { expect, test } from '@playwright/test';
import {
  ROUTES,
  axeViolations,
  expectRouteHeading,
  gotoRoute,
  openDeleteDialog,
  openMobileDrawer,
} from './helpers.ts';

test.describe('accessibility automation', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  for (const route of ROUTES) {
    test(`axe WCAG 2.2 AA scan: ${route.name}`, async ({ page }) => {
      await gotoRoute(page, route.hash);
      await expectRouteHeading(page, route.heading);
      const violations = await axeViolations(page);
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });
  }

  test('axe WCAG 2.2 AA scan: light theme key routes', async ({ page }) => {
    await gotoRoute(page, '#/settings');
    await page.getByRole('button', { name: /^Light/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    for (const hash of ['#/settings', '#/chat/conv-atlas', '#/projects', '#/agents', '#/approvals', '#/vault']) {
      await page.evaluate((nextHash) => {
        window.location.hash = nextHash;
      }, hash);
      await expect(page.locator('main h1')).toHaveCount(1);
      const violations = await axeViolations(page);
      expect(violations, `${hash}\n${JSON.stringify(violations, null, 2)}`).toEqual([]);
    }
  });

  test('one h1 and no skipped heading levels on every route', async ({ page }) => {
    for (const route of ROUTES) {
      await gotoRoute(page, route.hash);
      const headings = await page.locator('main h1, main h2, main h3, main h4, main h5, main h6').evaluateAll(
        (elements) =>
          elements.map((element) => ({
            level: Number(element.tagName.slice(1)),
            text: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
          })),
      );
      expect(headings.filter((heading) => heading.level === 1)).toHaveLength(1);
      for (let index = 1; index < headings.length; index += 1) {
        expect(
          headings[index]!.level - headings[index - 1]!.level,
          `${route.name}: ${JSON.stringify(headings)}`,
        ).toBeLessThanOrEqual(1);
      }
    }
  });

  test('visible controls have accessible names and form labels', async ({ page }) => {
    for (const route of ROUTES) {
      await gotoRoute(page, route.hash);
      const unnamed = await page.evaluate(() => {
        const visible = (element: Element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            rect.width > 0 &&
            rect.height > 0
          );
        };
        const name = (element: Element) =>
          element.getAttribute('aria-label') ??
          element.getAttribute('title') ??
          (element.textContent ?? '').replace(/\s+/g, ' ').trim();

        return {
          buttons: Array.from(document.querySelectorAll('button'))
            .filter((element) => visible(element) && !element.closest('.tj-skip'))
            .filter((element) => !name(element))
            .map((element) => element.outerHTML.slice(0, 160)),
          inputs: Array.from(document.querySelectorAll('input:not([type="hidden"]), select, textarea'))
            .filter((element) => visible(element))
            .filter((element) => {
              const id = element.getAttribute('id');
              return (
                !name(element) &&
                !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) &&
                !element.closest('label')
              );
            })
            .map((element) => element.outerHTML.slice(0, 160)),
          links: Array.from(document.querySelectorAll('a[href]'))
            .filter((element) => visible(element) && !element.closest('.tj-skip'))
            .filter((element) => !name(element))
            .map((element) => element.outerHTML.slice(0, 160)),
        };
      });
      expect(unnamed, `${route.name}: ${JSON.stringify(unnamed, null, 2)}`).toEqual({
        buttons: [],
        inputs: [],
        links: [],
      });
    }
  });

  test('dialog and mobile drawer pass axe while open', async ({ page }) => {
    await gotoRoute(page, '#/chat/conv-atlas');
    await openDeleteDialog(page);
    let violations = await axeViolations(page);
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

    await page.setViewportSize({ width: 375, height: 900 });
    await openMobileDrawer(page);
    violations = await axeViolations(page);
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  });

  test('respects the app reduced-motion preference', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await gotoRoute(page, '#/settings');
    const reduced = page.getByRole('switch', { name: /Reduce motion/ });
    await reduced.click();
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');

    await page.evaluate(() => {
      window.location.hash = '#/chat/conv-atlas';
    });
    await expectRouteHeading(page, 'Shape the AI ATLAS launch narrative');
    const messageAnimation = await page
      .locator('.tj-message')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(messageAnimation).toBe('none');

    await openMobileDrawer(page);
    const drawerAnimation = await page
      .locator('.tj-drawer')
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(drawerAnimation).toBe('none');
  });

  test('honors the operating-system reduced-motion media query', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoRoute(page, '#/chat/conv-atlas');
    const duration = await page
      .locator('.tj-message')
      .first()
      .evaluate((element) => getComputedStyle(element).animationDuration);
    expect(Number.parseFloat(duration)).toBeLessThanOrEqual(0.01);
  });
});
