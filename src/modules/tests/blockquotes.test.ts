import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { blockquotes } from '../blockquotes';
import { headings } from '../headings';
import { hr } from '../hr';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';

describe('blockquotes plugin', () => {
  const md = tinyMarkdown(blockquotes);

  test.each([
    // Single-line blockquote
    ['> Single quote', '<blockquote>\n<p>Single quote</p>\n</blockquote>'],
    // Multi-line blockquote (same paragraph)
    ['> Line 1\n> Line 2', '<blockquote>\n<p>Line 1\nLine 2</p>\n</blockquote>'],
    // Multi-paragraph blockquote
    ['> Para 1\n>\n> Para 2', '<blockquote>\n<p>Para 1</p>\n<p>Para 2</p>\n</blockquote>'],
    // Prefix without space
    ['>NoSpace', '<blockquote>\n<p>NoSpace</p>\n</blockquote>'],
    // Indented prefix (0-3 spaces)
    ['   > Indented quote', '<blockquote>\n<p>Indented quote</p>\n</blockquote>'],
    // Empty blockquotes (CommonMark §5.1)
    ['>', '<blockquote></blockquote>'],
    ['> ', '<blockquote></blockquote>'],
    ['>\n>', '<blockquote></blockquote>'],
    ['> >', '<blockquote>\n<blockquote></blockquote>\n</blockquote>'],
    // Leading/trailing empty quote lines trimmed around content
    ['>\n> foo\n>', '<blockquote>\n<p>foo</p>\n</blockquote>'],
  ])('parses blockquote: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('nested blockquotes (2 levels)', () => {
    const input = '> Level 1\n>> Level 2';
    expect(md(input).html()).toBe(
      '<blockquote>\n' +
      '<p>Level 1</p>\n' +
      '<blockquote>\n' +
      '<p>Level 2</p>\n' +
      '</blockquote>\n' +
      '</blockquote>'
    );
  });

  test('deeply nested blockquotes (3 levels)', () => {
    const input = '> Level 1\n>> Level 2\n>>> Level 3';
    expect(md(input).html()).toBe(
      '<blockquote>\n' +
      '<p>Level 1</p>\n' +
      '<blockquote>\n' +
      '<p>Level 2</p>\n' +
      '<blockquote>\n' +
      '<p>Level 3</p>\n' +
      '</blockquote>\n' +
      '</blockquote>\n' +
      '</blockquote>'
    );
  });

  test('adjacent paragraphs before and after blockquote without blank lines', () => {
    const input = 'Before quote\n> Quoted text\nAfter quote';
    expect(md(input).html()).toBe(
      '<p>Before quote</p>\n<blockquote>\n<p>Quoted text</p>\n</blockquote>\n<p>After quote</p>'
    );
  });

  test('ReDoS safety: repeated blank quote lines parse in linear time (< 50ms)', () => {
    const input = '> a\n' + '>\n'.repeat(100) + '> b';
    const start = performance.now();
    const html = md(input).html();
    expect(performance.now() - start).toBeLessThan(50);
    expect(html).toBe('<blockquote>\n<p>a</p>\n<p>b</p>\n</blockquote>');
  });
});

describe('blockquotes integration with other plugins', () => {
  const md = tinyMarkdown(blockquotes, headings, hr, bold, italics, inlineCode, links);

  test('renders headings, horizontal rules, and inline formatting inside blockquotes', () => {
    const input = [
      '> # Quoted Heading',
      '> ---',
      '> Quoted text with **bold** and `code` and [link](https://example.com).',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<blockquote>\n' +
      '<h1>Quoted Heading</h1>\n' +
      '<hr>\n' +
      '<p>Quoted text with <strong>bold</strong> and <code>code</code> and <a href="https://example.com">link</a>.</p>\n' +
      '</blockquote>'
    );

    // Verify IR structure directly
    expect(md(input).ir).toEqual([
      ['blockquote', undefined, undefined],
      ['h1', 'Quoted Heading', undefined],
      ['hr', undefined, undefined],
      [
        'p',
        'Quoted text with <strong>bold</strong> and \u001A0\u001A and <a href="https://example.com">link</a>.',
        undefined,
      ],
      ['/blockquote', undefined, undefined],
    ]);
  });
});

describe('blockquotes XSS / HTML escaping', () => {
  const md = tinyMarkdown(blockquotes);

  test.each([
    [
      'Single-line blockquote escapes script tag',
      '> <script>alert(1)</script>',
      '<blockquote>\n<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>\n</blockquote>',
    ],
    [
      'Blockquote escapes closing tag breakout attempt',
      '> </blockquote><img src=x onerror="alert(1)">',
      '<blockquote>\n<p>&lt;/blockquote&gt;&lt;img src=x onerror="alert(1)"&gt;</p>\n</blockquote>',
    ],
    [
      'Nested blockquotes escape HTML payloads at each level',
      '> <svg onload=alert(1)>\n>> <script>alert(2)</script>',
      '<blockquote>\n<p>&lt;svg onload=alert(1)&gt;</p>\n<blockquote>\n<p>&lt;script&gt;alert(2)&lt;/script&gt;</p>\n</blockquote>\n</blockquote>',
    ],
    [
      'Multi-paragraph blockquote escapes raw HTML across paragraphs',
      '> <b>one</b>\n>\n> <iframe src="https://evil.example"></iframe>',
      '<blockquote>\n<p>&lt;b&gt;one&lt;/b&gt;</p>\n<p>&lt;iframe src="https://evil.example"&gt;&lt;/iframe&gt;</p>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});
