import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { blockquotes } from '../blockquotes';
import { codeBlocks } from '../codeBlocks';
import { headings } from '../headings';
import { hr } from '../hr';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { lists } from '../lists';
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

  //---- Lazy continuation lines (CommonMark §5.1) ----
  test.each([
    ['Basic lazy continuation (#247)', '> bar\nbaz', '<blockquote>\n<p>bar\nbaz</p>\n</blockquote>'],
    ['Lazy continuation resumed with > (#233)', '> bar\nbaz\n> foo', '<blockquote>\n<p>bar\nbaz\nfoo</p>\n</blockquote>'],
    ['Blank > line ends paragraph so following line is not lazy (#249)', '> bar\n>\nbaz', '<blockquote>\n<p>bar</p>\n</blockquote>\n<p>baz</p>'],
    ['Blank line ends blockquote so following line is outside (#248)', '> bar\n\nbaz', '<blockquote>\n<p>bar</p>\n</blockquote>\n<p>baz</p>'],
    ['Nested 3-level lazy continuation (#250)', '> > > foo\nbar', '<blockquote>\n<blockquote>\n<blockquote>\n<p>foo\nbar</p>\n</blockquote>\n</blockquote>\n</blockquote>'],
    ['Mixed-depth nested lazy continuation (#251)', '>>> foo\n> bar\n>>baz', '<blockquote>\n<blockquote>\n<blockquote>\n<p>foo\nbar\nbaz</p>\n</blockquote>\n</blockquote>\n</blockquote>'],
    ['Paragraph before blockquote with lazy line after', 'Before quote\n> Quoted text\nAfter quote', '<p>Before quote</p>\n<blockquote>\n<p>Quoted text\nAfter quote</p>\n</blockquote>'],
    ['Paragraph before and after blockquote separated by blank line', 'Before quote\n> Quoted text\n\nAfter quote', '<p>Before quote</p>\n<blockquote>\n<p>Quoted text</p>\n</blockquote>\n<p>After quote</p>'],
  ])('lazy continuation: %s', (_, input, expected) => {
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

  test('ReDoS safety: repeated blank quote lines parse in linear time (< 50ms)', () => {
    const input = '> a\n' + '>\n'.repeat(100) + '> b';
    const start = performance.now();
    const html = md(input).html();
    expect(performance.now() - start).toBeLessThan(50);
    expect(html).toBe('<blockquote>\n<p>a</p>\n<p>b</p>\n</blockquote>');
  });

  test('ReDoS safety: 5,000-line blockquote with lazy continuations parses in linear time (< 50ms)', () => {
    const input = Array.from({ length: 2500 }, (_, i) => `> line ${i}\nlazy ${i}`).join('\n');
    const start = performance.now();
    const html = md(input).html();
    expect(performance.now() - start).toBeLessThan(50);
    expect(html).toContain('line 0\nlazy 0');
    expect(html).toContain('line 2499\nlazy 2499');
  });

  test('ReDoS safety: 1,000-level nested blockquote parses without quadratic blowup (< 50ms)', () => {
    const input = '> '.repeat(1000) + 'foo';
    const start = performance.now();
    const html = md(input).html();
    expect(performance.now() - start).toBeLessThan(50);
    expect(html).toContain('<p>foo</p>');
    expect(html.startsWith('<blockquote>')).toBe(true);
  });
});

describe('blockquotes integration with other plugins', () => {
  const md = tinyMarkdown(blockquotes, codeBlocks, headings, hr, lists, indentedCodeBlocks, bold, italics, inlineCode, links);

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

  test.each([
    ['Heading inside blockquote followed by lazy continuation (#232)', '> # Foo\n> bar\nbaz', '<blockquote>\n<h1>Foo</h1>\n<p>bar\nbaz</p>\n</blockquote>'],
    ['Heading inside blockquote cannot itself be lazily continued', '> # Foo\nbar', '<blockquote>\n<h1>Foo</h1>\n</blockquote>\n<p>bar</p>'],
    ['Thematic break --- interrupts blockquote (#234)', '> foo\n---', '<blockquote>\n<p>foo</p>\n</blockquote>\n<hr>'],
    ['Thematic break *** interrupts blockquote (#246)', '> aaa\n***\n> bbb', '<blockquote>\n<p>aaa</p>\n</blockquote>\n<hr>\n<blockquote>\n<p>bbb</p>\n</blockquote>'],
    ['List item interrupts blockquote (#235)', '> - foo\n- bar', '<blockquote>\n<ul>\n<li>foo</li>\n</ul>\n</blockquote>\n<ul>\n<li>bar</li>\n</ul>'],
    ['Indented code block inside blockquote cannot be lazily continued (#236)', '>     foo\n    bar', '<blockquote>\n<pre><code>foo\n</code></pre>\n</blockquote>\n<pre><code>bar\n</code></pre>'],
    ['Fenced code block inside blockquote cannot be lazily continued (#237)', '> ```\nfoo\n```', '<blockquote>\n<pre><code></code></pre>\n</blockquote>\n<p>foo</p>\n<pre><code></code></pre>'],
    ['4-space indented line with - is a lazy continuation, not list or code (#238)', '> foo\n    - bar', '<blockquote>\n<p>foo\n- bar</p>\n</blockquote>'],
    ['ATX heading interrupts blockquote lazy continuation', '> foo\n# Bar', '<blockquote>\n<p>foo</p>\n</blockquote>\n<h1>Bar</h1>'],
    ['Fenced code block interrupts blockquote lazy continuation', '> foo\n```\ncode\n```', '<blockquote>\n<p>foo</p>\n</blockquote>\n<pre><code>code\n</code></pre>'],
    ['Lazy Setext suppression in blockquote does not suppress identical standalone Setext heading', '> foo\n===\n\nfoo\n===', '<blockquote>\n<p>foo\n===</p>\n</blockquote>\n<h1>foo</h1>'],
    ['Lazy Setext suppression preserved when quoted line contains literal >', '> a > b\n===', '<blockquote>\n<p>a &gt; b\n===</p>\n</blockquote>'],
    ['Lazy Setext suppression preserved when quoted line contains inline HTML angle brackets', '> <b>foo</b>\n===', '<blockquote>\n<p>&lt;b&gt;foo&lt;/b&gt;\n===</p>\n</blockquote>'],
    ['Lazy Setext suppression propagated when paragraph follows nested blockquote heading', '> > # Heading\n> foo\n===', '<blockquote>\n<blockquote>\n<h1>Heading</h1>\n</blockquote>\n<p>foo\n===</p>\n</blockquote>'],
  ])('block-interrupting constructs: %s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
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
    [
      'Lazy continuation line escapes raw HTML payload',
      '> safe\n<img src=x onerror="alert(1)">',
      '<blockquote>\n<p>safe\n&lt;img src=x onerror="alert(1)"&gt;</p>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});
