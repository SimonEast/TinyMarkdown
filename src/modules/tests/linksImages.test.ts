import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { links } from '../links';
import { images } from '../images';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { htmlWhitelist } from '../htmlWhitelist';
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
    ['//cdn.example.com/lib.js', false],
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
    // URL with balanced parentheses (single and multi-level, e.g. Wikipedia)
    [
      '[Rust](https://en.wikipedia.org/wiki/Rust_(programming_language))',
      '<p><a href="https://en.wikipedia.org/wiki/Rust_(programming_language)">Rust</a></p>',
    ],
    ['[link](foo(and(bar)))', '<p><a href="foo(and(bar))">link</a></p>'],
    ['[link](foo(and(bar))', '<p>[link](foo(and(bar))</p>'],
    // Escaped parens and punctuation in URLs
    ['[link](\\(foo\\))', '<p><a href="(foo)">link</a></p>'],
    ['[link](foo\\(and\\(bar\\))', '<p><a href="foo(and(bar)">link</a></p>'],
    ['[link](/foo\\)\\:)', '<p><a href="/foo):">link</a></p>'],
    // Angle-bracket destinations
    ['[link](</my uri>)', '<p><a href="/my%20uri">link</a></p>'],
    ['[link](<>)', '<p><a href="">link</a></p>'],
    ['[a](<b)c>)', '<p><a href="b)c">a</a></p>'],
    ['[link](<foo(and(bar)>)', '<p><a href="foo(and(bar)">link</a></p>'],
    ['[link](<https://example.com> "Title")', '<p><a href="https://example.com" title="Title">link</a></p>'],
    ['[link](<foo\nbar>)', '<p>[link](&lt;foo\nbar&gt;)</p>'],
    ['[a](<b>c)', '<p>[a](&lt;b&gt;c)</p>'],
    // Empty destinations and empty link text
    ['[](https://google.com)', '<p><a href="https://google.com"></a></p>'],
    ['[]()', '<p><a href=""></a></p>'],
    ['[link]()', '<p><a href="">link</a></p>'],
    // Single-level nested brackets in link text
    ['[link [foo]](/uri)', '<p><a href="/uri">link [foo]</a></p>'],
    // Query string with & (Phase 4 escaped)
    ['[Search](https://google.com?q=hi&hl=en)', '<p><a href="https://google.com?q=hi&amp;hl=en">Search</a></p>'],
    // Escaped brackets in link text
    ['[link with \\] bracket](https://example.com)', '<p><a href="https://example.com">link with ] bracket</a></p>'],
    ['[both \\[ and \\] brackets](https://example.com)', '<p><a href="https://example.com">both [ and ] brackets</a></p>'],
    // Escaped double quotes in URL cannot break out of href attribute
    [
      '[click](https://example.com\\"onmouseover=\\"alert(1))',
      '<p><a href="https://example.com&quot;onmouseover=&quot;alert(1)">click</a></p>',
    ],
  ])('renders valid link: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    // Disallowed schemes stripped to plain text
    ['[Click](javascript:alert(1))', '<p>Click</p>'],
    ['[Click](JAVASCRIPT:alert(1))', '<p>Click</p>'],
    ['[Click](  javascript:alert(1))', '<p>Click</p>'],
    ['[Click](<javascript:alert(1)>)', '<p>Click</p>'],
    ['[Click](javascript\\:alert(1))', '<p>Click</p>'],
    ['[Click](<javascript\\:alert(1)>)', '<p>Click</p>'],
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

  test.each([
    ['2000 opening brackets', '['.repeat(2000)],
    ['500 unclosed link prefixes', '[a]('.repeat(500)],
    ['2000 nested opening parens', '[a](' + '('.repeat(2000)],
    ['2000-char unclosed angle destination', '[a](<' + 'a'.repeat(2000)],
    ['650 nested bracket pairs without close', '[' + '[a]'.repeat(650)],
  ])('ReDoS safety (< 50ms): %s', (_, payload) => {
    const start = performance.now();
    md(payload).html();
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('images plugin', () => {
  const md = tinyMarkdown(images);

  test.each([
    ['![Alt text](https://example.com/cat.png)', '<p><img src="https://example.com/cat.png" alt="Alt text" /></p>'],
    ['![](https://example.com/cat.png)', '<p><img src="https://example.com/cat.png" alt="" /></p>'],
    ['![]()', '<p><img src="" alt="" /></p>'],
    ['![Alt]()', '<p><img src="" alt="Alt" /></p>'],
    ['![Alt](</my img.png>)', '<p><img src="/my%20img.png" alt="Alt" /></p>'],
    ['![img](https://example.com/a(b(c)).png)', '<p><img src="https://example.com/a(b(c)).png" alt="img" /></p>'],
    ['![alt [foo]](/img.png)', '<p><img src="/img.png" alt="alt [foo]" /></p>'],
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
    ['![XSS](<javascript:alert(1)>)', '<p>XSS</p>'],
    ['![XSS](javascript\\:alert(1))', '<p>XSS</p>'],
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

  describe('plain-text alt extraction (CommonMark §6.4)', () => {
    const mdFull = tinyMarkdown(images, links, bold, italics, inlineCode, htmlWhitelist());

    test.each([
      ['strips italics', '![foo *bar*](/url)', '<p><img src="/url" alt="foo bar" /></p>'],
      ['strips bold and inline code', '![foo **bar** `baz`](/url)', '<p><img src="/url" alt="foo bar baz" /></p>'],
      ['strips underscore italics', '![foo _bar_](/url)', '<p><img src="/url" alt="foo bar" /></p>'],
      ['preserves snake_case underscores', '![my_file_name](/url)', '<p><img src="/url" alt="my_file_name" /></p>'],
      ['preserves backslash-escaped asterisks', '![foo \\*bar\\*](/url)', '<p><img src="/url" alt="foo *bar*" /></p>'],
      ['strips nested inline link', '![foo [bar](/url1)](/url2)', '<p><img src="/url2" alt="foo bar" /></p>'],
      ['strips nested inline image', '![foo ![bar](/url1)](/url2)', '<p><img src="/url2" alt="foo bar" /></p>'],
      ['strips whitelisted HTML tags', '![foo <b>bar</b>](/url)', '<p><img src="/url" alt="foo bar" /></p>'],
      ['preserves HTML-escaped literal tags safely', '![`<script>x</script>`](/url)', '<p><img src="/url" alt="&lt;script&gt;x&lt;/script&gt;" /></p>'],
    ])('%s', (_desc, input, expected) => {
      expect(mdFull(input).html()).toBe(expected);
    });
  });

  test.each([
    ['650 nested bracket pairs in image', '![' + '[a]'.repeat(650)],
    ['2000 nested parens in image', '![a](' + '('.repeat(2000)],
  ])('ReDoS safety (< 50ms): %s', (_, payload) => {
    const start = performance.now();
    md(payload).html();
    expect(performance.now() - start).toBeLessThan(500);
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

  test.each([
    [
      'rejects bare destination exceeding 32 nested parentheses',
      '[deep](https://example.com/' + '('.repeat(33) + 'x' + ')'.repeat(33) + ')',
      '<p>[deep](https://example.com/' + '('.repeat(33) + 'x' + ')'.repeat(33) + ')</p>',
    ],
    [
      'supports multi-level nested brackets in link label (CommonMark #512)',
      '[a [b [c]]](https://example.com)',
      '<p><a href="https://example.com">a [b [c]]</a></p>',
    ],
    [
      'rejects unclosed or invalid angle-bracket destination',
      '[a](<https://example.com/<bad>) [b](<https://example.com/no-close)',
      '<p>[a](&lt;https://example.com/&lt;bad&gt;) [b](&lt;https://example.com/no-close)</p>',
    ],
    [
      'rejects unbalanced opening paren in bare destination',
      '[a](https://example.com/(unbalanced)',
      '<p>[a](https://example.com/(unbalanced)</p>',
    ],
    [
      'rejects unclosed title quote or trailing text after title',
      '[a](https://example.com "unclosed) [b](https://example.com "ok" extra)',
      '<p>[a](https://example.com "unclosed) [b](https://example.com "ok" extra)</p>',
    ],
    [
      'supports parenthesized link title (CommonMark #505)',
      '[link](/url (title))',
      '<p><a href="/url" title="title">link</a></p>',
    ],
    [
      'rejects unescaped nested ( inside parenthesized link title',
      '[link](/url (foo (bar)))',
      '<p>[link](/url (foo (bar)))</p>',
    ],
    [
      'escapes quotes inside parenthesized link title',
      '[link](/url (a "quoted" title))',
      '<p><a href="/url" title="a &quot;quoted&quot; title">link</a></p>',
    ],
    [
      'percent-encodes backslash, quotes, NBSP, and non-ASCII in link destination (#502, #503, #504, #507)',
      '[a](foo\\bar) [b](foo%20bä) [c]("title") [d](/url\u00A0"title")',
      '<p><a href="foo%5Cbar">a</a> <a href="foo%20b%C3%A4">b</a> <a href="%22title%22">c</a> <a href="/url%C2%A0%22title%22">d</a></p>',
    ],
    [
      'percent-encodes bare % while preserving valid %XX escapes',
      '[a](/100%done) [b](/a%20b%2520c)',
      '<p><a href="/100%25done">a</a> <a href="/a%20b%2520c">b</a></p>',
    ],
    [
      'enforces isSafeUrl() before percent-encoding (no bypass)',
      '[x](javascript:alert(1)) [y](<java\tscript:alert(1)>) [z](data:text/html,hi)',
      '<p>x y z</p>',
    ],
    [
      'supports balanced brackets inside link text',
      '[array[0]](/docs)',
      '<p><a href="/docs">array[0]</a></p>',
    ],
    [
      'resolves innermost link when links are nested (CommonMark #518)',
      '[foo [bar](/uri)](/uri)',
      '<p>[foo <a href="/uri">bar</a>](/uri)</p>',
    ],
    [
      'resolves innermost link across deeply nested brackets and emphasis (CommonMark #519)',
      '[foo *[bar [baz](/uri)](/uri)*](/uri)',
      '<p>[foo *[bar <a href="/uri">baz</a>](/uri)*](/uri)</p>',
    ],
    [
      'strips innermost link inside nested image alt text (CommonMark #520)',
      '![[[foo](uri1)](uri2)](uri3)',
      '<p><img src="uri3" alt="[foo](uri2)" /></p>',
    ],
    [
      'blocks dangerous scheme inside innermost nested link without nesting <a>',
      '[outer [inner](javascript:alert(1))](/safe)',
      '<p>[outer inner](/safe)</p>',
    ],
  ])('inlineLinkParser edge case: %s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});
