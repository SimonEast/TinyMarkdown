import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { lists } from '../lists';
import { headings } from '../headings';
import { bold } from '../bold';

describe('indentedCodeBlocks plugin', () => {
  const md = tinyMarkdown(indentedCodeBlocks);

  //---- Happy path: basic 4-space and tab indented blocks ----
  test.each([
    // 4 spaces
    ['    const x = 1;', '<pre><code>const x = 1;</code></pre>'],
    // 1 tab
    ['\tconst x = 1;', '<pre><code>const x = 1;</code></pre>'],
    // Multiline indented block
    ['    line 1\n    line 2', '<pre><code>line 1\nline 2</code></pre>'],
    // Extra internal indentation preserved (> 4 spaces)
    ['    def foo():\n        return 42', '<pre><code>def foo():\n    return 42</code></pre>'],
    // HTML tags escaped inside indented code
    ['    <script>alert(1)</script>', '<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></pre>'],
    ['    1 < 2 && 4 > 3', '<pre><code>1 &lt; 2 &amp;&amp; 4 &gt; 3</code></pre>'],
  ])('parses indented code block: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Non-code blocks (fewer than 4 spaces) ----
  test.each([
    ['   3 spaces is a paragraph', '<p>   3 spaces is a paragraph</p>'],
    ['  2 spaces is a paragraph', '<p>  2 spaces is a paragraph</p>'],
    [' 1 space is a paragraph', '<p> 1 space is a paragraph</p>'],
    ['No spaces', '<p>No spaces</p>'],
  ])('leaves under-indented text as paragraphs: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('joins consecutive indented blocks separated by blank lines', () => {
    const input = [
      '    const a = 1;',
      '',
      '    const b = 2;',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<pre><code>const a = 1;\n\nconst b = 2;</code></pre>'
    );
  });

  test('handles unindented paragraph following indented code block', () => {
    const input = [
      '    const x = 1;',
      '',
      'Normal paragraph after code.',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<pre><code>const x = 1;</code></pre>\n<p>Normal paragraph after code.</p>'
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
      '<pre><code>const code = true;</code></pre>'
    );
  });

  test('shields markdown bold syntax inside indented code blocks', () => {
    const input = '    **not bold** and `not inline code`';
    expect(md(input).html()).toBe(
      '<pre><code>**not bold** and `not inline code`</code></pre>'
    );
  });
});
