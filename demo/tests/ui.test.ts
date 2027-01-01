import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { createServer, type ViteDevServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { getExpectedModuleIds } from './helpers';
import buildStats from '../build-stats.json';
import conformanceBaseline from '../../tests/conformance/baseline.json';
import pkg from '../../package.json';

/**
 * Resolves an installed Chrome/Chromium executable across Linux, macOS, and Windows.
 * Resolution order:
 *   1. `process.env.CHROME_PATH` (explicit override)
 *   2. Executables found on `process.env.PATH`
 *   3. Standard platform install locations
 */
function findChromeExecutable(): string {
  const envPath = process.env.CHROME_PATH?.trim();
  if (envPath) {
    if (fs.existsSync(envPath)) {
      return envPath;
    }
    throw new Error(`CHROME_PATH is set to "${envPath}", but that file does not exist.`);
  }

  const isWin = process.platform === 'win32';
  const binaryNames = isWin
    ? ['chrome.exe', 'chromium.exe']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];

  // Search PATH directories for a Chrome/Chromium binary
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const bin of binaryNames) {
      const candidate = path.join(dir, bin);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  // Fallback to standard OS installation paths
  const platformCandidates: string[] =
    process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
        ]
      : isWin
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            ...(process.env.LOCALAPPDATA
              ? [path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')]
              : []),
          ]
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/snap/bin/chromium',
          ];

  for (const candidate of platformCandidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Could not find a Chrome or Chromium executable on ${process.platform}. ` +
      'Install Chrome/Chromium or set the CHROME_PATH environment variable.'
  );
}

describe('Demo Playground UI (Headless Browser)', () => {
  let server: ViteDevServer;
  let browser: Browser;
  let page: Page;
  let pageErrors: Error[] = [];
  let consoleErrors: string[] = [];
  let baseUrl: string;

  beforeAll(async () => {
    // 1. Start Vite server on a dynamic open port (dual-stack so both localhost and [::1] work)
    server = await createServer({
      server: { port: 0, host: '::' },
    });
    await server.listen();

    const address = server.httpServer?.address();
    const port = typeof address === 'object' && address ? address.port : 5195;
    baseUrl = `http://localhost:${port}`;

    // 2. Launch headless browser using auto-discovered Chrome/Chromium
    browser = await puppeteer.launch({
      executablePath: findChromeExecutable(),
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Listen to browser uncaught runtime errors and console errors
    page.on('pageerror', (err) => {
      pageErrors.push(err);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 3. Navigate to the demo app (fall back to IPv6 loopback if managed browser policy blocks localhost)
    try {
      await page.goto(baseUrl, { waitUntil: 'networkidle0' });
    } catch (err) {
      if (err instanceof Error && err.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR')) {
        baseUrl = `http://[::1]:${port}`;
        await page.goto(baseUrl, { waitUntil: 'networkidle0' });
      } else {
        throw err;
      }
    }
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

  test('default demo showcases v1.0 + v1.1 features accurately on initial load', async () => {
    const renderedHtml = await page.$eval('#view-rendered', (el) => el.innerHTML);

    // Headings, headingIds, and Table of Contents
    expect(renderedHtml).toContain('<h1');
    expect(renderedHtml).toContain('<nav');

    // Typography symbols: (c), (r), (tm), +-, ...
    expect(renderedHtml).toContain('©');
    expect(renderedHtml).toContain('®');
    expect(renderedHtml).toContain('™');
    expect(renderedHtml).toContain('±');
    expect(renderedHtml).toContain('…');
    expect(renderedHtml).toContain('–');
    expect(renderedHtml).toContain('—');

    // Inline formatting: emphasis, bold, strikethrough, ins, mark, sub/sup
    expect(renderedHtml).toContain('<strong>');
    expect(renderedHtml).toContain('<em>');
    expect(renderedHtml).toContain('<del>');
    expect(renderedHtml).toContain('<ins>');
    expect(renderedHtml).toContain('<mark>');
    expect(renderedHtml).toContain('<sub>2</sub>');
    expect(renderedHtml).toContain('<sup>2</sup>');

    // Emojis (including :yum:)
    expect(renderedHtml).toContain('😋');

    // Links, autolinks, and images (verify every rendered image loads cleanly)
    expect(renderedHtml).toContain('<a href="https://github.com/SimonEast/TinyMarkdown"');
    expect(renderedHtml).toContain('<img ');
    const imgStates = await page.$$eval('#view-rendered img', (imgs) =>
      imgs.map((img) => ({
        src: img.getAttribute('src') ?? '',
        complete: (img as HTMLImageElement).complete,
        naturalWidth: (img as HTMLImageElement).naturalWidth,
      }))
    );
    expect(imgStates.length).toBeGreaterThan(0);
    for (const img of imgStates) {
      expect(img.complete, `image ${img.src} should finish loading`).toBe(true);
      expect(img.naturalWidth, `image ${img.src} should have naturalWidth > 0`).toBeGreaterThan(0);
    }

    // Tables, task lists, fenced code blocks, and blockquotes
    expect(renderedHtml).toContain('<table');
    expect(renderedHtml).toContain('type="checkbox"');
    expect(renderedHtml).toContain('<pre><code');
    expect(renderedHtml).toContain('<blockquote>');

    // v1.1 block & inline extensions: alerts, containers, definition lists, footnotes, abbr, math, attrs
    expect(renderedHtml).toContain('markdown-alert');
    expect(renderedHtml).toContain('custom-block');
    expect(renderedHtml).toContain('<dl>');
    expect(renderedHtml).toContain('<dt>');
    expect(renderedHtml).toContain('<dd>');
    expect(renderedHtml).toContain('class="footnotes"');
    expect(renderedHtml).toContain('id="fn-2"');
    expect(renderedHtml).toContain('<abbr title="Hyper Text Markup Language">HTML</abbr>');
    expect(renderedHtml).toContain('math-inline');
    expect(renderedHtml).toContain('math-display');
    expect(renderedHtml).toContain('id="code-math"');
    expect(renderedHtml).toContain('demo-section');

    // KaTeX renders real inline and display math DOM elements
    const katexCounts = await page.evaluate(() => ({
      inline: document.querySelectorAll('#view-rendered .math-inline .katex').length,
      display: document.querySelectorAll('#view-rendered .math-display .katex-display').length,
    }));
    expect(katexCounts.inline).toBeGreaterThan(0);
    expect(katexCounts.display).toBeGreaterThan(0);

    // Definition list (<dl>/<dt>/<dd>) computed styles
    const dlStyles = await page.evaluate(() => {
      const dt = document.querySelector('#view-rendered dl dt');
      const dd = document.querySelector('#view-rendered dl dd');
      if (!dt || !dd) return null;
      const dts = getComputedStyle(dt);
      const dds = getComputedStyle(dd);
      return {
        dtWeight: Number(dts.fontWeight),
        ddLeftIndent: parseFloat(dds.paddingLeft) + parseFloat(dds.marginLeft),
      };
    });
    expect(dlStyles).not.toBeNull();
    expect(dlStyles!.dtWeight).toBeGreaterThanOrEqual(600);
    expect(dlStyles!.ddLeftIndent).toBeGreaterThan(0);

    // Zero browser errors on initial load with default sample
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('applies computed visual styling to alerts and containers in light and dark themes', async () => {
    const readCalloutStyles = () =>
      page.evaluate(() => {
        const alert = document.querySelector('#view-rendered .markdown-alert');
        const alertTitle = document.querySelector('#view-rendered .markdown-alert-title');
        const block = document.querySelector('#view-rendered .custom-block');
        const blockTitle = document.querySelector('#view-rendered .custom-block-title');
        if (!alert || !alertTitle || !block || !blockTitle) return null;
        const as = getComputedStyle(alert);
        const ats = getComputedStyle(alertTitle);
        const bs = getComputedStyle(block);
        const bts = getComputedStyle(blockTitle);
        return {
          alertBorderLeftWidth: as.borderLeftWidth,
          alertBg: as.backgroundColor,
          alertPaddingLeft: as.paddingLeft,
          alertTitleWeight: Number(ats.fontWeight),
          alertTitleColor: ats.color,
          blockBorderWidth: bs.borderTopWidth,
          blockBorderRadius: bs.borderTopLeftRadius,
          blockBg: bs.backgroundColor,
          blockTitleWeight: Number(bts.fontWeight),
          blockTitleColor: bts.color,
        };
      });

    const light = await readCalloutStyles();
    expect(light).not.toBeNull();
    expect(light!.alertBorderLeftWidth).toBe('4px');
    expect(light!.alertBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(parseFloat(light!.alertPaddingLeft)).toBeGreaterThanOrEqual(12);
    expect(light!.alertTitleWeight).toBeGreaterThanOrEqual(600);
    expect(light!.blockBorderWidth).toBe('1px');
    expect(parseFloat(light!.blockBorderRadius)).toBeGreaterThanOrEqual(6);
    expect(light!.blockBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(light!.blockTitleWeight).toBeGreaterThanOrEqual(600);

    // Toggle dark mode and verify themed callout styles update cleanly
    await page.click('#btn-theme');
    const dark = await readCalloutStyles();
    expect(dark).not.toBeNull();
    expect(dark!.alertBorderLeftWidth).toBe('4px');
    expect(dark!.alertBg).not.toBe(light!.alertBg);
    expect(dark!.blockBg).not.toBe(light!.blockBg);

    // Restore light mode
    await page.click('#btn-theme');
  });

  test('renders a UI module card for every module file in src/modules', async () => {
    const expectedModuleIds = getExpectedModuleIds();
    const renderedModuleIds = await page.$$eval(
      '.mod-item input[data-module-id]',
      (inputs) => inputs.map((el) => (el as HTMLInputElement).dataset.moduleId ?? '').sort()
    );

    expect(expectedModuleIds.length).toBeGreaterThan(0);
    expect(renderedModuleIds).toEqual(expectedModuleIds);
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

  test('renders all showcase sections with human-readable sizes and without internal sync notes', async () => {
    const sections = await page.evaluate(() => {
      const ids = ['hero', 'playground', 'features', 'quickstart', 'compare', 'stats'];
      return ids.map((id) => {
        const el = document.getElementById(id);
        const rect = el?.getBoundingClientRect();
        return {
          id,
          exists: Boolean(el),
          height: rect?.height ?? 0,
        };
      });
    });

    for (const sec of sections) {
      expect(sec.exists, `section #${sec.id} should exist`).toBe(true);
      expect(sec.height, `section #${sec.id} should have non-zero rendered height`).toBeGreaterThan(50);
    }

    const coreBadgeText = await page.$eval('#core-size-badge', (el) => el.textContent?.trim() ?? '');
    expect(coreBadgeText).toBe(`Core: ${buildStats.bundles.core.gzipBytes} bytes gzipped`);

    // Public-facing copy must not mention internal build-stats.json or baseline.json paths
    const bodyText = await page.evaluate(() => document.body.textContent ?? '');
    expect(bodyText).not.toContain('build-stats.json');
    expect(bodyText).not.toContain('baseline.json');

    const bundleRowCount = await page.$$eval('#bundle-summary-body tr', (rows) => rows.length);
    expect(bundleRowCount).toBe(3);

    const bundleSummaryText = await page.$eval('#bundle-summary-body', (el) => el.textContent ?? '');
    expect(bundleSummaryText).toContain(`${buildStats.bundles.core.gzipBytes} bytes`);
    expect(bundleSummaryText).toContain('all 7 presets combined, pre-tree-shaking');
    expect(bundleSummaryText).toContain(`${(buildStats.bundles.full.gzipBytes / 1024).toFixed(2)} KB`);
    expect(bundleSummaryText).not.toMatch(/\d\s+B\b/);

    const moduleRowCount = await page.$$eval('#module-sizes-body tr', (rows) => rows.length);
    expect(moduleRowCount).toBe(Object.keys(buildStats.modules).length);

    const moduleSizesText = await page.$eval('#module-sizes-body', (el) => el.textContent ?? '');
    expect(moduleSizesText).toContain(`${buildStats.modules.emphasis.gzipBytes.toLocaleString('en-US')} bytes`);
    expect(moduleSizesText).toContain(`${(buildStats.modules.lists.gzipBytes / 1024).toFixed(2)} KB`);
    expect(moduleSizesText).toContain(`${(buildStats.modules.htmlUnrestricted.gzipBytes / 1024).toFixed(2)} KB`);
    expect(moduleSizesText).toContain(`${(buildStats.modules.htmlEntities.gzipBytes / 1024).toFixed(2)} KB`);
    expect(moduleSizesText).not.toMatch(/\d\s+B\b/);

    const conformanceRowCount = await page.$$eval('#conformance-profiles .conformance-row', (rows) => rows.length);
    expect(conformanceRowCount).toBe(2);

    const conformanceText = await page.$eval('#conformance-profiles', (el) => el.textContent ?? '');
    expect(conformanceText).toContain(conformanceBaseline.profiles.commonmarkSpecFull.passRate);
    expect(conformanceText).toContain(
      `${conformanceBaseline.profiles.commonmarkSpecFull.passed} / ${conformanceBaseline.totalExamples}`
    );
    expect(conformanceText).toContain(conformanceBaseline.profiles.commonmarkSpecSafe.passRate);
    expect(conformanceText).toContain(
      `${conformanceBaseline.profiles.commonmarkSpecSafe.passed} / ${conformanceBaseline.totalExamples}`
    );
    expect(conformanceText).not.toContain('68.6%');
    expect(conformanceText).not.toContain('76.4%');

    const highlightCount = await page.$$eval('#conformance-highlights .highlight-chip', (chips) => chips.length);
    expect(highlightCount).toBeGreaterThanOrEqual(8);
  });

  test('switches Quickstart code tabs with real computed display changes', async () => {
    const getPanelDisplays = async () =>
      page.evaluate(() => ({
        presets: getComputedStyle(document.getElementById('qs-panel-presets')!).display,
        minimal: getComputedStyle(document.getElementById('qs-panel-minimal')!).display,
        safeHtml: getComputedStyle(document.getElementById('qs-panel-safe-html')!).display,
        commonmark: getComputedStyle(document.getElementById('qs-panel-commonmark')!).display,
      }));

    expect(await getPanelDisplays()).toEqual({
      presets: 'block',
      minimal: 'none',
      safeHtml: 'none',
      commonmark: 'none',
    });

    await page.click('.qs-tab-btn[data-qs-tab="safe-html"]');
    expect(await getPanelDisplays()).toEqual({
      presets: 'none',
      minimal: 'none',
      safeHtml: 'block',
      commonmark: 'none',
    });

    const safeHtmlCode = await page.$eval('#qs-panel-safe-html pre code', (el) => el.textContent ?? '');
    expect(safeHtmlCode).toContain('bareUrls: true');
    expect(safeHtmlCode).toContain('globalAttributes:');

    await page.click('.qs-tab-btn[data-qs-tab="commonmark"]');
    expect(await getPanelDisplays()).toEqual({
      presets: 'none',
      minimal: 'none',
      safeHtml: 'none',
      commonmark: 'block',
    });
  });

  test('maintains responsive computed layout and zero horizontal overflow on desktop and mobile', async () => {
    // Desktop (1280x800)
    await page.setViewport({ width: 1280, height: 800 });
    const desktopMetrics = await page.evaluate(() => {
      const gridCols = getComputedStyle(document.querySelector('.grid')!).gridTemplateColumns.split(' ').length;
      const featureCols = getComputedStyle(document.querySelector('.features-grid')!).gridTemplateColumns.split(' ').length;
      const statCols = getComputedStyle(document.querySelector('.hero-stats')!).gridTemplateColumns.split(' ').length;
      return {
        gridCols,
        featureCols,
        statCols,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    expect(desktopMetrics.gridCols).toBe(2);
    expect(desktopMetrics.featureCols).toBe(2);
    expect(desktopMetrics.statCols).toBe(4);
    expect(desktopMetrics.overflowX).toBe(false);

    // Mobile (390x844)
    await page.setViewport({ width: 390, height: 844 });
    const mobileMetrics = await page.evaluate(() => {
      const gridCols = getComputedStyle(document.querySelector('.grid')!).gridTemplateColumns.split(' ').length;
      const featureCols = getComputedStyle(document.querySelector('.features-grid')!).gridTemplateColumns.split(' ').length;
      const statCols = getComputedStyle(document.querySelector('.hero-stats')!).gridTemplateColumns.split(' ').length;
      return {
        gridCols,
        featureCols,
        statCols,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    expect(mobileMetrics.gridCols).toBe(1);
    expect(mobileMetrics.featureCols).toBe(1);
    expect(mobileMetrics.statCols).toBe(2);
    expect(mobileMetrics.overflowX).toBe(false);

    // Restore desktop viewport
    await page.setViewport({ width: 1280, height: 800 });

    // Confirm zero console or page errors throughout all tests
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('moves version and core-size pills from sticky header to above hero eyebrow on mobile only', async () => {
    const expectedCoreText = `Core: ${buildStats.bundles.core.gzipBytes} bytes gzipped`;

    // Desktop (1280x800): header pills visible, mobile hero pills hidden
    await page.setViewport({ width: 1280, height: 800 });
    const desktopState = await page.evaluate(() => {
      const navPillsWrap = document.getElementById('nav-meta-pills')!;
      const navPills = Array.from(document.querySelectorAll('.site-nav .badge-pill'));
      const heroPillsWrap = document.getElementById('hero-meta-pills')!;
      const heroPills = Array.from(document.querySelectorAll('#hero-meta-pills .badge-pill'));
      return {
        navWrapDisplay: getComputedStyle(navPillsWrap).display,
        navWrapHeight: navPillsWrap.getBoundingClientRect().height,
        navPillDisplays: navPills.map((el) => getComputedStyle(el).display),
        navCoreText: document.getElementById('core-size-badge')?.textContent?.trim() ?? '',
        heroWrapDisplay: getComputedStyle(heroPillsWrap).display,
        heroPillDisplays: heroPills.map((el) => getComputedStyle(el).display),
        heroCoreText: document.getElementById('hero-core-size-badge')?.textContent?.trim() ?? '',
      };
    });

    expect(desktopState.navWrapDisplay).not.toBe('none');
    expect(desktopState.navWrapHeight).toBeGreaterThan(0);
    expect(desktopState.navPillDisplays.length).toBe(2);
    for (const d of desktopState.navPillDisplays) expect(d).not.toBe('none');
    expect(desktopState.navCoreText).toBe(expectedCoreText);
    expect(desktopState.heroWrapDisplay).toBe('none');
    expect(desktopState.heroPillDisplays).toEqual(['none', 'none']);
    expect(desktopState.heroCoreText).toBe(expectedCoreText);

    // Mobile (390x844): header pills hidden, hero pills visible above .hero-eyebrow, sticky header compact
    await page.setViewport({ width: 390, height: 844 });
    const mobileState = await page.evaluate(() => {
      const nav = document.querySelector('.site-nav')!;
      const navPillsWrap = document.getElementById('nav-meta-pills')!;
      const navPills = Array.from(document.querySelectorAll('.site-nav .badge-pill'));
      const heroPillsWrap = document.getElementById('hero-meta-pills')!;
      const heroPills = Array.from(document.querySelectorAll('#hero-meta-pills .badge-pill'));
      const eyebrow = document.querySelector('.hero-eyebrow')!;
      const pillsRect = heroPillsWrap.getBoundingClientRect();
      const eyebrowRect = eyebrow.getBoundingClientRect();
      return {
        navHeight: nav.getBoundingClientRect().height,
        navWrapDisplay: getComputedStyle(navPillsWrap).display,
        navPillDisplays: navPills.map((el) => getComputedStyle(el).display),
        heroWrapDisplay: getComputedStyle(heroPillsWrap).display,
        heroPillDisplays: heroPills.map((el) => getComputedStyle(el).display),
        heroPillHeights: heroPills.map((el) => el.getBoundingClientRect().height),
        pillsHeight: pillsRect.height,
        pillsBottom: pillsRect.bottom,
        eyebrowTop: eyebrowRect.top,
      };
    });

    expect(mobileState.navWrapDisplay).toBe('none');
    expect(mobileState.navPillDisplays).toEqual(['none', 'none']);
    expect(mobileState.heroWrapDisplay).not.toBe('none');
    expect(mobileState.heroPillDisplays.length).toBe(2);
    for (const d of mobileState.heroPillDisplays) expect(d).not.toBe('none');
    expect(mobileState.pillsHeight).toBeGreaterThan(0);
    for (const h of mobileState.heroPillHeights) {
      expect(h).toBeGreaterThan(0);
    }
    expect(mobileState.pillsBottom).toBeLessThanOrEqual(mobileState.eyebrowTop);
    expect(mobileState.navHeight).toBeLessThanOrEqual(72);

    // Restore desktop viewport
    await page.setViewport({ width: 1280, height: 800 });
  });

  test('links comparison table libraries with safe external attributes', async () => {
    const links = await page.$$eval('#compare a[href]', (anchors) =>
      anchors.map((a) => ({
        href: a.getAttribute('href'),
        target: a.getAttribute('target'),
        rel: a.getAttribute('rel'),
      }))
    );

    const hrefs = new Set(links.map((l) => l.href));
    expect(hrefs.has('https://github.com/micromark/micromark')).toBe(true);
    expect(hrefs.has('https://github.com/markedjs/marked')).toBe(true);
    expect(hrefs.has('https://github.com/markdown-it/markdown-it')).toBe(true);
    expect(hrefs.has('https://github.com/cure53/DOMPurify')).toBe(true);

    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
    }
  });

  test('renders package.json version automatically in both desktop and mobile version pills', async () => {
    const expectedVersion = `v${pkg.version}`;
    const pillTexts = await page.$$eval('[data-stat="pkg-version"]', (els) =>
      els.map((el) => el.textContent?.trim() ?? '')
    );

    expect(pillTexts).toEqual([expectedVersion, expectedVersion]);

    const bodyText = await page.evaluate(() => document.body.textContent ?? '');
    expect(bodyText).not.toContain('%PKG_VERSION%');
  });

  test('renders VitePress preset with interactive .vp-code-group tabs and .vp-code-block line highlights/diffs in Light & Dark modes', async () => {
    pageErrors = [];

    // Ensure Light mode first
    const currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (currentTheme === 'dark') {
      await page.click('#btn-theme');
    }

    // Activate VitePress preset
    await page.click('#btn-modules');
    await page.click('#preset-vitepress');
    await page.click('#btn-modules');

    // Load VitePress sample
    await page.click('#btn-samples');
    await page.click('.sample-item[data-sample="vitepress"]');

    await page.waitForFunction(
      () =>
        Boolean(document.querySelector('#view-rendered .vp-code-group')) &&
        Boolean(document.querySelector('#view-rendered .vp-code-block')),
      { timeout: 3000 }
    );

    // 1. Verify .vp-code-group zero-JS radio tab clicking toggles display: block / none
    const getCodeGroupDisplays = () =>
      page.$$eval('#view-rendered .vp-code-group-panel', (panels) =>
        panels.map((p) => getComputedStyle(p).display)
      );

    expect(await getCodeGroupDisplays()).toEqual(['block', 'none', 'none']);

    await page.click('#view-rendered .vp-code-group .tabs label:nth-of-type(2)');
    expect(await getCodeGroupDisplays()).toEqual(['none', 'block', 'none']);

    await page.click('#view-rendered .vp-code-group .tabs label:nth-of-type(3)');
    expect(await getCodeGroupDisplays()).toEqual(['none', 'none', 'block']);

    // 2. Verify .vp-code-block computed background colors for highlighted/diff lines in Light & Dark modes
    const readCodeBlockStyles = () =>
      page.evaluate(() => {
        const hl = document.querySelector('#view-rendered .vp-code-block .line.highlighted');
        const add = document.querySelector('#view-rendered .vp-code-block .line.diff.add');
        const rem = document.querySelector('#view-rendered .vp-code-block .line.diff.remove');
        if (!hl || !add || !rem) return null;
        return {
          hlBg: getComputedStyle(hl).backgroundColor,
          addBg: getComputedStyle(add).backgroundColor,
          remBg: getComputedStyle(rem).backgroundColor,
        };
      });

    const lightStyles = await readCodeBlockStyles();
    expect(lightStyles).not.toBeNull();
    expect(lightStyles!.hlBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(lightStyles!.addBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(lightStyles!.remBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(lightStyles!.addBg).not.toBe(lightStyles!.remBg);

    // Switch to Dark mode and verify real computed styles update / remain non-transparent
    await page.click('#btn-theme');
    const darkStyles = await readCodeBlockStyles();
    expect(darkStyles).not.toBeNull();
    expect(darkStyles!.hlBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(darkStyles!.addBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(darkStyles!.remBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(darkStyles!.addBg).not.toBe(darkStyles!.remBg);

    // Restore Light mode
    await page.click('#btn-theme');
    expect(pageErrors).toEqual([]);
  });

  test('showcases LLM & Chat streaming in the comparison table and animated live demo', async () => {
    pageErrors = [];
    consoleErrors = [];

    // 1. Comparison table includes the LLM / Chat streaming row and updated Best for row
    const compareText = await page.$eval('#compare', (el) => el.textContent ?? '');
    expect(compareText).toContain('LLM / Chat streaming');
    expect(compareText).toContain('createMarkdownStream');
    expect(compareText).toContain('1,008 bytes');
    expect(compareText).toContain('completePartialMarkdown');
    expect(compareText).toContain('No built-in streaming healer');
    expect(compareText).toContain('LLM & chat UIs');

    // 2. Animated streaming demo section exists, starts streaming, and renders real formatted HTML
    const streamSection = await page.$('#streaming');
    expect(streamSection).not.toBeNull();

    // Speed up streaming tick interval in headless test (still exercises real setInterval + createMarkdownStream)
    await page.evaluate(() => {
      (window as unknown as { __TINYMD_STREAM_TICK_MS__?: number }).__TINYMD_STREAM_TICK_MS__ = 5;
    });

    // Pause mid-stream? First replay from start to test Play/Pause deterministically
    await page.click('#btn-stream-replay');
    await page.waitForFunction(
      () => ((document.getElementById('stream-raw-input') as HTMLTextAreaElement | null)?.value.length ?? 0) > 40,
      { timeout: 3000 }
    );

    // Pause button switches state to Paused
    await page.click('#btn-stream-toggle');
    const pausedState = await page.$eval('#stream-state-pill', (el) => el.textContent?.trim() ?? '');
    expect(pausedState).toBe('Paused');

    // Toggle Auto-heal off and back on while paused without throwing errors
    const healCheckedBefore = await page.$eval('#stream-heal-toggle', (el) => (el as HTMLInputElement).checked);
    expect(healCheckedBefore).toBe(true);
    await page.click('#stream-heal-toggle');
    expect(await page.$eval('#stream-heal-toggle', (el) => (el as HTMLInputElement).checked)).toBe(false);
    await page.click('#stream-heal-toggle');
    expect(await page.$eval('#stream-heal-toggle', (el) => (el as HTMLInputElement).checked)).toBe(true);

    // Resume streaming until completion
    await page.click('#btn-stream-toggle');
    await page.waitForFunction(
      () => document.getElementById('stream-state-pill')?.textContent?.trim() === 'Complete',
      { timeout: 12000 }
    );

    const streamHtml = await page.$eval('#stream-rendered-output', (el) => el.innerHTML);
    expect(streamHtml).toContain('<h3>');
    expect(streamHtml).toContain('<strong>createMarkdownStream</strong>');
    expect(streamHtml).toContain('<pre><code');
    expect(streamHtml).toContain('<a href="https://github.com/SimonEast/TinyMarkdown"');
    expect(streamHtml).toContain('<ul>');

    const committedText = await page.$eval('#stream-committed-count', (el) => el.textContent?.trim() ?? '');
    const committedMatch = committedText.match(/Finished blocks:\s*(\d+)/);
    expect(committedMatch).not.toBeNull();
    expect(Number(committedMatch![1])).toBeGreaterThanOrEqual(3);

    // 3. Verify Light & Dark computed styles, taller heights, and auto-scroll pinning
    const readStreamStyles = () =>
      page.evaluate(() => {
        const card = document.querySelector('.streaming-showcase-card');
        const pill = document.getElementById('stream-state-pill');
        const rawView = document.querySelector('.stream-raw-view');
        const rendered = document.getElementById('stream-rendered-output');
        const grid = document.querySelector('.streaming-grid');
        if (!card || !pill || !rawView || !rendered || !grid) return null;
        return {
          cardBg: getComputedStyle(card).backgroundColor,
          pillBg: getComputedStyle(pill).backgroundColor,
          renderedBg: getComputedStyle(rendered).backgroundColor,
          rawMaxHeight: parseFloat(getComputedStyle(rawView).maxHeight),
          renderedMaxHeight: parseFloat(getComputedStyle(rendered).maxHeight),
          rawPinnedToBottom:
            rawView.scrollHeight <= rawView.clientHeight ||
            Math.abs(rawView.scrollHeight - rawView.clientHeight - rawView.scrollTop) <= 2,
          renderedPinnedToBottom:
            rendered.scrollHeight <= rendered.clientHeight ||
            Math.abs(rendered.scrollHeight - rendered.clientHeight - rendered.scrollTop) <= 2,
          gridCols: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        };
      });

    await page.setViewport({ width: 1280, height: 800 });
    const currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (currentTheme === 'dark') {
      await page.click('#btn-theme');
    }
    const light = await readStreamStyles();
    expect(light).not.toBeNull();
    expect(light!.gridCols).toBe(2);
    expect(light!.pillBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(light!.rawMaxHeight).toBeGreaterThanOrEqual(460);
    expect(light!.renderedMaxHeight).toBeGreaterThanOrEqual(460);
    expect(light!.rawPinnedToBottom).toBe(true);
    expect(light!.renderedPinnedToBottom).toBe(true);

    await page.click('#btn-theme');
    const dark = await readStreamStyles();
    expect(dark).not.toBeNull();
    expect(dark!.cardBg).not.toBe(light!.cardBg);
    expect(dark!.renderedBg).not.toBe(light!.renderedBg);

    // Restore Light mode
    await page.click('#btn-theme');

    // 4. Interactive editing of #stream-raw-input with Auto-heal ON vs OFF
    await page.$eval('#stream-raw-input', (el) => {
      const textarea = el as HTMLTextAreaElement;
      textarea.value = `${textarea.value}\n\nTesting **unclosed bold`;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const editingState = await page.$eval('#stream-state-pill', (el) => el.textContent?.trim() ?? '');
    expect(editingState).toBe('Editing');

    const healedHtml = await page.$eval('#stream-active', (el) => el.innerHTML);
    expect(healedHtml).toContain('<strong>unclosed bold</strong>');

    await page.click('#stream-heal-toggle');
    const unhealedHtml = await page.$eval('#stream-active', (el) => el.innerHTML);
    expect(unhealedHtml).toContain('**unclosed bold');
    expect(unhealedHtml).not.toContain('<strong>unclosed bold</strong>');

    await page.evaluate(() => {
      delete (window as unknown as { __TINYMD_STREAM_TICK_MS__?: number }).__TINYMD_STREAM_TICK_MS__;
    });

    await page.click('#stream-heal-toggle');
    const rehealedHtml = await page.$eval('#stream-active', (el) => el.innerHTML);
    expect(rehealedHtml).toContain('<strong>unclosed bold</strong>');

    // Mobile responsive check (1 column)
    await page.setViewport({ width: 390, height: 844 });
    const mobileGridCols = await page.$eval(
      '.streaming-grid',
      (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length
    );
    expect(mobileGridCols).toBe(1);
    await page.setViewport({ width: 1280, height: 800 });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  }, 20000);

  test('initializes cleanly with defaults when tinymd_modules_v2 cookie is malformed', async () => {
    const freshPage = await browser.newPage();
    const freshPageErrors: Error[] = [];
    const freshConsoleErrors: string[] = [];
    freshPage.on('pageerror', (err) => {
      freshPageErrors.push(err);
    });
    freshPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        freshConsoleErrors.push(msg.text());
      }
    });

    try {
      await freshPage.setCookie({
        name: 'tinymd_modules_v2',
        value: '%E0%A4%A',
        url: baseUrl,
      });

      await freshPage.goto(baseUrl, { waitUntil: 'networkidle0' });

      // Default demo content renders normally (headings, tables, KaTeX math)
      const renderedHtml = await freshPage.$eval('#view-rendered', (el) => el.innerHTML);
      expect(renderedHtml).toContain('<h1');
      expect(renderedHtml).toContain('<table');
      expect(renderedHtml).toContain('math-inline');

      // Zero uncaught URIError or console errors from malformed percent-encoding
      expect(freshConsoleErrors).toEqual([]);
      expect(freshPageErrors).toEqual([]);
    } finally {
      await freshPage.close();
    }
  }, 20000);

  test('Show Code tab updates dynamically, copies snippet, and styles cleanly in light/dark mode', async () => {
    const freshPage = await browser.newPage();
    const freshPageErrors: Error[] = [];
    const freshConsoleErrors: string[] = [];
    freshPage.on('pageerror', (err) => freshPageErrors.push(err));
    freshPage.on('console', (msg) => {
      if (msg.type() === 'error') freshConsoleErrors.push(msg.text());
    });

    try {
      await freshPage.goto(baseUrl, { waitUntil: 'networkidle0' });

      // Mock clipboard.writeText to assert exact copied snippet without OS clipboard flakiness
      await freshPage.evaluate(() => {
        (window as unknown as { __copiedText?: string }).__copiedText = '';
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              (window as unknown as { __copiedText?: string }).__copiedText = text;
            },
          },
        });
      });

      // Open Show Code tab
      await freshPage.click('.tab-btn[data-tab="code"]');
      const isPaneVisible = await freshPage.$eval('#tab-code', (el) => {
        const style = getComputedStyle(el);
        return el.classList.contains('active') && style.display !== 'none';
      });
      expect(isPaneVisible).toBe(true);

      const initialCode = await freshPage.$eval('#snippet-code', (el) => el.textContent ?? '');
      expect(initialCode).toContain("from 'tinymkdown'");
      expect(initialCode).toContain('const html = md(markdown).html();');

      // Toggle Core preset -> 0 modules
      await freshPage.click('#btn-modules');
      await freshPage.click('#preset-core');
      const coreCode = await freshPage.$eval('#snippet-code', (el) => el.textContent ?? '');
      expect(coreCode).toBe(
        "import { tinyMarkdown } from 'tinymkdown';\n\nconst md = tinyMarkdown();\nconst html = md(markdown).html();",
      );

      // Switch to GFM Safe preset -> preset tip + configurable module options
      await freshPage.click('#preset-gfm-safe');
      const gfmSafeCode = await freshPage.$eval('#snippet-code', (el) => el.textContent ?? '');
      expect(gfmSafeCode).toContain('matches the built-in `gfmSafe` preset');
      expect(gfmSafeCode).toContain('autolink({');
      expect(gfmSafeCode).toContain('// bareUrls: true, // default: true');

      // Toggle a module checkbox manually (toc) -> preset tip disappears, toc options appear
      await freshPage.click('#module-list input[data-module-id="toc"]');
      const customCode = await freshPage.$eval('#snippet-code', (el) => el.textContent ?? '');
      expect(customCode).not.toContain('matches the built-in `gfmSafe` preset');
      expect(customCode).toContain('toc({');
      expect(customCode).toContain('// minLevel: 2, // default: 2');

      // Close modules popover so toolbar/header buttons are clickable
      await freshPage.keyboard.press('Escape');

      // Header stats badge shows line count
      const headerStats = await freshPage.$eval('#header-stats', (el) => el.textContent?.trim() ?? '');
      expect(headerStats).toMatch(/^\d+ lines$/);

      // Light mode vs Dark mode computed background contrast check
      const lightBg = await freshPage.$eval('.code-snippet-view', (el) => getComputedStyle(el).backgroundColor);
      const themeBefore = await freshPage.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await freshPage.click('#btn-theme');
      await freshPage.waitForFunction(
        (prev) => document.documentElement.getAttribute('data-theme') !== prev,
        {},
        themeBefore,
      );
      const darkBg = await freshPage.$eval('.code-snippet-view', (el) => getComputedStyle(el).backgroundColor);
      expect(darkBg).not.toBe(lightBg);

      // Copy button copies exact snippet and updates label to 'Copied!'
      await freshPage.click('#btn-copy-snippet');
      const copied = await freshPage.evaluate(
        () => (window as unknown as { __copiedText?: string }).__copiedText,
      );
      expect(copied).toBe(customCode);
      const btnText = await freshPage.$eval('#btn-copy-snippet', (el) => el.textContent?.trim());
      expect(btnText).toBe('Copied!');

      expect(freshConsoleErrors).toEqual([]);
      expect(freshPageErrors).toEqual([]);
    } finally {
      await freshPage.close();
    }
  }, 20000);

  test('hero Read the Docs CTA, mobile nav Docs link, and footer Docs link behave across desktop and mobile viewports', async () => {
    const readDocsLinks = () =>
      page.evaluate(() => {
        const heroLink = Array.from(document.querySelectorAll('.hero-actions a')).find(
          (el) => el.textContent?.trim() === 'Read the Docs',
        );
        const desktopNavDocs = document.querySelector('.nav-links a[href="./docs/"]');
        const mobileNavDocs = document.querySelector('.nav-actions a.nav-mobile-docs');
        const footerDocs = document.querySelector('.footer-links a[href="./docs/"]');

        const isVisible = (el: Element | null) => {
          if (!el) return false;
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };

        return {
          heroHref: heroLink?.getAttribute('href') ?? null,
          heroVisible: isVisible(heroLink ?? null),
          desktopNavVisible: isVisible(desktopNavDocs),
          mobileNavHref: mobileNavDocs?.getAttribute('href') ?? null,
          mobileNavVisible: isVisible(mobileNavDocs),
          footerText: footerDocs?.textContent?.trim() ?? null,
        };
      });

    const originalViewport = page.viewport();
    try {
      // Desktop viewport (1280x800): hero CTA visible, desktop nav Docs visible, mobile nav Docs hidden
      await page.setViewport({ width: 1280, height: 800 });
      const desktop = await readDocsLinks();
      expect(desktop.heroHref).toBe('./docs/');
      expect(desktop.heroVisible).toBe(true);
      expect(desktop.desktopNavVisible).toBe(true);
      expect(desktop.mobileNavHref).toBe('./docs/');
      expect(desktop.mobileNavVisible).toBe(false);
      expect(desktop.footerText).toBe('Docs');

      // Mobile viewport (390x844): hero CTA visible, desktop nav collapsed, mobile nav Docs visible
      await page.setViewport({ width: 390, height: 844 });
      const mobile = await readDocsLinks();
      expect(mobile.heroHref).toBe('./docs/');
      expect(mobile.heroVisible).toBe(true);
      expect(mobile.desktopNavVisible).toBe(false);
      expect(mobile.mobileNavHref).toBe('./docs/');
      expect(mobile.mobileNavVisible).toBe(true);
    } finally {
      if (originalViewport) {
        await page.setViewport(originalViewport);
      }
    }
  });
});
