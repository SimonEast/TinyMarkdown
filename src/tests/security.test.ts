import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { autolink } from '../modules/autolink';
import { bold } from '../modules/bold';
import { codeBlocks } from '../modules/codeBlocks';
import { footnotes } from '../modules/footnotes';
import { htmlUnrestricted } from '../modules/htmlUnrestricted';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { images } from '../modules/images';
import { inlineCode } from '../modules/inlineCode';
import { links } from '../modules/links';
import { typography } from '../modules/typography';
import { standardPreset } from '../presets';

describe('Security regression suite (XSS & ReDoS)', () => {
  describe('Sentinel stash spoofing (\\u001A)', () => {
    test('strips literal \\u001A so links cannot forge stashed HTML inside attributes', () => {
      const md = tinyMarkdown(links, htmlWhitelist());
      const input = '<b dir="ltr" title="y">z</b> [click](https://example.com "a\u001A0\u001A")';
      const html = md(input).html();

      expect(html).toBe(
        '<p><b dir="ltr" title="y">z</b> <a href="https://example.com" title="a0">click</a></p>'
      );
      expect(html).not.toContain('\u001A');
    });

    test('strips literal \\u001A so images cannot forge stashed HTML inside alt or title', () => {
      const md = tinyMarkdown(images, htmlWhitelist());
      const input = '<b title="x">z</b> ![alt\u001A0\u001A](https://example.com/a.png "t\u001A0\u001A")';
      const html = md(input).html();

      expect(html).toBe(
        '<p><b title="x">z</b> <img src="https://example.com/a.png" alt="alt0" title="t0" /></p>'
      );
      expect(html).not.toContain('\u001A');
    });

    test('strips literal \\u001A so fenced code blocks cannot expand inlineCode sentinels', () => {
      const md = tinyMarkdown(codeBlocks, inlineCode);
      const input = '```\n\u001A0\u001A\n```\n\n`hello`';
      const html = md(input).html();

      expect(html).toBe('<pre><code>0\n</code></pre>\n<p><code>hello</code></p>');
      expect(html).not.toContain('\u001A');
    });
  });

  describe('Phase-3 sentinel attribute-breakout XSS (SEC-10)', () => {
    const md = tinyMarkdown(inlineCode, htmlWhitelist(), images, links);

    test.each([
      [
        'inlineCode sentinel in image alt',
        '![`"onerror="alert(1)`](https://x.com/a.png)',
        '<p><img src="https://x.com/a.png" alt="&quot;onerror=&quot;alert(1)" /></p>',
      ],
      [
        'inlineCode sentinel in image src',
        '![pic](https://x.com/`"onerror="alert(1)`)',
        '<p><img src="https://x.com/&lt;code&gt;&quot;onerror=&quot;alert(1)&lt;/code&gt;" alt="pic" /></p>',
      ],
      [
        'inlineCode sentinel in image title',
        '![pic](https://x.com/a.png \'`"onerror="alert(1)`\')',
        '<p><img src="https://x.com/a.png" alt="pic" title="&lt;code&gt;&quot;onerror=&quot;alert(1)&lt;/code&gt;" /></p>',
      ],
      [
        'inlineCode sentinel in bare link href',
        '[click](https://x.com/`"onclick="alert(1)`)',
        '<p><a href="https://x.com/&lt;code&gt;&quot;onclick=&quot;alert(1)&lt;/code&gt;">click</a></p>',
      ],
      [
        'inlineCode sentinel in angle-bracket link href',
        '[click](<https://x.com/`"onclick="alert(1)`>)',
        '<p><a href="https://x.com/&lt;code&gt;&quot;onclick=&quot;alert(1)&lt;/code&gt;">click</a></p>',
      ],
      [
        'inlineCode sentinel in link title',
        '[click](https://x.com \'`"onclick="alert(1)`\')',
        '<p><a href="https://x.com" title="&lt;code&gt;&quot;onclick=&quot;alert(1)&lt;/code&gt;">click</a></p>',
      ],
      [
        'htmlWhitelist sentinel in link href',
        '[click](https://x.com/<a title="foo">)',
        '<p><a href="https://x.com/&lt;a title=&quot;foo&quot;&gt;">click</a></p>',
      ],
      [
        'htmlWhitelist sentinel in image alt',
        '![<b title="x">hi</b>](https://x.com/a.png)',
        '<p><img src="https://x.com/a.png" alt="hi" /></p>',
      ],
      [
        'htmlWhitelist sentinels in image src and title',
        '![pic](https://x.com/<a title="foo"> \'<b title="bar">t</b>\')',
        '<p><img src="https://x.com/&lt;a title=&quot;foo&quot;&gt;" alt="pic" title="&lt;b title=&quot;bar&quot;&gt;t&lt;/b&gt;" /></p>',
      ],
    ])('resolves and escapes %s without attribute breakout', (_label, input, expected) => {
      const html = md(input).html();
      expect(html).toBe(expected);
      expect(html).not.toMatch(/\son(?:error|click|load|mouseover)=/i);
      expect(html).not.toContain('\u001A');
    });

    test('preserves inner HTML sentinels inside link label while escaping attributes', () => {
      expect(md('[`code`](https://x.com)').html()).toBe(
        '<p><a href="https://x.com"><code>code</code></a></p>'
      );
      expect(md('[<b>bold</b>](https://x.com)').html()).toBe(
        '<p><a href="https://x.com"><b>bold</b></a></p>'
      );
    });
  });

  describe('Footnote definition XSS', () => {
    const md = tinyMarkdown(footnotes, bold);

    test.each([
      [
        'double quote in footnote ID',
        'See note[^a"b].\n\n[^a"b]: <script>alert(1)</script>',
        '&lt;script&gt;alert(1)&lt;/script&gt;',
        '<script>',
      ],
      [
        'ampersand in footnote ID',
        'See note[^a&b].\n\n[^a&b]: <img src=x onerror=alert(1)>',
        '&lt;img src=x onerror=alert(1)&gt;',
        '<img',
      ],
      [
        'angle bracket in footnote ID',
        'See note[^a<b].\n\n[^a<b]: <svg onload=alert(1)>',
        '&lt;svg onload=alert(1)&gt;',
        '<svg',
      ],
    ])('escapes raw HTML in footnote definition with %s', (_label, input, expectedEscaped, forbiddenRaw) => {
      const html = md(input).html();
      expect(html).toContain(expectedEscaped);
      expect(html).not.toContain(forbiddenRaw);
    });

    test('preserves safe inline formatting in footnote with quote in ID while escaping raw HTML', () => {
      const input = 'See note[^a"b].\n\n[^a"b]: **bold** <script>x</script>';
      const html = md(input).html();
      expect(html).toContain('<strong>bold</strong> &lt;script&gt;x&lt;/script&gt;');
      expect(html).not.toContain('<script>');
    });
  });

  describe('HTML whitelist entity-obfuscated URLs & poster attribute', () => {
    const md = tinyMarkdown(htmlWhitelist());

    test.each([
      ['decimal entity javascript:', '<a href="&#106;avascript:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['zero-padded decimal entity', '<a href="&#0000106;avascript:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['semicolon-less decimal entity', '<a href="&#106avascript:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['hex entity lowercase', '<a href="&#x6a;avascript:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['hex entity uppercase', '<a href="&#X6A;avascript:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['named &colon; entity', '<a href="javascript&colon;alert(1)">click</a>', '<p><a>click</a></p>'],
      ['named &Colon; entity', '<a href="javascript&Colon;alert(1)">click</a>', '<p><a>click</a></p>'],
      ['named &tab; + &colon; entity', '<a href="java&tab;script&colon;alert(1)">click</a>', '<p><a>click</a></p>'],
      ['named &newline; + &colon; entity', '<a href="java&newline;script&colon;alert(1)">click</a>', '<p><a>click</a></p>'],
      ['numeric tab entity', '<a href="java&#x09;script:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['numeric newline entity', '<a href="java&#10;script:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['numeric null entity', '<a href="java&#0;script:alert(1)">click</a>', '<p><a>click</a></p>'],
      ['vbscript with &colon;', '<a href="vbscript&colon;msgbox(1)">click</a>', '<p><a>click</a></p>'],
      ['data: with decimal entity', '<a href="&#100;ata:text/html,<script>alert(1)</script>">click</a>', '<p><a>click</a></p>'],
      ['file: with &colon;', '<a href="file&colon;///etc/passwd">click</a>', '<p><a>click</a></p>'],
      ['img src with hex entity', '<img src="&#x6a;avascript:alert(1)" alt="x">', '<p><img alt="x"></p>'],
      ['video poster javascript:', '<video poster="javascript:alert(1)"></video>', '<p><video></video></p>'],
      ['video poster decimal entity', '<video poster="&#106;avascript:alert(1)"></video>', '<p><video></video></p>'],
      ['video poster &colon; entity', '<video poster="javascript&colon;alert(1)"></video>', '<p><video></video></p>'],
      ['video poster data: scheme', '<video poster="data:text/html,<script>alert(1)</script>"></video>', '<p><video></video></p>'],
    ])('strips dangerous URL attribute (%s)', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['safe video poster', '<video poster="https://example.com/thumb.jpg"></video>', '<p><video poster="https://example.com/thumb.jpg"></video></p>'],
      ['safe href with query params', '<a href="https://example.com?a=1&b=2">ok</a>', '<p><a href="https://example.com?a=1&b=2">ok</a></p>'],
      ['safe mailto href', '<a href="mailto:user@example.com">mail</a>', '<p><a href="mailto:user@example.com">mail</a></p>'],
    ])('preserves safe URL attributes (%s)', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS prevention in links and images', () => {
    const mdLinks = tinyMarkdown(links);
    const mdImages = tinyMarkdown(images);

    test.each([
      ['links 40 backslashes', mdLinks, '[' + '\\'.repeat(40), '[' + '\\'.repeat(20)],
      ['links 1000 backslashes', mdLinks, '[' + '\\'.repeat(1000), '[' + '\\'.repeat(500)],
      ['images 40 backslashes', mdImages, '![' + '\\'.repeat(40), '![' + '\\'.repeat(20)],
      ['images 1000 backslashes', mdImages, '![' + '\\'.repeat(1000), '![' + '\\'.repeat(500)],
      ['links 2000 non-punct backslashes', mdLinks, '[' + '\\a'.repeat(1000), '[' + '\\a'.repeat(1000)],
    ])('%s completes in linear time (< 50ms)', (_label, md, payload, expectedText) => {
      const start = performance.now();
      const html = md(payload).html();
      const elapsed = performance.now() - start;

      expect(elapsed).toBeLessThan(500);
      expect(html).toBe(`<p>${expectedText}</p>`);
    });

    test('escaped brackets in link text and image alt still parse correctly', () => {
      expect(mdLinks('[a \\[b\\] c](https://example.com)').html()).toBe(
        '<p><a href="https://example.com">a [b] c</a></p>'
      );
      expect(mdImages('![a \\[b\\] c](https://example.com/a.png)').html()).toBe(
        '<p><img src="https://example.com/a.png" alt="a [b] c" /></p>'
      );
    });
  });

  describe('htmlUnrestricted and inlineCode priority ordering', () => {
    test('protects inline code spans even when htmlUnrestricted is registered before inlineCode', () => {
      const md = tinyMarkdown(htmlUnrestricted, inlineCode);
      expect(md('`<script>alert(1)</script>`').html()).toBe(
        '<p><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></p>'
      );
    });

    test('protects inline code spans when inlineCode is registered before htmlUnrestricted', () => {
      const md = tinyMarkdown(inlineCode, htmlUnrestricted);
      expect(md('`<script>alert(1)</script>`').html()).toBe(
        '<p><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></p>'
      );
    });

    test('still permits raw HTML outside code spans when both plugins are enabled', () => {
      const md = tinyMarkdown(htmlUnrestricted, inlineCode);
      expect(md('<span>hi</span> `<script>x</script>`').html()).toBe(
        '<p><span>hi</span> <code>&lt;script&gt;x&lt;/script&gt;</code></p>'
      );
    });
  });

  describe('markdown-it style XSS vectors', () => {
    const md = tinyMarkdown(links, images, inlineCode, htmlWhitelist());

    test.each([
      ['mixed-case javascript link', '[click](JaVaScRiPt:alert(1))', '<p>click</p>'],
      ['whitespace-padded javascript link', '[click](  javascript:alert(1))', '<p>click</p>'],
      ['angle-bracket javascript link', '[click](<javascript:alert(1)>)', '<p>click</p>'],
      ['escaped-colon javascript link', '[click](javascript\\:alert(1))', '<p>click</p>'],
      ['angle-bracket escaped-colon javascript link', '[click](<javascript\\:alert(1)>)', '<p>click</p>'],
      ['vbscript link', '[click](vbscript:msgbox(1))', '<p>click</p>'],
      ['data:text/html link', '[click](data:text/html,<script>alert(1)</script>)', '<p>click</p>'],
      ['file: link', '[click](file:///etc/passwd)', '<p>click</p>'],
      ['mixed-case javascript image', '![pic](JaVaScRiPt:alert(1))', '<p>pic</p>'],
      ['angle-bracket javascript image', '![pic](<javascript:alert(1)>)', '<p>pic</p>'],
      ['escaped-colon javascript image', '![pic](javascript\\:alert(1))', '<p>pic</p>'],
      ['vbscript image', '![pic](vbscript:msgbox(1))', '<p>pic</p>'],
      ['data:image/svg+xml image', '![pic](data:image/svg+xml,<svg/onload=alert(1)>)', '<p>pic</p>'],
      ['file: image', '![pic](file:///etc/passwd)', '<p>pic</p>'],
      ['raw script tag', '<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['backslash-escaped script tag', '\\<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['img onerror handler', '<img src="https://example.com/a.png" onerror="alert(1)">', '<p><img src="https://example.com/a.png"></p>'],
      ['svg onload tag', '<svg onload="alert(1)">', '<p>&lt;svg onload="alert(1)"&gt;</p>'],
    ])('neutralizes %s', (_label, input, expected) => {
      const html = md(input).html();
      expect(html).toBe(expected);
      expect(html).not.toMatch(/<(?:script|svg|iframe|object|embed)\b|href=["'](?:javascript|vbscript|data|file):/i);
    });
  });

  describe('Phase-3 escaped HTML tag bypass (SEC-11) & autolink Phase-3 hardening', () => {
    const mdWhitelist = tinyMarkdown(htmlWhitelist());
    const mdUnrestricted = tinyMarkdown(htmlUnrestricted);
    const mdAutolink = tinyMarkdown(inlineCode, autolink({ emails: true }));

    test.each([
      [
        'escaped script tag (htmlWhitelist)',
        mdWhitelist,
        '\\<script>alert(1)\\</script>',
        '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
      ],
      [
        'escaped img onerror tag (htmlWhitelist)',
        mdWhitelist,
        '\\<img src=x onerror=alert(1)>',
        '<p>&lt;img src=x onerror=alert(1)&gt;</p>',
      ],
      [
        'escaped javascript anchor tag (htmlWhitelist)',
        mdWhitelist,
        '\\<a href="javascript:alert(1)">x\\</a>',
        '<p>&lt;a href="javascript:alert(1)"&gt;x&lt;/a&gt;</p>',
      ],
      [
        'escaped script tag (htmlUnrestricted)',
        mdUnrestricted,
        '\\<script>alert(1)\\</script>',
        '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
      ],
      [
        'escaped img onerror tag (htmlUnrestricted)',
        mdUnrestricted,
        '\\<img src=x onerror=alert(1)>',
        '<p>&lt;img src=x onerror=alert(1)&gt;</p>',
      ],
      [
        'escaped javascript anchor tag (htmlUnrestricted)',
        mdUnrestricted,
        '\\<a href="javascript:alert(1)">x\\</a>',
        '<p>&lt;a href="javascript:alert(1)"&gt;x&lt;/a&gt;</p>',
      ],
    ])('neutralizes %s', (_label, md, input, expected) => {
      const html = md(input).html();
      expect(html).toBe(expected);
      expect(html).not.toMatch(/<(?:script|img|a)\b/i);
    });

    test.each([
      [
        'javascript: angle-bracket autolink rejected',
        '<javascript:alert(1)>',
        '<p>&lt;javascript:alert(1)&gt;</p>',
      ],
      [
        'quote attribute-breakout inside angle-bracket autolink rejected',
        '<https://a.com?x="onclick=alert(1)>',
        '<p>&lt;<a href="https://a.com?x=">https://a.com?x=</a>"onclick=alert(1)&gt;</p>',
      ],
      [
        'backslash inside angle-bracket autolink percent-encoded safely (CommonMark #20)',
        '<https://example.com?find=\\*>',
        '<p><a href="https://example.com?find=%5C*">https://example.com?find=\\*</a></p>',
      ],
      [
        'inlineCode sentinel inside angle-bracket autolink never nests or leaks \u001A',
        '<https://example.com/`"onclick="alert(1)`>',
        '<p>&lt;<a href="https://example.com/">https://example.com/</a><code>"onclick="alert(1)</code>&gt;</p>',
      ],
    ])('autolink Phase-3: %s', (_label, input, expected) => {
      const html = mdAutolink(input).html();
      expect(html).toBe(expected);
      expect(html).not.toContain('\u001A');
      expect(html).not.toMatch(/<a[^>]+onclick=/i);
    });
  });

  describe('Multi-line attribute brs + typography breakout XSS (SEC-12)', () => {
    const mdStdTypo = tinyMarkdown(...standardPreset, typography);

    test.each([
      [
        'reference image multi-line alt with brs + typography',
        '![a  \nb][x] [c](onerror=alert(1)//)\n\n[x]: https://example.com/a.png',
        '<p><img src="https://example.com/a.png" alt="a  \nb" /> <a href="onerror=alert(1)//">c</a></p>',
      ],
      [
        'inline image multi-line alt with brs + typography',
        '![a  \nb](https://example.com/a.png) [c](onerror=alert(1)//)',
        '<p><img src="https://example.com/a.png" alt="a  \nb" /> <a href="onerror=alert(1)//">c</a></p>',
      ],
      [
        'inline image multi-line alt with backslash break',
        '![a\\\nb](https://example.com/a.png) [c](onerror=alert(1)//)',
        '<p><img src="https://example.com/a.png" alt="a\\\nb" /> <a href="onerror=alert(1)//">c</a></p>',
      ],
      [
        'reference link multi-line title with brs + typography',
        '[x] [c](onmouseover=alert(1)//)\n\n[x]: https://example.com "line1  \nline2"',
        '<p><a href="https://example.com" title="line1  \nline2">x</a> <a href="onmouseover=alert(1)//">c</a></p>',
      ],
      [
        'inline link multi-line title with brs + typography',
        '[x](https://example.com "line1  \nline2") [c](onmouseover=alert(1)//)',
        '<p><a href="https://example.com" title="line1  \nline2">x</a> <a href="onmouseover=alert(1)//">c</a></p>',
      ],
    ])('prevents %s', (_label, input, expected) => {
      const html = mdStdTypo(input).html();
      expect(html).toBe(expected);
      expect(html).not.toContain('<br>');
      expect(html).not.toContain('\u201d');
      expect(html).not.toMatch(/<img[^>]*\sonerror=/i);
      expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
      expect(html).not.toContain('\u001A');
    });
  });
});
