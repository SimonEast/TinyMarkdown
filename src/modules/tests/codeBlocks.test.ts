import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { codeBlocks } from '../codeBlocks';
import { headings } from '../headings';
import { hr } from '../hr';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';

describe('codeBlocks plugin', () => {
  const md = tinyMarkdown(codeBlocks);

  test.each([
    // Basic code block without language
    ['```\nconst x = 1;\n```', '<pre><code>const x = 1;</code></pre>'],
    // Code block with language
    ['```javascript\nconst x = 1;\n```', '<pre><code class="language-javascript">const x = 1;</code></pre>'],
    // Tilde code blocks
    ['~~~\nprint("hello")\n~~~', '<pre><code>print("hello")</code></pre>'],
    ['~~~python\nprint("hello")\n~~~', '<pre><code class="language-python">print("hello")</code></pre>'],
    // Empty code block
    ['```\n```', '<pre><code></code></pre>'],
    ['```js\n```', '<pre><code class="language-js"></code></pre>'],
    // Code block with indentation preserved
    ['```js\n  const a = 1;\n    const b = 2;\n```', '<pre><code class="language-js">  const a = 1;\n    const b = 2;</code></pre>'],
    // Unclosed code block
    ['```ts\nlet a = 10;', '<pre><code class="language-ts">let a = 10;</code></pre>'],
  ])('parses code block: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('preserves blank lines inside code block', () => {
    const input = '```js\nfunction test() {\n\n  return 42;\n}\n```';
    expect(md(input).html()).toBe(
      '<pre><code class="language-js">function test() {\n\n  return 42;\n}</code></pre>'
    );
  });

  test('escapes HTML tags and special entities inside code block', () => {
    const input = '```html\n<script>alert("xss")</script>\n<div class="box">&copy;</div>\n```';
    expect(md(input).html()).toBe(
      '<pre><code class="language-html">&lt;script&gt;alert("xss")&lt;/script&gt;\n&lt;div class="box"&gt;&amp;copy;&lt;/div&gt;</code></pre>'
    );
  });

  test('sanitizes language identifier attribute against XSS breakout', () => {
    // When separated by space: ignores subsequent attribute attempts
    expect(md('```js" onclick="alert(1)\nconsole.log(1);\n```').html()).toBe(
      '<pre><code class="language-js">console.log(1);</code></pre>'
    );
    // When without space: strips quotes and dangerous characters
    expect(md('```js"onclick="alert(1)\nconsole.log(1);\n```').html()).toBe(
      '<pre><code class="language-jsonclickalert1">console.log(1);</code></pre>'
    );
  });

  test('supports 4-backtick fence containing 3 backticks', () => {
    const input = '````markdown\n```js\nconst x = 1;\n```\n````';
    expect(md(input).html()).toBe(
      '<pre><code class="language-markdown">```js\nconst x = 1;\n```</code></pre>'
    );
  });

  test('handles code block with adjacent text without blank lines', () => {
    const input = 'Intro text\n```js\nconst a = 1;\n```\nOutro text';
    expect(md(input).html()).toBe(
      '<p>Intro text</p>\n<pre><code class="language-js">const a = 1;</code></pre>\n<p>Outro text</p>'
    );
  });
});

describe('codeBlocks integration with other plugins', () => {
  const md = tinyMarkdown(codeBlocks, headings, hr, bold, italics, inlineCode);

  test('shields markdown formatting and headings inside code blocks from inline/block plugins', () => {
    const input = [
      '# Document Title',
      '',
      '```markdown',
      '# Code Heading',
      '---',
      '**not bold** and *not italic*',
      '`not inline code`',
      '```',
      '',
      'Paragraph with **bold** text and `inline code`.',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<h1>Document Title</h1>\n' +
      '<pre><code class="language-markdown"># Code Heading\n' +
      '---\n' +
      '**not bold** and *not italic*\n' +
      '`not inline code`</code></pre>\n' +
      '<p>Paragraph with <strong>bold</strong> text and <code>inline code</code>.</p>'
    );

    // Verify IR structure directly
    expect(md(input).ir).toEqual([
      ['h1', 'Document Title', undefined],
      [
        'pre',
        '<code class="language-markdown"># Code Heading\n---\n**not bold** and *not italic*\n`not inline code`</code>',
        undefined,
      ],
      [
        'p',
        'Paragraph with <strong>bold</strong> text and \u001A0\u001A.',
        undefined,
      ],
    ]);
  });
});
