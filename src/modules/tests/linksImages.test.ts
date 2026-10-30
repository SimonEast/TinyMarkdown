import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { links } from '../links';
import { images } from '../images';
import { bold } from '../bold';
import { inlineCode } from '../inlineCode';
import { isSafeUrl, escapeAttr } from '../../utils';

describe('isSafeUrl()', () => {
  test.each([
    // Safe URLs
    ['https://example.com', true],
    ['http://example.com/foo/bar', true],
    ['mailto:test@example.com', true],
    ['tel:+1234567890', true],
    ['#anchor', true],
    ['/root/path', true],
    ['./relative/path', true],
    ['../parent/path', true],
    ['path/to/page.html', true],
    ['page.html?x=1&y=2', true],
    ['page.html?url=https://example.com', true],
    ['page.html#section:1', true],
    ['//cdn.example.com/lib.js', true],
    ['', true],
    // Dangerous URLs
    ['javascript:alert(1)', false],
    ['JavaScript:alert(1)', false],
    ['  javascript:alert(1)', false],
    ['javascript\n:alert(1)', false],
    ['java\0script:alert(1)', false],
    ['vbscript:msgbox(1)', false],
    ['data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', false],
    ['data:image/svg+xml,...', false],
    ['file:///etc/passwd', false],
    ['blob:https://example.com/uuid', false],
    ['about:blank', false],
  ])('isSafeUrl(%s) == %s', (url, expected) => {
    expect(isSafeUrl(url)).toBe(expected);
  });
});

describe('escapeAttr()', () => {
  test.each([
    ['hello', 'hello'],
    ['hello "world"', 'hello &quot;world&quot;'],
    ['"onmouseover="alert(1)', '&quot;onmouseover=&quot;alert(1)'],
  ])('escapeAttr(%s) == %s', (input, expected) => {
    expect(escapeAttr(input)).toBe(expected);
  });
});

describe('links plugin', () => {
  const md = tinyMarkdown(links);

  test.each([
    // Standard links
    ['[Google](https://google.com)', '<p><a href="https://google.com">Google</a></p>'],
    ['[Relative](/docs/intro)', '<p><a href="/docs/intro">Relative</a></p>'],
    ['[Hash](#section-1)', '<p><a href="#section-1">Hash</a></p>'],
    ['[Mail](mailto:user@test.com)', '<p><a href="mailto:user@test.com">Mail</a></p>'],
    ['[Tel](tel:+15551234)', '<p><a href="tel:+15551234">Tel</a></p>'],
    // Titles
    ['[Google](https://google.com "Search")', '<p><a href="https://google.com" title="Search">Google</a></p>'],
    ["[Google](https://google.com 'Search Engine')", '<p><a href="https://google.com" title="Search Engine">Google</a></p>'],
    // URL with balanced parentheses (e.g. Wikipedia)
    [
      '[Rust](https://en.wikipedia.org/wiki/Rust_(programming_language))',
      '<p><a href="https://en.wikipedia.org/wiki/Rust_(programming_language)">Rust</a></p>',
    ],
    // Query string with & (Phase 4 escaped)
    ['[Search](https://google.com?q=hi&hl=en)', '<p><a href="https://google.com?q=hi&amp;hl=en">Search</a></p>'],
    // Escaped brackets in link text
    ['[link with \\] bracket](https://example.com)', '<p><a href="https://example.com">link with ] bracket</a></p>'],
    ['[both \\[ and \\] brackets](https://example.com)', '<p><a href="https://example.com">both [ and ] brackets</a></p>'],
    // Empty link text
    ['[](https://google.com)', '<p><a href="https://google.com"></a></p>'],
  ])('renders valid link: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    // Disallowed schemes stripped to plain text
    ['[Click](javascript:alert(1))', '<p>Click</p>'],
    ['[Click](JAVASCRIPT:alert(1))', '<p>Click</p>'],
    ['[Click](  javascript:alert(1))', '<p>Click</p>'],
    ['[Click](vbscript:msgbox(1))', '<p>Click</p>'],
    ['[Click](data:text/html,<script>alert(1)</script>)', '<p>Click</p>'],
    ['[Click](file:///etc/passwd)', '<p>Click</p>'],
  ])('neutralizes dangerous link protocol: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('does not convert image markdown when images plugin is omitted', () => {
    expect(md('![My Image](https://example.com/test.png)').html()).toBe(
      '<p>![My Image](https://example.com/test.png)</p>'
    );
  });
});

