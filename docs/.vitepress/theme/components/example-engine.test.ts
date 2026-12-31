import { describe, expect, test } from 'vitest';
import {
  buildSandboxedSrcdoc,
  createExampleStream,
  generateExampleCode,
  isUnsafeRawHtmlConfig,
  renderExampleMarkdown,
} from './example-engine';

describe('example-engine', () => {
  describe('presets', () => {
    test.each([
      ['basic', '**bold**', '<strong>bold</strong>'],
      ['standard', '- one\n- two', '<ul>'],
      ['qa', '~~old~~', '<del>old</del>'],
      ['gfmSafe', '- [x] done', 'type="checkbox"'],
      ['gfm', '<span>ok</span>', '<span>ok</span>'],
      ['commonmark', '***em***', '<em><strong>em</strong></em>'],
      ['vitepress', '::: tip\nhi\n:::', 'tip'],
    ] as const)('renders preset "%s"', (preset, input, expected) => {
      const result = renderExampleMarkdown(input, { preset });
      expect(result.html).toContain(expected);
    });
  });

  describe('custom modules & factory options', () => {
    test('renders custom module list without a preset', () => {
      const result = renderExampleMarkdown('Hello **world** and *friends*', {
        modules: ['bold', 'italics'],
      });
      expect(result.html).toBe('<p>Hello <strong>world</strong> and <em>friends</em></p>');
      expect(result.isUnsafeRawHtml).toBe(false);
    });

    test('passes options to brs({ breaks: true })', () => {
      const result = renderExampleMarkdown('line 1\nline 2', {
        modules: ['brs'],
        moduleOptions: { brs: { breaks: true } },
      });
      expect(result.html).toContain('<br>');
    });

    test('passes options to headingIds({ prefix })', () => {
      const result = renderExampleMarkdown('# Hello World', {
        modules: ['headings', 'headingIds'],
        moduleOptions: { headingIds: { prefix: 'user-' } },
      });
      expect(result.html).toContain('id="user-hello-world"');
    });

    test('passes options to safeOutput({ targetBlank, nofollow })', () => {
      const result = renderExampleMarkdown('[link](https://example.com)', {
        modules: ['links', 'safeOutput'],
        moduleOptions: { safeOutput: { targetBlank: true, nofollow: true } },
      });
      expect(result.html).toContain('target="_blank"');
      expect(result.html).toContain('nofollow');
    });

    test('renders commonmarkSpec with htmlEntities safely when allowRawHtml is false', () => {
      const result = renderExampleMarkdown('&copy; <script>alert(1)</script>', {
        modules: ['commonmarkSpec', 'htmlEntities'],
        moduleOptions: { commonmarkSpec: { allowRawHtml: false } },
      });
      expect(result.html).toContain('©');
      expect(result.html).not.toContain('<script>');
      expect(result.isUnsafeRawHtml).toBe(false);
    });
  });

  describe('XSS safety & unsafe raw HTML detection', () => {
    test('escapes <script> and neutralizes javascript: URLs by default', () => {
      const result = renderExampleMarkdown(
        '<script>alert(1)</script> [x](javascript:alert(1))',
        { preset: 'gfmSafe' },
      );
      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&lt;script&gt;');
      expect(result.html).not.toContain('href="javascript:');
      expect(result.isUnsafeRawHtml).toBe(false);
      expect(result.warning).toBeUndefined();
    });

    test.each([
      [{ preset: 'basic' }, false],
      [{ preset: 'standard' }, false],
      [{ preset: 'qa' }, false],
      [{ preset: 'gfmSafe' }, false],
      [{ preset: 'gfm' }, true],
      [{ preset: 'commonmark' }, true],
      [{ preset: 'vitepress' }, true],
      [{ modules: ['bold', 'htmlUnrestricted'] }, true],
      [{ modules: ['commonmarkSpec'] }, false],
      [
        {
          modules: ['commonmarkSpec'],
          moduleOptions: { commonmarkSpec: { allowRawHtml: false } },
        },
        false,
      ],
      [
        {
          modules: ['commonmarkSpec'],
          moduleOptions: { commonmarkSpec: { allowRawHtml: true } },
        },
        true,
      ],
      [
        {
          modules: ['commonmarkSpec'],
          moduleOptions: { commonmarkSpec: { allowAnyScheme: false } },
        },
        false,
      ],
      [
        {
          modules: ['commonmarkSpec'],
          moduleOptions: { commonmarkSpec: { allowAnyScheme: true } },
        },
        true,
      ],
    ] as const)('isUnsafeRawHtmlConfig(%j) === %s', (config, expected) => {
      expect(isUnsafeRawHtmlConfig(config)).toBe(expected);
      const rendered = renderExampleMarkdown('hello', config);
      expect(rendered.isUnsafeRawHtml).toBe(expected);
      expect(Boolean(rendered.warning)).toBe(expected);
    });

    test('buildSandboxedSrcdoc wraps rendered HTML safely in an HTML document', () => {
      const doc = buildSandboxedSrcdoc('<p>Hello <b>world</b></p>');
      expect(doc).toContain('<!doctype html>');
      expect(doc).toContain('<p>Hello <b>world</b></p>');
    });
  });

  describe('KaTeX math rendering', () => {
    test('renders inline and display math with katex: true and trust: false', () => {
      const result = renderExampleMarkdown('Euler: $e^{i\\pi}+1=0$\n\n$$x^2 + y^2 = z^2$$', {
        preset: 'gfmSafe',
        katex: true,
      });
      expect(result.html).toContain('katex');
      expect(result.html).toContain('katex-display');
    });

    test('does not execute unsafe KaTeX commands when trust is false', () => {
      const result = renderExampleMarkdown('$\\href{javascript:alert(1)}{click}$', {
        preset: 'gfmSafe',
        katex: true,
      });
      expect(result.html).not.toContain('href="javascript:');
    });
  });

  describe('generateExampleCode', () => {
    test('generates concise snippet for a standalone preset', () => {
      const code = generateExampleCode({ preset: 'gfmSafe' });
      expect(code).toContain("import { gfmSafe } from 'tinymkdown/presets';");
      expect(code).toContain('gfmSafe(');
    });

    test('generates snippet for custom modules with options', () => {
      const code = generateExampleCode({
        modules: ['headings', 'headingIds', 'brs'],
        moduleOptions: {
          headingIds: { prefix: 'doc-' },
          brs: { breaks: true },
        },
      });
      expect(code).toContain("import { tinyMarkdown, headings, headingIds, brs } from 'tinymkdown';");
      expect(code).toContain("headingIds({ prefix: 'doc-' })");
      expect(code).toContain('brs({ breaks: true })');
    });

    test('generates snippet combining preset and KaTeX math', () => {
      const code = generateExampleCode({ preset: 'gfmSafe', katex: true });
      expect(code).toContain("import { tinyMarkdown, math } from 'tinymkdown';");
      expect(code).toContain("import { gfmSafe } from 'tinymkdown/presets';");
      expect(code).toContain("import katex from 'katex';");
      expect(code).toContain('trust: false');
      expect(code).toContain('maxSize: 20');
      expect(code).toContain('throwOnError: false');
    });
  });

  describe('streaming auto-heal', () => {
    test('heals unclosed bold, inline code, and links when autoHeal is enabled', () => {
      const healed = createExampleStream({ preset: 'gfmSafe' }, true);
      healed.append('Hello **bol');
      expect(healed.html()).toContain('<strong>bol</strong>');

      healed.reset();
      healed.append('See [docs](https://example.co');
      expect(healed.html()).toContain('See docs');
      expect(healed.html()).not.toContain('[docs](');

      healed.reset();
      healed.append('Run `npm ru');
      expect(healed.html()).toContain('<code>npm ru</code>');
    });

    test('leaves unclosed bold raw when autoHeal is disabled', () => {
      const raw = createExampleStream({ preset: 'gfmSafe' }, false);
      raw.append('Hello **bol');
      expect(raw.html()).toContain('**bol');
      expect(raw.html()).not.toContain('<strong>');
    });
  });
});
