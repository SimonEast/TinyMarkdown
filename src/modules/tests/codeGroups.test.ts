import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { codeGroups } from '../codeGroups';
import { codeBlocks } from '../codeBlocks';
import { containers } from '../containers';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { htmlUnrestricted } from '../htmlUnrestricted';

describe('codeGroups plugin', () => {
  const md = tinyMarkdown(codeGroups(), codeBlocks);
  const mdWithContainers = tinyMarkdown(
    codeGroups(),
    codeBlocks,
    containers(),
    inlineCode,
    bold,
    italics
  );

  test('renders basic VitePress code-group with zero-JS radio tabs', () => {
    const input = [
      '::: code-group',
      '```sh [npm]',
      'npm install tinymkdown',
      '```',
      '```sh [pnpm]',
      'pnpm add tinymkdown',
      '```',
      ':::',
    ].join('\n');

    expect(md(input).html()).toBe(
      [
        '<div class="vp-code-group">',
        '<input type="radio" name="vp-cg-0" id="vp-cg-0-0" class="vp-code-group-radio" checked="checked">',
        '<input type="radio" name="vp-cg-0" id="vp-cg-0-1" class="vp-code-group-radio">',
        '<div class="tabs">',
        '<label for="vp-cg-0-0">npm</label>',
        '<label for="vp-cg-0-1">pnpm</label>',
        '</div>',
        '<div class="blocks">',
        '<div class="vp-code-group-panel">',
        '<pre><code class="language-sh">npm install tinymkdown\n</code></pre>',
        '</div>',
        '<div class="vp-code-group-panel">',
        '<pre><code class="language-sh">pnpm add tinymkdown\n</code></pre>',
        '</div>',
        '</div>',
        '</div>',
      ].join('\n')
    );
  });

  test.each([
    ['language fallback when [title] omitted', '```ts\nconst a = 1;\n```', 'ts', 'language-ts'],
    ['Tab N fallback when both omitted', '```\nplain\n```', 'Tab 1', ''],
    ['empty bracket label falls back to language', '```js []\nconst x = 1;\n```', 'js', 'language-js'],
    ['empty bracket label with no language falls back to Tab N', '``` [   ]\nplain\n```', 'Tab 1', ''],
    ['tilde fence with bracket label', '~~~py [app.py]\nprint(1)\n~~~', 'app.py', 'language-py'],
    ['unmatched open bracket keeps info string as label', '```js [unclosed\nconst x = 1;\n```', 'js', 'language-js'],
  ])('label extraction: %s', (_, fence, expectedLabel, expectedClass) => {
    const html = md(`::: code-group\n${fence}\n:::`).html();
    expect(html).toContain(`<label for="vp-cg-0-0">${expectedLabel}</label>`);
    if (expectedClass) {
      expect(html).toContain(`<code class="${expectedClass}">`);
    } else {
      expect(html).toContain('<code>');
    }
  });

  test('strips [title] token from inner fenced block info string', () => {
    const input = '::: code-group\n```js [config.js]\nexport default {};\n```\n:::';
    const html = md(input).html();
    expect(html).toContain('<label for="vp-cg-0-0">config.js</label>');
    expect(html).toContain('<pre><code class="language-js">export default {};\n</code></pre>');
    expect(html).not.toContain('[config.js]');
  });

  test('handles blank lines between and inside inner fenced code blocks', () => {
    const input = [
      '::: code-group',
      '',
      '```js [a.js]',
      'const a = 1;',
      '',
      'const b = 2;',
      '```',
      '',
      '```ts [b.ts]',
      'const c: number = 3;',
      '```',
      '',
      ':::',
    ].join('\n');

    const html = md(input).html();
    expect(html).toContain('<label for="vp-cg-0-0">a.js</label>');
    expect(html).toContain('<label for="vp-cg-0-1">b.ts</label>');
    expect(html).toContain('const a = 1;\n\nconst b = 2;\n');
    expect(html).toContain('const c: number = 3;\n');
  });

  test('supports longer :::: code-group fences wrapping literal ::: blocks', () => {
    const input = [
      ':::: code-group',
      '```md [callout.md]',
      '::: info',
      'Inside code fence',
      ':::',
      '```',
      '::::',
    ].join('\n');

    const html = mdWithContainers(input).html();
    expect(html).toContain('<label for="vp-cg-0-0">callout.md</label>');
    expect(html).toContain('::: info\nInside code fence\n:::\n');
    expect(html).not.toContain('custom-block');
  });

  test('supports compact :::code-group syntax and up to 3 leading spaces', () => {
    const input = [
      '   :::code-group   ',
      '   ```js [index.js]',
      '   console.log(1);',
      '   ```',
      '   :::   ',
    ].join('\n');

    const html = md(input).html();
    expect(html).toContain('<div class="vp-code-group">');
    expect(html).toContain('<label for="vp-cg-0-0">index.js</label>');
  });

  test('scopes multiple code groups with distinct radio name and id prefixes', () => {
    const input = [
      '::: code-group',
      '```js [a.js]',
      '1',
      '```',
      ':::',
      '',
      '::: code-group',
      '```js [b.js]',
      '2',
      '```',
      ':::',
    ].join('\n');

    const html = md(input).html();
    expect(html).toContain('name="vp-cg-0" id="vp-cg-0-0"');
    expect(html).toContain('name="vp-cg-1" id="vp-cg-1-0"');
  });

  test('supports valid custom idPrefix and falls back on unsafe idPrefix', () => {
    const customMd = tinyMarkdown(codeGroups({ idPrefix: 'docs-cg-' }), codeBlocks);
    expect(customMd('::: code-group\n```js [a]\n1\n```\n:::').html()).toContain(
      'name="docs-cg-0" id="docs-cg-0-0"'
    );

    const unsafeMd = tinyMarkdown(codeGroups({ idPrefix: '"><script>alert(1)</script>' }), codeBlocks);
    const unsafeHtml = unsafeMd('::: code-group\n```js [a]\n1\n```\n:::').html();
    expect(unsafeHtml).toContain('name="vp-cg-0" id="vp-cg-0-0"');
    expect(unsafeHtml).not.toContain('<script>');
  });

  test('auto-closes unclosed code-group and unclosed inner fence at EOF', () => {
    const input = '::: code-group\n```js [unclosed.js]\nconst x = 1;';
    const html = md(input).html();
    expect(html).toContain('<div class="vp-code-group">');
    expect(html).toContain('<label for="vp-cg-0-0">unclosed.js</label>');
    expect(html).toContain('<pre><code class="language-js">const x = 1;\n</code></pre>');
    expect(html.endsWith('</div>')).toBe(true);
  });

  test('empty code-group emits no broken tab container', () => {
    expect(md('::: code-group\n:::').html()).toBe('');
  });

  test('preserves surrounding paragraphs and composes with containers', () => {
    const input = [
      'Before **text**.',
      '',
      '::: code-group',
      '```js [a.js]',
      '1',
      '```',
      ':::',
      '',
      '::: tip Note',
      'After group.',
      ':::',
    ].join('\n');

    const html = mdWithContainers(input).html();
    expect(html).toContain('<p>Before <strong>text</strong>.</p>');
    expect(html).toContain('<div class="vp-code-group">');
    expect(html).toContain('<div class="custom-block tip">');
  });

  describe('security', () => {
    test('HTML-escapes untrusted XSS payloads in tab labels', () => {
      const input = [
        '::: code-group',
        '```js [<script>alert(1)</script>]',
        '1',
        '```',
        '```js [<img src=x onerror=alert(1)>]',
        '2',
        '```',
        '```js [a & b]',
        '3',
        '```',
        ':::',
      ].join('\n');

      const unsafePluginMd = tinyMarkdown(codeGroups(), codeBlocks, htmlUnrestricted, bold, italics);
      const html = unsafePluginMd(input).html();
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).toContain('a &amp; b');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img');
    });

    test('prevents inline formatting hooks from mutating raw tab labels', () => {
      const input = '::: code-group\n```js [config_dev.js *raw*]\n1\n```\n:::';
      const html = mdWithContainers(input).html();
      expect(html).toContain('<label for="vp-cg-0-0">config_dev.js *raw*</label>');
      expect(html).not.toContain('<em>');
    });

    test('never uses user-supplied tab labels for DOM id or name attributes', () => {
      const input = [
        '::: code-group',
        '```js [__proto__]',
        '1',
        '```',
        '```js [location]',
        '2',
        '```',
        ':::',
      ].join('\n');

      const html = md(input).html();
      expect(html).toContain('name="vp-cg-0" id="vp-cg-0-0"');
      expect(html).toContain('name="vp-cg-0" id="vp-cg-0-1"');
      expect(html).not.toContain('id="__proto__"');
      expect(html).not.toContain('id="location"');
    });

    test('neutralizes sentinel injection attempts inside labels and code blocks', () => {
      const input = '::: code-group\n```js [\u001A0\u001A]\n\u001A0\u001A\n```\n:::';
      const html = md(input).html();
      expect(html).not.toContain('\u001A');
    });

    test('processes large adversarial inputs in linear O(N) time (< 50ms)', () => {
      const manyBrackets = '::: code-group\n```js ' + '['.repeat(20000) + '\ncode\n```\n:::';
      const start = performance.now();
      const html = md(manyBrackets).html();
      const elapsed = performance.now() - start;
      expect(html).toContain('<div class="vp-code-group">');
      expect(elapsed).toBeLessThan(50);
    });
  });
});
