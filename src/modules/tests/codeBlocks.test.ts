import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { blockquotes } from '../blockquotes';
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
    ['```\nconst x = 1;\n```', '<pre><code>const x = 1;\n</code></pre>'],
    // Code block with language
    ['```javascript\nconst x = 1;\n```', '<pre><code class="language-javascript">const x = 1;\n</code></pre>'],
    // Tilde code blocks
    ['~~~\nprint("hello")\n~~~', '<pre><code>print("hello")\n</code></pre>'],
    ['~~~python\nprint("hello")\n~~~', '<pre><code class="language-python">print("hello")\n</code></pre>'],
    // Empty code block (no trailing newline)
    ['```\n```', '<pre><code></code></pre>'],
    ['```js\n```', '<pre><code class="language-js"></code></pre>'],
    // Code block with indentation preserved (when opening fence has 0 indent)
    ['```js\n  const a = 1;\n    const b = 2;\n```', '<pre><code class="language-js">  const a = 1;\n    const b = 2;\n</code></pre>'],
    // Opening fence leading indentation (1-3 spaces) stripped from body lines (CommonMark §4.5)
    [' ```\n aaa\naaa\n```', '<pre><code>aaa\naaa\n</code></pre>'],
    ['  ```\naaa\n  aaa\naaa\n  ```', '<pre><code>aaa\naaa\naaa\n</code></pre>'],
    ['   ```\n   aaa\n    aaa\n  aaa\n   ```', '<pre><code>aaa\n aaa\naaa\n</code></pre>'],
    // Indented fence with indented blank line inside
    ['  ```\n  a\n   \n  b\n  ```', '<pre><code>a\n \nb\n</code></pre>'],
    // Unclosed code block at EOF
    ['```ts\nlet a = 10;', '<pre><code class="language-ts">let a = 10;\n</code></pre>'],
    // Unclosed nested fence at EOF
    ['`````\n\n```\naaa', '<pre><code>\n```\naaa\n</code></pre>'],
    // Preserves single blank line inside code block
    ['```js\nfunction test() {\n\n  return 42;\n}\n```', '<pre><code class="language-js">function test() {\n\n  return 42;\n}\n</code></pre>'],
    // Preserves multiple blank lines inside code block
    ['```\na\n\n\nb\n```', '<pre><code>a\n\n\nb\n</code></pre>'],
    // Preserves whitespace-only blank lines inside code block
    ['```\na\n  \nb\n```', '<pre><code>a\n  \nb\n</code></pre>'],
    // Preserves mixed empty and whitespace-only blank lines inside code block
    ['```\n\n  \n```', '<pre><code>\n  \n</code></pre>'],
    // Escapes HTML tags and special entities inside code block
    ['```html\n<script>alert("xss")</script>\n<div class="box">&copy;</div>\n```', '<pre><code class="language-html">&lt;script&gt;alert("xss")&lt;/script&gt;\n&lt;div class="box"&gt;&amp;copy;&lt;/div&gt;\n</code></pre>'],
    // Sanitizes language identifier attribute against XSS breakout (separated by space)
    ['```js" onclick="alert(1)\nconsole.log(1);\n```', '<pre><code class="language-js">console.log(1);\n</code></pre>'],
    // Sanitizes language identifier attribute against XSS breakout (without space)
    ['```js"onclick="alert(1)\nconsole.log(1);\n```', '<pre><code class="language-jsonclickalert1">console.log(1);\n</code></pre>'],
    // Allows benign semicolon in info string (CommonMark #144)
    ['````;\n````', '<pre><code class="language-;"></code></pre>'],
    // Keeps attribute-breaking chars stripped even when combined with semicolon
    ['```js;"onclick="alert(1)\nconsole.log(1);\n```', '<pre><code class="language-js;onclickalert1">console.log(1);\n</code></pre>'],
    // Sanitizes HTML angle brackets and single quotes in info string
    ['```<img/src=x>\ncode\n```', '<pre><code class="language-imgsrcx">code\n</code></pre>'],
    // Truncates info string at `&` so entity payloads (CVE-2025-66400) yield clean language-js
    ['```js&#x20;xss\nconst x = 1;\n```', '<pre><code class="language-js">const x = 1;\n</code></pre>'],
    ['```js&quot;onclick=alert(1)\nconst x = 1;\n```', '<pre><code class="language-js">const x = 1;\n</code></pre>'],
    // Does not truncate backtick fence info string at tilde (sanitizes via safeLang)
    ['```js~2\nconst x = 1;\n```', '<pre><code class="language-js2">const x = 1;\n</code></pre>'],
    // Tilde fence info string may contain backticks (CommonMark §4.5)
    ['~~~ aa ``` ~~~\nfoo\n~~~', '<pre><code class="language-aa">foo\n</code></pre>'],
    // Supports 3-in-4 backtick nested fences
    ['````markdown\n```js\nconst x = 1;\n```\n````', '<pre><code class="language-markdown">```js\nconst x = 1;\n```\n</code></pre>'],
    // Supports 4-in-5 backtick nested fences
    ['`````markdown\n````js\nconst x = 1;\n````\n`````', '<pre><code class="language-markdown">````js\nconst x = 1;\n````\n</code></pre>'],
    // Supports backticks inside tilde fences
    ['~~~\n```js\nconst x = 1;\n```\n~~~', '<pre><code>```js\nconst x = 1;\n```\n</code></pre>'],
    // Supports tildes inside backtick fences
    ['```\n~~~\nconst x = 1;\n~~~\n```', '<pre><code>~~~\nconst x = 1;\n~~~\n</code></pre>'],
    // Shorter closing fence does not close outer fence
    ['~~~~\naaa\n~~~\n~~~~', '<pre><code>aaa\n~~~\n</code></pre>'],
    // Longer closing fence closes outer fence
    ['```\naaa\n`````', '<pre><code>aaa\n</code></pre>'],
    // Closing fence with trailing text does not close outer fence
    ['```\naaa\n``` trailing\nbbb\n```', '<pre><code>aaa\n``` trailing\nbbb\n</code></pre>'],
    // Closing fence with 0-3 leading spaces closes block; 4 spaces does not
    ['   ```\naaa\n   ```', '<pre><code>aaa\n</code></pre>'],
    ['```\naaa\n    ```\n```', '<pre><code>aaa\n    ```\n</code></pre>'],
    // Tab-indented opening fence is NOT parsed as a fenced code block (tab = 4 spaces)
    ['\t```js\nconst x = 1;\n\t```', '<p>\t```js\nconst x = 1;\n\t```</p>'],
    // Tab-indented closing fence inside code block does NOT prematurely close it
    ['```\naaa\n\t```\nbbb\n```', '<pre><code>aaa\n\t```\nbbb\n</code></pre>'],
    // Rejects backtick opening fence whose info string contains a backtick (CommonMark §4.5)
    ['```inline```', '<p>```inline```</p>'],
    ['``` aa ```\nfoo', '<p>``` aa ```\nfoo</p>'],
    ['``` ```\naaa', '<p>``` ```\naaa</p>'],
    // Handles code block with adjacent text without blank lines
    ['Intro text\n```js\nconst a = 1;\n```\nOutro text', '<p>Intro text</p>\n<pre><code class="language-js">const a = 1;\n</code></pre>\n<p>Outro text</p>'],
  ])('parses code block: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('codeBlocks inside blockquotes', () => {
  const md = tinyMarkdown(codeBlocks, blockquotes, headings, hr, bold, italics, inlineCode);
  const mdReversed = tinyMarkdown(blockquotes, codeBlocks);

  test.each([
    [
      'Single-line fenced code block inside blockquote',
      '> ```\n> const x = 1;\n> ```',
      '<blockquote>\n<pre><code>const x = 1;\n</code></pre>\n</blockquote>',
    ],
    [
      'Multi-line fenced code block with language info string inside blockquote',
      '> ```js\n> const a = 1;\n> const b = 2;\n> ```',
      '<blockquote>\n<pre><code class="language-js">const a = 1;\nconst b = 2;\n</code></pre>\n</blockquote>',
    ],
    [
      'Tilde fenced code block with language inside blockquote',
      '> ~~~python\n> print("hi")\n> ~~~',
      '<blockquote>\n<pre><code class="language-python">print("hi")\n</code></pre>\n</blockquote>',
    ],
    [
      'Empty fenced code block inside blockquote',
      '> ```\n> ```',
      '<blockquote>\n<pre><code></code></pre>\n</blockquote>',
    ],
    [
      'Blank > line inside quoted fenced code block',
      '> ```\n> a\n>\n> b\n> ```',
      '<blockquote>\n<pre><code>a\n\nb\n</code></pre>\n</blockquote>',
    ],
    [
      'Blank > line with trailing space inside quoted fenced code block',
      '> ```\n> a\n> \n> b\n> ```',
      '<blockquote>\n<pre><code>a\n\nb\n</code></pre>\n</blockquote>',
    ],
    [
      'Leading blank > line inside quoted fenced code block',
      '> ```\n>\n> a\n> ```',
      '<blockquote>\n<pre><code>\na\n</code></pre>\n</blockquote>',
    ],
    [
      'Trailing blank > line inside quoted fenced code block',
      '> ```\n> a\n>\n> ```',
      '<blockquote>\n<pre><code>a\n\n</code></pre>\n</blockquote>',
    ],
    [
      'Nested 3-in-4 backtick fence inside blockquote',
      '> ````markdown\n> ```js\n> const x = 1;\n> ```\n> ````',
      '<blockquote>\n<pre><code class="language-markdown">```js\nconst x = 1;\n```\n</code></pre>\n</blockquote>',
    ],
    [
      'Nested backticks inside tilde fence inside blockquote',
      '> ~~~\n> ```js\n> const x = 1;\n> ```\n> ~~~',
      '<blockquote>\n<pre><code>```js\nconst x = 1;\n```\n</code></pre>\n</blockquote>',
    ],
    [
      'Unclosed fence inside blockquote closes cleanly at </blockquote> boundary',
      '> ```js\n> const x = 1;\n\nOutside paragraph',
      '<blockquote>\n<pre><code class="language-js">const x = 1;\n</code></pre>\n</blockquote>\n<p>Outside paragraph</p>',
    ],
    [
      'CommonMark #237: unclosed quoted fence does not swallow following text or top-level fence',
      '> ```\nfoo\n```',
      '<blockquote>\n<pre><code></code></pre>\n</blockquote>\n<p>foo</p>\n<pre><code></code></pre>',
    ],
    [
      'Deeply nested blockquote (2 levels) containing fenced code block',
      '> > ```js\n> > const nested = true;\n> > ```',
      '<blockquote>\n<blockquote>\n<pre><code class="language-js">const nested = true;\n</code></pre>\n</blockquote>\n</blockquote>',
    ],
    [
      'Deeply nested blockquote (3 levels) containing fenced code block',
      '>>> ```\n>>> deep\n>>> ```',
      '<blockquote>\n<blockquote>\n<blockquote>\n<pre><code>deep\n</code></pre>\n</blockquote>\n</blockquote>\n</blockquote>',
    ],
    [
      'Top-level fenced code block containing > lines remains literal code',
      '```\n> not a quote\n> line 2\n```',
      '<pre><code>&gt; not a quote\n&gt; line 2\n</code></pre>',
    ],
    [
      'Adjacent paragraphs before and after quoted fenced code block',
      '> Intro\n> ```js\n> const x = 1;\n> ```\n> Outro',
      '<blockquote>\n<p>Intro</p>\n<pre><code class="language-js">const x = 1;\n</code></pre>\n<p>Outro</p>\n</blockquote>',
    ],
    [
      'Shields headings, hr, and inline formatting inside quoted fenced code blocks',
      '> ```markdown\n> # Not Heading\n> ---\n> **not bold** and `not code`\n> ```',
      '<blockquote>\n<pre><code class="language-markdown"># Not Heading\n---\n**not bold** and `not code`\n</code></pre>\n</blockquote>',
    ],
    [
      'XSS: sanitizes info-string attribute breakout with space inside blockquote',
      '> ```js" onclick="alert(1)\n> console.log(1);\n> ```',
      '<blockquote>\n<pre><code class="language-js">console.log(1);\n</code></pre>\n</blockquote>',
    ],
    [
      'XSS: sanitizes info-string attribute breakout without space inside blockquote',
      '> ```js"onclick="alert(1)\n> console.log(1);\n> ```',
      '<blockquote>\n<pre><code class="language-jsonclickalert1">console.log(1);\n</code></pre>\n</blockquote>',
    ],
    [
      'XSS: escapes script tags and closing blockquote breakout inside quoted code block',
      '> ```html\n> <script>alert(1)</script>\n> </blockquote><img src=x onerror="alert(1)">\n> ```',
      '<blockquote>\n<pre><code class="language-html">&lt;script&gt;alert(1)&lt;/script&gt;\n&lt;/blockquote&gt;&lt;img src=x onerror="alert(1)"&gt;\n</code></pre>\n</blockquote>',
    ],
    [
      'XSS: strips sentinel characters inside quoted code block so stashed inline HTML cannot leak',
      '> `safe`\n>\n> ```\n> \u001A0\u001A\n> ```',
      '<blockquote>\n<p><code>safe</code></p>\n<pre><code>0\n</code></pre>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    [
      'Reversed plugin order still renders quoted code blocks',
      '> ```js\n> const x = 1;\n> ```',
      '<blockquote>\n<pre><code class="language-js">const x = 1;\n</code></pre>\n</blockquote>',
    ],
    [
      'Reversed plugin order still keeps top-level > lines inside code blocks literal',
      '```\n> not a quote\n```',
      '<pre><code>&gt; not a quote\n</code></pre>',
    ],
  ])('%s', (_, input, expected) => {
    expect(mdReversed(input).html()).toBe(expected);
  });
});

describe('codeBlocks integration with other plugins', () => {
  const md = tinyMarkdown(codeBlocks, headings, hr, bold, italics, inlineCode);

  test.each([
    // Inline triple-backtick span is not hijacked as an unclosed fenced block
    [
      '```inline```\n\nHello **world**',
      '<p><code>inline</code></p>\n<p>Hello <strong>world</strong></p>',
    ],
    [
      '``` aa ```\nfoo',
      '<p><code>aa</code>\nfoo</p>',
    ],
    [
      '``` ```\naaa',
      '<p><code> </code>\naaa</p>',
    ],
  ])('preserves inline triple-backtick spans alongside inlineCode: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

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
      '`not inline code`\n</code></pre>\n' +
      '<p>Paragraph with <strong>bold</strong> text and <code>inline code</code>.</p>'
    );

    // Verify IR structure directly
    expect(md(input).ir).toEqual([
      ['h1', 'Document Title', undefined],
      [
        'pre',
        '<code class="language-markdown"># Code Heading\n---\n**not bold** and *not italic*\n`not inline code`\n</code>',
        undefined,
        true,
      ],
      [
        'p',
        'Paragraph with <strong>bold</strong> text and \u001A0\u001A.',
        undefined,
      ],
    ]);
  });
});
