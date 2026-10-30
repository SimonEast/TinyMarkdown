import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

async function run() {
  console.log('--- Starting Headless UI Verification ---');
  const server = await createServer({
    server: { port: 5195 },
  });
  await server.listen();
  const url = 'http://localhost:5195';

  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  const pageErrors = [];
  page.on('pageerror', (err) => {
    console.error('Page error in browser:', err);
    pageErrors.push(err);
  });

  await page.goto(url, { waitUntil: 'networkidle0' });

  async function getMenuDisplay() {
    return page.$eval('#menu-modules', (el) => getComputedStyle(el).display);
  }

  async function isDropdownClassOpen() {
    return page.$eval('#dropdown-modules', (el) => el.classList.contains('open'));
  }

  // 1. Initial State
  const initialDisplay = await getMenuDisplay();
  const initialOpen = await isDropdownClassOpen();
  console.log(`1. Initial state: class open=${initialOpen}, computed display="${initialDisplay}"`);
  assert.equal(initialDisplay, 'none', 'Modules popover must initially be display: none');
  assert.equal(initialOpen, false, 'Modules dropdown must initially not have .open class');

  // 2. Click button to open
  await page.click('#btn-modules');
  const openDisplay = await getMenuDisplay();
  const openClass = await isDropdownClassOpen();
  console.log(`2. After click #btn-modules: class open=${openClass}, computed display="${openDisplay}"`);
  assert.equal(openDisplay, 'flex', 'Modules popover must be display: flex when open');
  assert.equal(openClass, true, 'Modules dropdown must have .open class');

  // 3. Click button again to close
  await page.click('#btn-modules');
  const closedDisplay = await getMenuDisplay();
  const closedClass = await isDropdownClassOpen();
  console.log(`3. After 2nd click #btn-modules: class open=${closedClass}, computed display="${closedDisplay}"`);
  assert.equal(closedDisplay, 'none', 'Modules popover must be display: none after toggle closed');
  assert.equal(closedClass, false, 'Modules dropdown must not have .open class');

  // 4a. Outside click closes: Textarea click
  await page.click('#btn-modules'); // open
  assert.equal(await getMenuDisplay(), 'flex');
  await page.click('#md-input'); // click outside in textarea
  const afterTextareaDisplay = await getMenuDisplay();
  console.log(`4a. After click outside on #md-input: computed display="${afterTextareaDisplay}"`);
  assert.equal(afterTextareaDisplay, 'none', 'Modules popover must close when clicking #md-input');

  // 4b. Outside click closes: Body click
  await page.click('#btn-modules'); // open
  assert.equal(await getMenuDisplay(), 'flex');
  await page.click('body', { offset: { x: 10, y: 10 } }); // click header/body space
  const afterBodyDisplay = await getMenuDisplay();
  console.log(`4b. After click outside on body: computed display="${afterBodyDisplay}"`);
  assert.equal(afterBodyDisplay, 'none', 'Modules popover must close when clicking outside on body');

  // 5. Inside clicks keep popover open
  await page.click('#btn-modules'); // open
  assert.equal(await getMenuDisplay(), 'flex');
  // Click on a preset button inside popover
  await page.click('#preset-core');
  assert.equal(await getMenuDisplay(), 'flex', 'Popover must stay open when clicking preset inside');
  // Click on a module item inside popover
  await page.click('.mod-item');
  const afterItemDisplay = await getMenuDisplay();
  console.log(`5. After clicking inside controls: computed display="${afterItemDisplay}"`);
  assert.equal(afterItemDisplay, 'flex', 'Popover must stay open when interacting with inside controls');

  // Close it via button click
  await page.click('#btn-modules');
  const finalClosedDisplay = await getMenuDisplay();
  console.log(`5b. After clicking #btn-modules again: computed display="${finalClosedDisplay}"`);
  assert.equal(finalClosedDisplay, 'none', 'Popover closes when clicking toggle button again');

  // 6. Verify Dark Mode styling
  console.log('6. Verifying Dark Mode and badge styling...');
  let currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (currentTheme !== 'dark') {
    await page.click('#btn-theme');
    currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  }
  assert.equal(currentTheme, 'dark', 'Dark theme attribute must be set');

  // Re-open modules menu to inspect badges in dark mode
  await page.click('#btn-modules');
  assert.equal(await getMenuDisplay(), 'flex');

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
  console.log('Dark mode badge computed styles:', JSON.stringify(badgeStyles, null, 2));

  // Verify badges are not using light mode bright pastel colors
  assert.notEqual(badgeStyles.pill?.bg, 'rgb(219, 234, 254)', 'Badge pill background should not be light pastel');
  assert.notEqual(badgeStyles.pillSuccess?.bg, 'rgb(220, 252, 231)', 'Badge success background should not be light pastel');
  assert.notEqual(badgeStyles.blockBadge?.bg, 'rgb(243, 232, 255)', 'Block badge background should not be light pastel');
  assert.notEqual(badgeStyles.inlineBadge?.bg, 'rgb(224, 242, 254)', 'Inline badge background should not be light pastel');

  // Verify both pill and mod-badge have rounded border-radius
  assert.equal(badgeStyles.pill?.radius, '999px', 'Badge pill should have rounded pill radius');
  assert.equal(badgeStyles.blockBadge?.radius, '999px', 'Block badge should have rounded pill radius');
  assert.equal(badgeStyles.inlineBadge?.radius, '999px', 'Inline badge should have rounded pill radius');

  // Close modules popover
  await page.click('#btn-modules');
  assert.equal(await getMenuDisplay(), 'none');

  // 7. Verify rendering with all modules enabled (including headerlessTables, tables, footnotes)
  console.log('7. Verifying render with all modules enabled...');
  await page.click('#btn-modules');
  await page.click('#preset-all');
  await page.click('#btn-modules');

  // Set markdown with headerless table and footnote
  const testMarkdown = '| --- | --- |\n| Status | Active[^1] |\n\n[^1]: Active status note';
  await page.$eval('#md-input', (el, val) => {
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, testMarkdown);

  // Brief pause for render cycle
  await new Promise((r) => setTimeout(r, 100));

  const renderedHtml = await page.$eval('#view-rendered', (el) => el.innerHTML);
  assert.ok(renderedHtml.includes('<table'), 'Rendered view must contain <table>');
  assert.ok(renderedHtml.includes('Status'), 'Rendered view must contain table cell Status');
  assert.ok(renderedHtml.includes('footnotes'), 'Rendered view must contain footnotes section');

  // Verify zero browser uncaught errors occurred
  assert.equal(pageErrors.length, 0, `Expected 0 page errors, got: ${pageErrors.map((e) => e.message).join(', ')}`);
  console.log('7. All modules rendered successfully with 0 browser errors.');

  console.log('--- ALL HEADLESS VERIFICATIONS PASSED SUCCESSFULLY ---');

  await browser.close();
  await server.close();
}

run().catch((e) => {
  console.error('VERIFICATION FAILED:', e);
  process.exit(1);
});