describe('images plugin', () => {
  const md = tinyMarkdown(images);

  test.each([
    ['![Alt text](https://example.com/cat.png)', '<p><img src="https://example.com/cat.png" alt="Alt text" /></p>'],
    ['![](https://example.com/cat.png)', '<p><img src="https://example.com/cat.png" alt="" /></p>'],
    [
      '![Cat](https://example.com/cat.png "Cute Cat")',
      '<p><img src="https://example.com/cat.png" alt="Cat" title="Cute Cat" /></p>',
    ],
    [
      "![Cat](https://example.com/cat.png 'Cute Cat')",
      '<p><img src="https://example.com/cat.png" alt="Cat" title="Cute Cat" /></p>',
    ],
    ['![Alt](/images/local.jpg)', '<p><img src="/images/local.jpg" alt="Alt" /></p>'],
    ['![Alt with \\] bracket](/images/local.jpg)', '<p><img src="/images/local.jpg" alt="Alt with ] bracket" /></p>'],
  ])('renders valid image: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['![XSS](javascript:alert(1))', '<p>XSS</p>'],
    ['![](javascript:alert(1))', '<p></p>'],
    ['![SVG](data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+)', '<p>SVG</p>'],
  ])('neutralizes dangerous image protocol: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('escapes quotes in alt and title attributes', () => {
    expect(md('![Cat "quoted"](cat.png "Title \\"quoted\\"")').html()).toBe(
      '<p><img src="cat.png" alt="Cat &quot;quoted&quot;" title="Title &quot;quoted&quot;" /></p>'
    );
    expect(md('![Cat "quoted"](cat.png \'Title "quoted"\')').html()).toBe(
      '<p><img src="cat.png" alt="Cat &quot;quoted&quot;" title="Title &quot;quoted&quot;" /></p>'
    );
  });
});

describe('combined links and images integration', () => {
  const md = tinyMarkdown(images, links, bold, inlineCode);

  test('renders image nested inside link', () => {
    const input = '[![Logo](https://example.com/logo.png)](https://example.com)';
    expect(md(input).html()).toBe(
      '<p><a href="https://example.com"><img src="https://example.com/logo.png" alt="Logo" /></a></p>'
    );
  });

  test('renders bold text inside link', () => {
    const input = '[**Important** Link](https://example.com)';
    expect(md(input).html()).toBe(
      '<p><a href="https://example.com"><strong>Important</strong> Link</a></p>'
    );
  });

  test('renders code inside link', () => {
    const input = '[`npm install`](https://npmjs.com)';
    expect(md(input).html()).toBe(
      '<p><a href="https://npmjs.com"><code>npm install</code></a></p>'
    );
  });

  test('prevents attribute breakout in link and image', () => {
    // Attempting breakout in link title
    const linkBreakout = md('[Click](https://example.com \'title" onmouseover="alert(1)\')').html();
    expect(linkBreakout).toBe(
      '<p><a href="https://example.com" title="title&quot; onmouseover=&quot;alert(1)">Click</a></p>'
    );

    // Attempting breakout in image alt
    const imgBreakout = md('![" onmouseover="alert(1)](cat.png)').html();
    expect(imgBreakout).toBe(
      '<p><img src="cat.png" alt="&quot; onmouseover=&quot;alert(1)" /></p>'
    );
  });
});
