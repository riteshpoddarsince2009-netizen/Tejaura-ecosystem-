import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PROTOTYPE_PATH = '/prototype.html';

export interface RouteCase {
  name: string;
  hash: string;
  heading: string;
}

export const ROUTES: RouteCase[] = [
  { name: 'conversation', hash: '#/chat/conv-atlas', heading: 'Shape the AI ATLAS launch narrative' },
  { name: 'new chat', hash: '#/chat', heading: 'What should we work on?' },
  { name: 'project history', hash: '#/projects', heading: 'Project History' },
  { name: 'project detail', hash: '#/projects/proj-atlas', heading: 'AI ATLAS' },
  { name: 'agents', hash: '#/agents', heading: 'AI & Agents' },
  { name: 'models tab', hash: '#/agents?tab=models', heading: 'AI & Agents' },
  { name: 'agent detail', hash: '#/agents/agent-ceo', heading: 'CEO Strategy' },
  { name: 'approvals', hash: '#/approvals', heading: 'Approvals' },
  { name: 'settings', hash: '#/settings', heading: 'Settings' },
  { name: 'vault', hash: '#/vault', heading: 'Secret Vault Preview' },
  { name: 'unknown route', hash: '#/not-a-route', heading: 'What should we work on?' },
];

export const MISSING_ROUTES: Array<RouteCase & { backHeading: string }> = [
  {
    name: 'missing conversation',
    hash: '#/chat/missing-conversation',
    heading: 'Conversation not found',
    backHeading: 'What should we work on?',
  },
  {
    name: 'missing project',
    hash: '#/projects/missing-project',
    heading: 'Project not found',
    backHeading: 'Project History',
  },
  {
    name: 'missing agent',
    hash: '#/agents/missing-agent',
    heading: 'Agent not found',
    backHeading: 'AI & Agents',
  },
];

export async function gotoRoute(page: Page, hash: string) {
  await page.goto(`${PROTOTYPE_PATH}${hash}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#prototype-main')).toBeVisible();
}

export async function expectRouteHeading(page: Page, heading: string) {
  const h1 = page.locator('main h1');
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText(heading);
}

export async function gotoAndExpect(page: Page, route: RouteCase) {
  await gotoRoute(page, route.hash);
  await expectRouteHeading(page, route.heading);
}

export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      errors.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

export async function overflowReport(page: Page) {
  return page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const documentElement = document.documentElement;
    const main = document.querySelector('main');

    const isVisible = (element: Element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0
      );
    };

    const isExcluded = (element: Element) =>
      Boolean(element.closest('.sr-only')) || element.getAttribute('aria-hidden') === 'true';

    const offenders = Array.from(document.querySelectorAll('main *'))
      .filter((element) => isVisible(element) && !isExcluded(element))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.left < -1 || rect.right > viewportWidth + 1;
      })
      .slice(0, 12)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          text: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        };
      });

    return {
      viewportWidth,
      documentScrollWidth: documentElement.scrollWidth,
      documentOverflow: documentElement.scrollWidth > viewportWidth + 1,
      mainScrollWidth: main?.scrollWidth ?? 0,
      mainClientWidth: main?.clientWidth ?? 0,
      mainOverflow: Boolean(main && main.scrollWidth > main.clientWidth + 1),
      offenders,
    };
  });
}

export async function expectNoOverflow(page: Page) {
  const report = await overflowReport(page);
  expect(report.documentOverflow, JSON.stringify(report)).toBe(false);
  expect(report.mainOverflow, JSON.stringify(report)).toBe(false);
  expect(report.offenders, JSON.stringify(report)).toEqual([]);
}

export async function smallTouchTargets(page: Page) {
  return page.evaluate(() => {
    const selector =
      'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"]';
    return Array.from(document.querySelectorAll(selector))
      .filter((element) => !element.closest('.tj-skip'))
      .filter((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          Number(style.opacity) > 0 &&
          rect.width > 0 &&
          rect.height > 0
        );
      })
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width < 43.5 || rect.height < 43.5;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          name:
            element.getAttribute('aria-label') ??
            element.getAttribute('title') ??
            (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        };
      });
  });
}

export async function expectTouchTargets(page: Page) {
  const small = await smallTouchTargets(page);
  expect(small, JSON.stringify(small)).toEqual([]);
}

export async function expectComposerVisible(page: Page) {
  const composer = page.getByRole('textbox', { name: 'Message composer' });
  await expect(composer).toBeVisible();
  const box = await composer.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1);
}

export async function openDeleteDialog(page: Page) {
  await page.getByRole('button', { name: 'Conversation actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this sample conversation?' });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function openMobileDrawer(page: Page) {
  await page.getByRole('button', { name: 'Open conversation history' }).click();
  const drawer = page.getByRole('dialog', { name: 'Conversation history' });
  await expect(drawer).toBeVisible();
  return drawer;
}

export async function axeViolations(
  page: Page,
  tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'],
) {
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target.join(' '),
      summary: node.failureSummary,
    })),
  }));
}

export async function expectFocusRing(page: Page) {
  const focus = await page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element) return null;
    const style = getComputedStyle(element);
    return {
      tag: element.tagName.toLowerCase(),
      name: element.getAttribute('aria-label') ?? (element.textContent ?? '').trim().slice(0, 60),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
    };
  });
  expect(focus).not.toBeNull();
  expect(focus!.outlineStyle).not.toBe('none');
  expect(Number.parseFloat(focus!.outlineWidth)).toBeGreaterThanOrEqual(2);
  return focus;
}
