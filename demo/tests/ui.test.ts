import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { createServer, type ViteDevServer } from 'vite';

describe('Demo Playground UI (Headless Browser)', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;
  let pageErrors: Error[] = [];
  let baseUrl: string;

  beforeAll(async () => {
    // 1. Start Vite server on a dynamic open port to prevent port collisions
    server = await createServer({
      server: { port: 0 },
    });
    await server.listen();

    const address = server.httpServer?.address();
    const port = typeof address === 'object' && address ? address.port : 5195;
    baseUrl = `http://localhost:${port}`;

    // 2. Launch headless browser using system Google Chrome
    browser = await puppeteer.launch({
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    page = await browser.newPage();

    // Listen to browser uncaught runtime errors
    page.on('pageerror', (err) => {
      pageErrors.push(err);
    });

    // 3. Navigate to the demo app
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });
  }, 25000);

  afterAll(async () => {
    if (browser) {
      await browser.close();
    }
    if (server) {
      await server.close();
    }
  });

  const getMenuDisplay = async () =>
    page.$eval('#menu-modules', (el) => getComputedStyle(el).display);

  const isDropdownClassOpen = async () =>
    page.$eval('#dropdown-modules', (el) => el.classList.contains('open'));

  test('modules popover is initially closed with display: none', async () => {
    expect(await getMenuDisplay()).toBe('none');
    expect(await isDropdownClassOpen()).toBe(false);
  });

  test('toggles modules popover open and closed with #btn-modules', async () => {
    // Open
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('flex');
    expect(await isDropdownClassOpen()).toBe(true);

    // Close
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('none');
    expect(await isDropdownClassOpen()).toBe(false);
  });

  test('dismisses popover when clicking outside (#md-input and document body)', async () => {
    // Open
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('flex');

    // Click outside in textarea
    await page.click('#md-input');
    expect(await getMenuDisplay()).toBe('none');

    // Open again
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('flex');

    // Click outside on body
    await page.click('body', { offset: { x: 10, y: 10 } });
    expect(await getMenuDisplay()).toBe('none');
  });

  test('keeps popover open when clicking inside controls', async () => {
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('flex');

    // Click on preset button
    await page.click('#preset-core');
    expect(await getMenuDisplay()).toBe('flex');

    // Click on module item
    await page.click('.mod-item');
    expect(await getMenuDisplay()).toBe('flex');

    // Close
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('none');
  });

  test('verifies dark mode theme attribute and computed styles on badges', async () => {
    let currentTheme = await page.evaluate(() =>
      document.documentElement.getAttribute('data-theme')
    );
    if (currentTheme !== 'dark') {
      await page.click('#btn-theme');
      currentTheme = await page.evaluate(() =>
        document.documentElement.getAttribute('data-theme')
      );
    }
    expect(currentTheme).toBe('dark');

    // Open menu to inspect badges
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('flex');

    const badgeStyles = await page.evaluate(() => {
      const pill = document.querySelector('.badge-pill');
      const pillSuccess = document.querySelector('.badge-pill.badge-success');
      const blockBadge = document.querySelector('.badge-block');
      const inlineBadge = document.querySelector('.badge-inline');
      return {
        pill: pill ? {
          bg: getComputedStyle(pill).backgroundColor,
          color: getComputedStyle(pill).color,
          border: getComputedStyle(pill).border,
          radius: getComputedStyle(pill).borderRadius,
        } : null,
        pillSuccess: pillSuccess ? {
          bg: getComputedStyle(pillSuccess).backgroundColor,
          color: getComputedStyle(pillSuccess).color,
          border: getComputedStyle(pillSuccess).border,
        } : null,
        blockBadge: blockBadge ? {
          bg: getComputedStyle(blockBadge).backgroundColor,
          color: getComputedStyle(blockBadge).color,
          border: getComputedStyle(blockBadge).border,
          radius: getComputedStyle(blockBadge).borderRadius,
        } : null,
        inlineBadge: inlineBadge ? {
          bg: getComputedStyle(inlineBadge).backgroundColor,
          color: getComputedStyle(inlineBadge).color,
          border: getComputedStyle(inlineBadge).border,
          radius: getComputedStyle(inlineBadge).borderRadius,
        } : null,
      };
    });

    // Verify dark mode styles do not match light pastel tones
    expect(badgeStyles.pill?.bg).not.toBe('rgb(219, 234, 254)');
    expect(badgeStyles.pillSuccess?.bg).not.toBe('rgb(220, 252, 231)');
    expect(badgeStyles.blockBadge?.bg).not.toBe('rgb(243, 232, 255)');
    expect(badgeStyles.inlineBadge?.bg).not.toBe('rgb(224, 242, 254)');

    // Verify pill border radius
    expect(badgeStyles.pill?.radius).toBe('999px');
    expect(badgeStyles.blockBadge?.radius).toBe('999px');
    expect(badgeStyles.inlineBadge?.radius).toBe('999px');

    // Close menu
    await page.click('#btn-modules');
    expect(await getMenuDisplay()).toBe('none');
  });

  test('renders markdown with all modules enabled (tables, headerlessTables, footnotes) with zero browser errors', async () => {
    // Clear any previous page errors
    pageErrors = [];

    // Open modules and click "All" preset
    await page.click('#btn-modules');
    await page.click('#preset-all');
    await page.click('#btn-modules');

    // Type markdown that exercises headerless tables and footnotes in real-time
    const testMarkdown = '| --- | --- |\n| Status | Active[^1] |\n\n[^1]: Active status note';
    await page.$eval(
      '#md-input',
      (el, val) => {
        const inputEl = el as HTMLTextAreaElement;
        inputEl.value = val;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      },
      testMarkdown
    );

    // Wait for DOM to update using waitForFunction with a tight timeout as per testing.md
    await page.waitForFunction(
      () => Boolean(document.querySelector('#view-rendered')?.innerHTML?.includes('Active')),
      { timeout: 3000 }
    );

    const renderedHtml = await page.$eval('#view-rendered', (el) => el.innerHTML);

    expect(renderedHtml).toContain('<table');
    expect(renderedHtml).toContain('Status');
    expect(renderedHtml).toContain('Active');
    expect(renderedHtml).toContain('footnotes');
    expect(renderedHtml).toContain('Active status note');

    // Ensure zero uncaught runtime errors occurred in the browser
    expect(pageErrors.length).toBe(0);
  });
});
