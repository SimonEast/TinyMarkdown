import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { lists } from '../lists';
import { headings } from '../headings';
import { bold } from '../bold';
import { hr } from '../hr';

describe('indentedCodeBlocks plugin', () => {
  const md = tinyMarkdown(indentedCodeBlocks);

  //---- Happy path: basic 4-space and tab indented blocks (CommonMark §4.4) ----
  test.each([
    // 4 spaces (with trailing newline per CommonMark §4.4)
    ['    const x = 1;', '<pre><code>const x = 1;\n</code></pre>'],
    // 1 tab
    ['\tconst x = 1;', '<pre><code>const x = 1;\n</code></pre>'],
    // 1–3 spaces followed by tab advances to tab stop 4
    ['  \tconst x = 1;', '<pre><code>const x = 1;\n</code></pre>'],
    // Multiline indented block
    ['    line 1\n    line 2', '<pre><code>line 1\nline 2\n</code></pre>'],
    // Extra internal indentation preserved (> 4 spaces)
    ['    def foo():\n        return 42', '<pre><code>def foo():\n    return 42\n</code></pre>'],
    // First line more indented than second (CommonMark #116)
    ['        foo\n    bar\n', '<pre><code>    foo\nbar\n</code></pre>'],
    // Trailing spaces on a code line preserved (CommonMark #118)
    ['    foo  \n', '<pre><code>foo  \n</code></pre>'],
    // Leading and trailing blank indented lines stripped (CommonMark #117)
    ['\n    \n    foo\n    \n\n', '<pre><code>foo\n</code></pre>'],
    // HTML tags escaped inside indented code
    ['    <script>alert(1)</script>', '<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;\n</code></pre>'],
    ['    1 < 2 && 4 > 3', '<pre><code>1 &lt; 2 &amp;&amp; 4 &gt; 3\n</code></pre>'],
  ])('parses indented code block: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Non-code blocks (fewer than 4 spaces) & paragraph non-interruption ----
  test.each([
    ['   3 spaces is a paragraph', '<p>   3 spaces is a paragraph</p>'],
    ['  2 spaces is a paragraph', '<p>  2 spaces is a paragraph</p>'],
    [' 1 space is a paragraph', '<p> 1 space is a paragraph</p>'],
    ['No spaces', '<p>No spaces</p>'],
    // Indented code block cannot interrupt an active paragraph (CommonMark #113)
    ['Foo\n    bar\n\n', '<p>Foo\nbar</p>'],
    ['Line 1\n\tcontinuation', '<p>Line 1\ncontinuation</p>'],
  ])('leaves under-indented text and paragraph continuations as paragraphs: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('joins consecutive indented blocks separated by blank lines', () => {
    const input = [
      '    const a = 1;',
      '',
      '    const b = 2;',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<pre><code>const a = 1;\n\nconst b = 2;\n</code></pre>'
    );
  });

  test('preserves multiple blank/whitespace-only lines between indented chunks (CommonMark #111)', () => {
    const input = '    chunk1\n\n    chunk2\n  \n \n \n    chunk3\n';
    expect(md(input).html()).toBe(
      '<pre><code>chunk1\n\nchunk2\n\n\n\nchunk3\n</code></pre>'
    );
  });

  test('preserves extra spaces beyond 4 on blank lines inside indented code (CommonMark #112)', () => {
    const input = '    chunk1\n      \n      chunk2\n';
    expect(md(input).html()).toBe(
      '<pre><code>chunk1\n  \n  chunk2\n</code></pre>'
    );
  });

  test('handles unindented paragraph immediately following indented code block (CommonMark #114)', () => {
    expect(md('    foo\nbar\n').html()).toBe(
      '<pre><code>foo\n</code></pre>\n<p>bar</p>'
    );
  });

  test('handles unindented paragraph after blank line following indented code block', () => {
    const input = [
      '    const x = 1;',
      '',
      'Normal paragraph after code.',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<pre><code>const x = 1;\n</code></pre>\n<p>Normal paragraph after code.</p>'
    );
  });
});

describe('indentedCodeBlocks integration with lists and formatting', () => {
  const md = tinyMarkdown(lists, indentedCodeBlocks, headings, bold);

  test('preserves list continuation lines and does not mistake them for code blocks', () => {
    const input = [
      '- List item',
      '    continuation line',
      '- Second item',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li>List item\n' +
      'continuation line</li>\n' +
      '<li>Second item</li>\n' +
      '</ul>'
    );
  });

  test('renders standalone indented code block following a list', () => {
    const input = [
      '- List item 1',
      '- List item 2',
      '',
      '    const code = true;',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li>List item 1</li>\n' +
      '<li>List item 2</li>\n' +
      '</ul>\n' +
      '<pre><code>const code = true;\n</code></pre>'
    );
  });

  test('shields markdown bold syntax inside indented code blocks', () => {
    const input = '    **not bold** and `not inline code`';
    expect(md(input).html()).toBe(
      '<pre><code>**not bold** and `not inline code`\n</code></pre>'
    );
  });

  test('handles indented code blocks between headings and hr without Setext hijacking (CommonMark #115)', () => {
    const mdWithHr = tinyMarkdown(headings, hr, indentedCodeBlocks);
    const input = '# Heading\n    foo\nHeading\n------\n    foo\n----\n';
    expect(mdWithHr(input).html()).toBe(
      '<h1>Heading</h1>\n<pre><code>foo\n</code></pre>\n<h2>Heading</h2>\n<pre><code>foo\n</code></pre>\n<hr>'
    );
  });
});

describe('indentedCodeBlocks - security & ReDoS resistance', () => {
  const md = tinyMarkdown(indentedCodeBlocks);

  test('escapes XSS payloads and strips sentinel characters inside indented code', () => {
    const out = md('    <img src=x onerror=alert(1)>\n    \u001A0\u001A').html();
    expect(out).toBe('<pre><code>&lt;img src=x onerror=alert(1)&gt;\n0\n</code></pre>');
    expect(out).not.toContain('\u001A');
  });

  test('completes in linear time on large indented inputs with many blank lines', () => {
    const payload = Array.from({ length: 2000 }, (_, i) => `    line ${i}\n   \n`).join('');
    const start = performance.now();
    const out = md(payload).html();
    const elapsed = performance.now() - start;

    expect(out.startsWith('<pre><code>line 0\n')).toBe(true);
    expect(elapsed).toBeLessThan(200);
  });

  test.each([
    [
      'strips leading 4-space-only blank line before code',
      '    \n    const a = 1;',
      '<pre><code>const a = 1;\n</code></pre>',
    ],
    [
      'strips trailing 4-space-only blank line after code',
      '    const a = 1;\n    ',
      '<pre><code>const a = 1;\n</code></pre>',
    ],
    [
      'drops code block consisting only of indented blank lines',
      '    \n    \n\nParagraph',
      '<p>Paragraph</p>',
    ],
    [
      'flushes indented code block immediately before a paragraph and indented continuation',
      '    const a = 1;\nParagraph line\n    continued line',
      '<pre><code>const a = 1;\n</code></pre>\n<p>Paragraph line\ncontinued line</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});
