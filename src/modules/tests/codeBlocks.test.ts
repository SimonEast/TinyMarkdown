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
    // Preserves blank lines inside code block
    ['```js\nfunction test() {\n\n  return 42;\n}\n```', '<pre><code class="language-js">function test() {\n\n  return 42;\n}</code></pre>'],
    // Escapes HTML tags and special entities inside code block
    ['```html\n<script>alert("xss")</script>\n<div class="box">&copy;</div>\n```', '<pre><code class="language-html">&lt;script&gt;alert("xss")&lt;/script&gt;\n&lt;div class="box"&gt;&amp;copy;&lt;/div&gt;</code></pre>'],
    // Sanitizes language identifier attribute against XSS breakout (separated by space)
    ['```js" onclick="alert(1)\nconsole.log(1);\n```', '<pre><code class="language-js">console.log(1);</code></pre>'],
    // Sanitizes language identifier attribute against XSS breakout (without space)
    ['```js"onclick="alert(1)\nconsole.log(1);\n```', '<pre><code class="language-jsonclickalert1">console.log(1);</code></pre>'],
    // Supports 4-backtick fence containing 3 backticks
    ['````markdown\n```js\nconst x = 1;\n```\n````', '<pre><code class="language-markdown">```js\nconst x = 1;\n```</code></pre>'],
    // Handles code block with adjacent text without blank lines
    ['Intro text\n```js\nconst a = 1;\n```\nOutro text', '<p>Intro text</p>\n<pre><code class="language-js">const a = 1;</code></pre>\n<p>Outro text</p>'],
  ])('parses code block: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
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
