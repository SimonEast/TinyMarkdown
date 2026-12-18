import { describe, expect, test, vi } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { frontmatter } from '../frontmatter';
import { headings } from '../headings';
import { hr } from '../hr';
import { codeBlocks } from '../codeBlocks';
import { blockquotes } from '../blockquotes';
import { lists } from '../lists';
import { tables } from '../tables';
import { bold } from '../bold';
import { links } from '../links';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { basicPreset, standardPreset } from '../../presets';
import type { BlockHook, ParseContext } from '../../types';

describe('frontmatter module', () => {
  describe('YAML and TOML stripping (happy path & edge cases)', () => {
    const md = tinyMarkdown(frontmatter(), headings, hr, bold);

    test.each([
      [
        'YAML frontmatter with blank line before body',
        '---\ntitle: Hello\nauthor: Simon\n---\n\n# Heading\n\nBody **text**.',
        '<h1>Heading</h1>\n<p>Body <strong>text</strong>.</p>',
      ],
      [
        'YAML frontmatter immediately followed by body (no blank line)',
        '---\ntitle: Hello\n---\n# Heading',
        '<h1>Heading</h1>',
      ],
      [
        'YAML frontmatter closed by YAML document-end marker (...)',
        '---\ntitle: Hello\ndraft: false\n...\n\nParagraph',
        '<p>Paragraph</p>',
      ],
      [
        'YAML frontmatter with bare key (nested mapping/sequence)',
        '---\ntags:\n  - a\n  - b\n---\n\nBody',
        '<p>Body</p>',
      ],
      [
        'YAML frontmatter with quoted key and leading comment',
        '---\n# metadata comment\n"my-key": value\n---\n\nBody',
        '<p>Body</p>',
      ],
      [
        'YAML frontmatter with comments only is treated as empty frontmatter',
        '---\n# just a comment\n---\n\nBody',
        '<p>Body</p>',
      ],
      [
        'TOML frontmatter (+++ ... +++)',
        '+++\ntitle = "Hello"\nweight = 10\n+++\n\n# TOML Post',
        '<h1>TOML Post</h1>',
      ],
      [
        'TOML frontmatter with table header only',
        '+++\n[section]\n+++\n\nBody',
        '<p>Body</p>',
      ],
      [
        'TOML frontmatter immediately followed by body',
        '+++\ntitle = "Hello"\n+++\nBody',
        '<p>Body</p>',
      ],
      [
        'empty YAML frontmatter (---\\n---)',
        '---\n---\nHello',
        '<p>Hello</p>',
      ],
      [
        'empty TOML frontmatter (+++\\n+++)',
        '+++\n+++\nHello',
        '<p>Hello</p>',
      ],
      [
        'frontmatter-only document returns empty HTML',
        '---\ntitle: Only metadata\n---',
        '',
      ],
      [
        'frontmatter followed only by whitespace returns empty HTML',
        '---\ntitle: Only metadata\n---\n   \n\t\n',
        '',
      ],
      [
        'YAML frontmatter containing blank lines inside',
        '---\ntitle: Multi-section\n\ntags:\n  - a\n  - b\n---\n\nAfter',
        '<p>After</p>',
      ],
      [
        'TOML frontmatter containing blank lines inside',
        '+++\ntitle = "Multi"\n\n[author]\nname = "Simon"\n+++\n\nAfter',
        '<p>After</p>',
      ],
      [
        'trailing spaces and tabs on opening and closing delimiters',
        '---  \t \ntitle: Spaces\n--- \t  \n\nBody',
        '<p>Body</p>',
      ],
      [
        'trailing spaces on YAML ... closing delimiter',
        '---\ntitle: Dots\n...   \t\nBody',
        '<p>Body</p>',
      ],
      [
        'trailing spaces on TOML +++ delimiters',
        '+++ \t\ntitle = "Spaces"\n+++  \nBody',
        '<p>Body</p>',
      ],
      [
        'CRLF (\\r\\n) line endings',
        '---\r\ntitle: Windows\r\n---\r\n\r\nHello\r\nworld',
        '<p>Hello\nworld</p>',
      ],
      [
        'CR (\\r) line endings',
        '---\rtitle: Classic\r---\r\rHello',
        '<p>Hello</p>',
      ],
      [
        'leading UTF-8 BOM (\\uFEFF) with YAML frontmatter',
        '\uFEFF---\ntitle: BOM\n---\nHello',
        '<p>Hello</p>',
      ],
      [
        'leading UTF-8 BOM (\\uFEFF) with TOML frontmatter',
        '\uFEFF+++\ntitle = "BOM"\n+++\nHello',
        '<p>Hello</p>',
      ],
      [
        'document without frontmatter passes through unchanged',
        '# Just a heading\n\nJust a paragraph.',
        '<h1>Just a heading</h1>\n<p>Just a paragraph.</p>',
      ],
    ])('%s', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejects leading horizontal-rule Markdown banners without YAML/TOML entries (Ticket #85)', () => {
    test.each([
      [
        'markdown-it demo Advertisement banner between --- rules',
        '---\n__Advertisement :)__\n\n- __[pica](https://example.com)__ - fast image resize.\n\nYou will like those projects!\n\n---',
        '<hr>\n<p><strong>Advertisement :)</strong></p>\n<ul>\n<li><strong><a href="https://example.com">pica</a></strong> - fast image resize.</li>\n</ul>\n<p>You will like those projects!</p>\n<hr>',
      ],
      [
        'simple bold banner wrapped in ---',
        '---\n__Banner__\n---',
        '<hr>\n<p><strong>Banner</strong></p>\n<hr>',
      ],
      [
        'bare URL inside --- does not falsely match YAML key:value',
        '---\nhttps://example.com/path\n---',
        '<hr>\n<p>https://example.com/path</p>\n<hr>',
      ],
      [
        'prose inside +++ without key = value or [table]',
        '+++\nJust plain prose\n[link](https://example.com)\n+++',
        '<p>+++\nJust plain prose\n<a href="https://example.com">link</a>\n+++</p>',
      ],
    ])('%s', (_label, input, expected) => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ onFrontmatter }), hr, lists, bold, links);

      expect(md(input).html()).toBe(expected);
      expect(onFrontmatter).not.toHaveBeenCalled();
    });
  });

  describe('onFrontmatter callback', () => {
    test.each([
      [
        'YAML with ---',
        '---\ntitle: Hello\nauthor: Simon\n---\nBody',
        'title: Hello\nauthor: Simon',
        'yaml' as const,
      ],
      [
        'YAML with ...',
        '---\nkey: value\n...\nBody',
        'key: value',
        'yaml' as const,
      ],
      [
        'TOML with +++',
        '+++\ntitle = "Hello"\n+++\nBody',
        'title = "Hello"',
        'toml' as const,
      ],
      [
        'empty YAML block',
        '---\n---\nBody',
        '',
        'yaml' as const,
      ],
      [
        'YAML with internal blank line',
        '---\na: 1\n\nb: 2\n---\nBody',
        'a: 1\n\nb: 2',
        'yaml' as const,
      ],
      [
        'CRLF normalized to LF in raw callback payload',
        '---\r\na: 1\r\nb: 2\r\n---\r\nBody',
        'a: 1\nb: 2',
        'yaml' as const,
      ],
      [
        'BOM stripped before YAML delimiter',
        '\uFEFF---\na: 1\n---\nBody',
        'a: 1',
        'yaml' as const,
      ],
    ])('invokes callback with exact raw text and format: %s', (_label, input, expectedRaw, expectedFormat) => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ onFrontmatter }));

      expect(md(input).html()).toBe('<p>Body</p>');
      expect(onFrontmatter).toHaveBeenCalledTimes(1);
      expect(onFrontmatter).toHaveBeenCalledWith(expectedRaw, expectedFormat);
    });

    test('is stateless across multiple md() invocations', () => {
      const captured: Array<[string, 'yaml' | 'toml']> = [];
      const md = tinyMarkdown(
        frontmatter({ onFrontmatter: (raw, format) => captured.push([raw, format]) })
      );

      expect(md('---\na: 1\n---\nFirst').html()).toBe('<p>First</p>');
      expect(md('No frontmatter').html()).toBe('<p>No frontmatter</p>');
      expect(md('+++\nb = 2\n+++\nThird').html()).toBe('<p>Third</p>');

      expect(captured).toEqual([
        ['a: 1', 'yaml'],
        ['b = 2', 'toml'],
      ]);
    });
  });

  describe('formats option', () => {
    test('formats: ["yaml"] strips YAML and leaves TOML untouched', () => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ formats: ['yaml'], onFrontmatter }));

      expect(md('---\na: 1\n---\nBody').html()).toBe('<p>Body</p>');
      expect(md('+++\na = 1\n+++\nBody').html()).toBe('<p>+++\na = 1\n+++\nBody</p>');
      expect(onFrontmatter).toHaveBeenCalledTimes(1);
      expect(onFrontmatter).toHaveBeenCalledWith('a: 1', 'yaml');
    });

    test('formats: ["toml"] strips TOML and leaves YAML --- for hr', () => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ formats: ['toml'], onFrontmatter }), hr);

      expect(md('+++\na = 1\n+++\nBody').html()).toBe('<p>Body</p>');
      expect(md('---\na: 1\n---\nBody').html()).toBe('<hr>\n<p>a: 1</p>\n<hr>\n<p>Body</p>');
      expect(onFrontmatter).toHaveBeenCalledTimes(1);
      expect(onFrontmatter).toHaveBeenCalledWith('a = 1', 'toml');
    });

    test('formats: [] disables both formats', () => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ formats: [], onFrontmatter }));

      expect(md('---\na: 1\n---\nBody').html()).toBe('<p>---\na: 1\n---\nBody</p>');
      expect(md('+++\na = 1\n+++\nBody').html()).toBe('<p>+++\na = 1\n+++\nBody</p>');
      expect(onFrontmatter).not.toHaveBeenCalled();
    });
  });

  describe('unclosed delimiters & mismatched delimiters', () => {
    test.each([
      [
        'unclosed YAML --- leaves document intact for hr/paragraphs',
        '---\ntitle: Unclosed\n\nBody paragraph',
        '<hr>\n<p>title: Unclosed</p>\n<p>Body paragraph</p>',
      ],
      [
        'single-line --- is handled as hr, not frontmatter',
        '---',
        '<hr>',
      ],
      [
        'unclosed TOML +++ leaves document intact',
        '+++\ntitle = "Unclosed"\n\nBody',
        '<p>+++\ntitle = "Unclosed"</p>\n<p>Body</p>',
      ],
      [
        'TOML +++ cannot be closed by YAML --- or ...',
        '+++\ntitle = "Mismatch"\n---\n...\nBody',
        '<p>+++\ntitle = "Mismatch"</p>\n<hr>\n<p>...\nBody</p>',
      ],
      [
        'YAML --- cannot be closed by TOML +++',
        '---\ntitle: Mismatch\n+++\nBody',
        '<hr>\n<p>title: Mismatch\n+++\nBody</p>',
      ],
    ])('%s', (_label, input, expected) => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ onFrontmatter }), hr);

      expect(md(input).html()).toBe(expected);
      expect(onFrontmatter).not.toHaveBeenCalled();
    });
  });

  describe('non-interference with hr, setext headings, and downstream block plugins', () => {
    test.each([
      [
        'mid-document --- horizontal rule is preserved',
        'Intro\n\n---\n\nOutro',
        '<p>Intro</p>\n<hr>\n<p>Outro</p>',
        false,
      ],
      [
        'setext h2 heading at top of document is preserved',
        'My Heading\n---\n\nBody',
        '<h2>My Heading</h2>\n<p>Body</p>',
        false,
      ],
      [
        'frontmatter followed by mid-document hr and setext h2',
        '---\ntitle: Post\n---\n\nIntro\n\n---\n\nSubheading\n---',
        '<p>Intro</p>\n<hr>\n<h2>Subheading</h2>',
        true,
      ],
      [
        'indented --- at start of document is NOT frontmatter (left for hr/headings)',
        '   ---\ntitle: Indented\n   ---',
        '<hr>\n<h2>title: Indented</h2>',
        false,
      ],
      [
        '4-dash ---- is NOT YAML frontmatter (left for hr/headings)',
        '----\ntitle: Four dashes\n----',
        '<hr>\n<h2>title: Four dashes</h2>',
        false,
      ],
      [
        'opening --- with trailing text is NOT frontmatter (left for headings)',
        '--- not frontmatter\ntitle: Hi\n---',
        '<h2>--- not frontmatter\ntitle: Hi</h2>',
        false,
      ],
    ])('%s', (_label, input, expected, expectCallback) => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(frontmatter({ onFrontmatter }), headings, hr);
      expect(md(input).html()).toBe(expected);
      expect(onFrontmatter).toHaveBeenCalledTimes(expectCallback ? 1 : 0);
    });

    test('runs before all downstream block plugins regardless of registration order', () => {
      // Register frontmatter LAST to verify priority 5 beats codeBlocks (20), blockquotes (25), headings (30), hr (35), tables (40), lists (50)
      const md = tinyMarkdown(codeBlocks, blockquotes, headings, hr, tables, lists, frontmatter());
      const input = [
        '---',
        'title: Priority Test',
        'code: ```js',
        'quote: > hello',
        '---',
        '',
        '# Title',
        '',
        '> Quote',
        '',
        '- item 1',
        '- item 2',
        '',
        '```js',
        'const x = 1;',
        '```',
      ].join('\n');

      expect(md(input).html()).toBe(
        '<h1>Title</h1>\n<blockquote>\n<p>Quote</p>\n</blockquote>\n<ul>\n<li>item 1</li>\n<li>item 2</li>\n</ul>\n<pre><code class="language-js">const x = 1;\n</code></pre>'
      );
    });

    test('is strictly opt-in and not included in basicPreset or standardPreset', () => {
      const input = '---\ntitle: Raw\n---\n\nBody';
      const mdBasic = tinyMarkdown(basicPreset);
      const mdStandard = tinyMarkdown(standardPreset);

      expect(mdBasic(input).html()).toContain('title: Raw');
      expect(mdStandard(input).html()).toContain('title: Raw');
    });
  });

  describe('security & XSS isolation', () => {
    test('stripped frontmatter never enters HTML even with htmlUnrestricted enabled', () => {
      const onFrontmatter = vi.fn();
      const md = tinyMarkdown(htmlUnrestricted, frontmatter({ onFrontmatter }));
      const input = [
        '---',
        'xss: <script>alert(1)</script>',
        'img: <img src=x onerror=alert(1)>',
        'url: javascript:alert(1)',
        '---',
        '',
        'Safe body',
      ].join('\n');

      const html = md(input).html();
      expect(html).toBe('<p>Safe body</p>');
      expect(html).not.toContain('<script');
      expect(html).not.toContain('onerror');
      expect(html).not.toContain('javascript:');
      expect(onFrontmatter).toHaveBeenCalledTimes(1);
    });

    test('rejected non-frontmatter banner still escapes raw HTML payloads', () => {
      const md = tinyMarkdown(frontmatter(), hr);
      const html = md('---\n<script>alert(1)</script>\n---').html();
      expect(html).toBe('<hr>\n<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>\n<hr>');
      expect(html).not.toContain('<script>');
    });

    test('sentinel \\u001A and prototype-pollution keys inside frontmatter are safe', () => {
      const captured: string[] = [];
      const md = tinyMarkdown(frontmatter({ onFrontmatter: (raw) => captured.push(raw) }));
      const input = [
        '---',
        '__proto__: { polluted: true }',
        'constructor: evil',
        'sentinel: \u001A0\u001A',
        '---',
        '',
        'Clean',
      ].join('\n');

      expect(md(input).html()).toBe('<p>Clean</p>');
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      // Engine Phase 1 strips \u001A before Phase 2
      expect(captured[0]).not.toContain('\u001A');
    });
  });

  describe('ReDoS & algorithmic complexity (< 500ms budget)', () => {
    test.each([
      ['unclosed 50k-char document', '---\n' + 'a'.repeat(50_000)],
      ['50k-char non-key line inside closed ---', '---\n' + 'a'.repeat(50_000) + '\n---'],
      ['50k-char TOML non-table bracket line', '+++\n[' + 'a'.repeat(50_000) + '\n+++'],
      ['10,000 near-miss closing lines', '---\n' + '---x\n'.repeat(10_000)],
      ['50,000 trailing spaces on opening line', '---' + ' '.repeat(50_000) + 'x\n---'],
      ['50,000 trailing spaces on closing candidate', '---\n---' + ' '.repeat(50_000) + 'x'],
      ['50,000 blank lines inside frontmatter', '---\n' + '\n'.repeat(50_000) + '---\nBody'],
      ['10,000 blank lines with spaces after frontmatter', '---\na: 1\n---\n' + '   \n'.repeat(10_000) + 'End'],
    ])('%s completes in < 500ms', (_label, input) => {
      const md = tinyMarkdown(frontmatter());
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('direct hook invocation fallbacks', () => {
    const hook = frontmatter()[0] as BlockHook;
    const minimalContext: ParseContext = {
      stash: (html) => html,
      data: new Map(),
    };

    test('returns empty blocks unchanged', () => {
      expect(hook.transform([], minimalContext)).toEqual([]);
    });

    test('returns non-paragraph leading block unchanged', () => {
      const blocks = [['hr'] as const];
      expect(hook.transform([['hr']], minimalContext)).toEqual(blocks);
    });

    test('falls back to reconstructing source from blocks when context.raw is absent', () => {
      const onFrontmatter = vi.fn();
      const directHook = frontmatter({ onFrontmatter })[0] as BlockHook;
      const result = directHook.transform(
        [
          ['p', '---\ntitle: Direct'],
          ['p', 'author: Test\n---'],
          ['p', 'Body'],
        ],
        minimalContext
      );
      expect(result).toEqual([['p', 'Body', undefined]]);
      expect(onFrontmatter).toHaveBeenCalledWith('title: Direct\n\nauthor: Test', 'yaml');
    });
  });
});
