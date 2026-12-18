import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { htmlEntitiesLite } from '../htmlEntitiesLite';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { emphasis } from '../emphasis';
import { bold } from '../bold';
import { italics } from '../italics';
import { links } from '../links';
import { images } from '../images';
import { referenceLinks } from '../referenceLinks';
import { lists } from '../lists';
import { autolink } from '../autolink';
import { brs } from '../brs';
import { typography } from '../typography';
import { htmlWhitelist } from '../htmlWhitelist';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { basicPreset, standardPreset, tinyMarkdownStandard } from '../../presets';

describe('htmlEntitiesLite module', () => {
  describe('Numeric decimal character references', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['ASCII hash', '&#35;', '<p>#</p>'],
      ['Cyrillic & Greek', '&#1234; &#992;', '<p>Ӓ Ϡ</p>'],
      ['Leading zeros', '&#0000065;', '<p>A</p>'],
      ['Astral plane emoji', '&#128512;', '<p>😀</p>'],
      ['Max valid Unicode (U+10FFFF)', '&#1114111;', '<p>\u{10FFFF}</p>'],
      ['Zero maps to U+FFFD', '&#0;', '<p>\uFFFD</p>'],
      ['Multi-zero maps to U+FFFD', '&#0000;', '<p>\uFFFD</p>'],
      ['Low surrogate start (0xD800) maps to U+FFFD', '&#55296;', '<p>\uFFFD</p>'],
      ['Mid surrogate (0xDB00) maps to U+FFFD', '&#56064;', '<p>\uFFFD</p>'],
      ['High surrogate end (0xDFFF) maps to U+FFFD', '&#57343;', '<p>\uFFFD</p>'],
      ['Above max Unicode (0x110000) maps to U+FFFD', '&#1114112;', '<p>\uFFFD</p>'],
      ['7-digit out-of-range maps to U+FFFD', '&#9999999;', '<p>\uFFFD</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Numeric hexadecimal character references', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['Uppercase X quote escapes to &quot;', '&#X22;', '<p>&quot;</p>'],
      ['Lowercase x quote escapes to &quot;', '&#x22;', '<p>&quot;</p>'],
      ['Malayalam & Kannada', '&#XD06; &#xcab;', '<p>ആ ಫ</p>'],
      ['Astral plane emoji (lowercase x)', '&#x1f600;', '<p>😀</p>'],
      ['Astral plane emoji (uppercase X)', '&#X1F600;', '<p>😀</p>'],
      ['Max valid Unicode (0x10FFFF)', '&#x10FFFF;', '<p>\u{10FFFF}</p>'],
      ['Zero hex maps to U+FFFD', '&#x0;', '<p>\uFFFD</p>'],
      ['Surrogate 0xD800 maps to U+FFFD', '&#xD800;', '<p>\uFFFD</p>'],
      ['Surrogate 0xDFFF maps to U+FFFD', '&#xDFFF;', '<p>\uFFFD</p>'],
      ['Out-of-range 0x110000 maps to U+FFFD', '&#x110000;', '<p>\uFFFD</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Curated security & HTML/URL syntax named entities', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['amp & AMP', '&amp; &AMP;', '<p>&amp; &amp;</p>'],
      ['lt, LT, gt, GT', '&lt; &LT; &gt; &GT;', '<p>&lt; &lt; &gt; &gt;</p>'],
      ['quot, QUOT, apos', '&quot; &QUOT; &apos;', "<p>&quot; &quot; '</p>"],
      ['colon, Tab, NewLine', 'a&colon;b&Tab;c&NewLine;d', '<p>a:b\tc\nd</p>'],
      ['slashes & semicolon', '&sol;&bsol;&semi;', '<p>/\\;</p>'],
      ['punctuation delimiters', '&num;&excl;&lpar;&rpar;&lsqb;&rsqb;&lcub;&rcub;', '<p>#!()[]{}</p>'],
      ['operators & symbols', '&equals;&plus;&comma;&period;&quest;&commat;&lowbar;&grave;&Hat;&tilde;&vert;&ast;&dollar;&percnt;', '<p>=+,.?@_`^\u02DC|*$%</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Curated everyday & publishing named entities', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['Spacing & legal', '&nbsp;&copy;&COPY;&reg;&REG;&trade;', '<p>\u00A0©©®®™</p>'],
      ['Dashes & ellipsis', '&mdash;&ndash;&hellip;', '<p>—–…</p>'],
      ['Curly quotes & guillemets', '&lsquo;&rsquo;&ldquo;&rdquo;&laquo;&raquo;', '<p>‘’“”«»</p>'],
      ['Bullets & math ops', '&bull;&middot;&times;&divide;&plusmn;&deg;', '<p>•·×÷±°</p>'],
      ['Currencies & sections', '&euro;&pound;&yen;&cent;&sect;&para;', '<p>€£¥¢§¶</p>'],
      ['Fractions', '&frac12;&frac14;&frac34;', '<p>½¼¾</p>'],
      ['Arrows', '&larr;&rarr;&uarr;&darr;&harr;', '<p>←→↑↓↔</p>'],
      ['Math comparisons & marks', '&minus;&infin;&ne;&le;&ge;&approx;&check;&cross;', '<p>−∞≠≤≥≈✓✗</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Unknown valid-syntax named entities pass through as-is', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['Latin accented (&eacute;, &ouml;)', 'caf&eacute; &ouml;l', '<p>caf&eacute; &ouml;l</p>'],
      ['Greek letters (&alpha;, &beta;, &Omega;)', '&alpha; + &beta; = &Omega;', '<p>&alpha; + &beta; = &Omega;</p>'],
      ['Suit symbols (&clubs;, &hearts;)', '&clubs; &hearts;', '<p>&clubs; &hearts;</p>'],
      ['Case sensitivity (&Copy; passes through as-is)', '&Copy;', '<p>&Copy;</p>'],
      ['Prototype keys (&constructor;, &toString;) never resolve to Object.prototype', '&constructor; &toString;', '<p>&constructor; &toString;</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Invalid or non-entity sequences are still escaped', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['Missing semicolon (&nbsp)', '&nbsp', '<p>&amp;nbsp</p>'],
      ['Missing semicolon (&copy)', '&copy', '<p>&amp;copy</p>'],
      ['Missing semicolon (&eacute)', '&eacute', '<p>&amp;eacute</p>'],
      ['Single-letter unknown (&x;)', '&x;', '<p>&amp;x;</p>'],
      ['Empty numeric (&#; and &#x;)', '&#; &#x;', '<p>&amp;#; &amp;#x;</p>'],
      ['8 decimal digits (>7 limit)', '&#87654321;', '<p>&amp;#87654321;</p>'],
      ['7 hex digits (>6 limit)', '&#x1234567;', '<p>&amp;#x1234567;</p>'],
      ['Hex without x prefix', '&#abcdef0;', '<p>&amp;#abcdef0;</p>'],
      ['Invalid punctuation inside entity', '&hi?;', '<p>&amp;hi?;</p>'],
      ['Underscore in name (&__proto__;)', '&__proto__;', '<p>&amp;__proto__;</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Isolation with code, escapes, raw HTML, and Markdown syntax', () => {
    const md = tinyMarkdown(
      inlineCode,
      codeBlocks,
      indentedCodeBlocks,
      emphasis,
      lists,
      links,
      referenceLinks,
      images,
      autolink({ emails: true, bareUrls: false }),
      htmlUnrestricted,
      htmlEntitiesLite
    );

    test.each([
      ['Inline code span untouched (known entity)', '`&copy; &#35;`', '<p><code>&amp;copy; &amp;#35;</code></p>'],
      ['Inline code span untouched (unknown entity)', '`caf&eacute;`', '<p><code>caf&amp;eacute;</code></p>'],
      ['Fenced code block untouched', '```\n&copy; &eacute; &#35;\n```', '<pre><code>&amp;copy; &amp;eacute; &amp;#35;\n</code></pre>'],
      ['Indented code block untouched', '    &copy; &eacute;', '<pre><code>&amp;copy; &amp;eacute;\n</code></pre>'],
      ['Backslash-escaped ampersand untouched (known & unknown)', '\\&copy; \\&eacute; \\&#35;', '<p>&amp;copy; &amp;eacute; &amp;#35;</p>'],
      ['Escaped backslash before entity decodes entity', '\\\\&copy; \\\\&eacute;', '<p>\\© \\&eacute;</p>'],
      ['Raw HTML attributes untouched', '<a href="&ouml;.html">', '<a href="&ouml;.html">'],
      ['Angle-bracket autolink untouched', '<https://example.com/?a=1&copy=2>', '<p><a href="https://example.com/?a=1&amp;copy=2">https://example.com/?a=1&amp;copy=2</a></p>'],
      ['Decoded asterisk does not trigger emphasis', '&#42;foo&#42;\n*foo*', '<p>*foo*\n<em>foo</em></p>'],
      ['Decoded asterisk does not trigger list', '&#42; foo\n\n* foo', '<p>* foo</p>\n<ul>\n<li>foo</li>\n</ul>'],
      ['Decoded newlines stay literal in paragraph', 'foo&#10;&#10;bar', '<p>foo\n\nbar</p>'],
      ['Decoded &quot; does not delimit link title', '[a](url &quot;tit&quot;)', '<p>[a](url &quot;tit&quot;)</p>'],
      ['Inline link URL and title decode lite & numeric entities', '[foo](/path&sol;a "Copyright &copy; &#50;&#48;&#50;&#54;")', '<p><a href="/path/a" title="Copyright © 2026">foo</a></p>'],
      ['Reference link URL and title decode lite & numeric entities', '[foo]\n\n[foo]: /path&sol;a "Copyright &copy; &#50;&#48;&#50;&#54;"', '<p><a href="/path/a" title="Copyright © 2026">foo</a></p>'],
      ['Reference link unknown entity stays escaped in attribute (documented limitation)', '[foo]\n\n[foo]: /caf&eacute; "caf&eacute;"', '<p><a href="/caf&amp;eacute;" title="caf&amp;eacute;">foo</a></p>'],
      ['Reference link without ampersands passes through cleanly', '[plain]\n\n[plain]: https://example.com/ok "Plain Title"', '<p><a href="https://example.com/ok" title="Plain Title">plain</a></p>'],
      ['Image alt and title decode lite entities', '![&copy; logo](/img.png "A &mdash; B")', '<p><img src="/img.png" alt="© logo" title="A — B" /></p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('Reverse plugin registration order still isolates inlineCode and htmlWhitelist (SEC-06)', () => {
      const reversed = tinyMarkdown(htmlEntitiesLite, htmlWhitelist(), inlineCode, bold, italics);
      expect(reversed('`&copy;` `&eacute;` <kbd>&copy; &eacute;</kbd> &copy; &eacute;').html()).toBe(
        '<p><code>&amp;copy;</code> <code>&amp;eacute;</code> <kbd>© &eacute;</kbd> © &eacute;</p>'
      );
    });
  });

  describe('Security & XSS invariants', () => {
    const md = tinyMarkdown(
      inlineCode,
      links,
      images,
      referenceLinks,
      brs,
      typography,
      htmlWhitelist(),
      htmlEntitiesLite
    );

    test.each([
      ['Named &lt;script&gt; stays escaped', '&lt;script&gt;alert(1)&lt;/script&gt;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Uppercase &LT;script&GT; stays escaped', '&LT;script&GT;alert(1)&LT;/script&GT;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Decimal &#60;script&#62; stays escaped', '&#60;script&#62;alert(1)&#60;/script&#62;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Hex &#x3C;script&#x3E; stays escaped', '&#x3C;script&#x3E;alert(1)&#x3C;/script&#x3E;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Double-decoding &amp;lt; does not decode twice', '&amp;lt;script&amp;gt;', '<p>&amp;lt;script&amp;gt;</p>'],
      ['Double-decoding &#38;#60; does not decode twice', '&#38;#60;script&#38;#62;', '<p>&amp;#60;script&amp;#62;</p>'],
      ['Double-decoding &amp;eacute; does not pass through as raw entity', '&amp;eacute;', '<p>&amp;eacute;</p>'],
      ['Named-colon javascript: link blocked', '[click](javascript&colon;alert(1))', '<p>click</p>'],
      ['Named-Tab javascript: link blocked', '[click](java&Tab;script:alert(1))', '<p>click</p>'],
      ['Named-NewLine javascript: link blocked', '[click](java&NewLine;script:alert(1))', '<p>click</p>'],
      ['Decimal entity-obfuscated javascript: link blocked', '[click](&#106;avascript:alert(1))', '<p>click</p>'],
      ['Hex entity-obfuscated javascript: link blocked', '[click](&#x6A;avascript:alert(1))', '<p>click</p>'],
      ['Control-char + named colon javascript: link blocked', '[click](java&#x09;script&colon;alert(1))', '<p>click</p>'],
      ['Entity-obfuscated protocol-relative // link blocked (RT-13)', '[click](&sol;&sol;evil.example/x)', '<p>click</p>'],
      ['Entity-obfuscated backslash-authority \\\\ link blocked (RT-13)', '[click](&bsol;&bsol;evil.example/x)', '<p>click</p>'],
      ['Entity-obfuscated javascript: image blocked', '![alt](javascript&colon;alert(1))', '<p>alt</p>'],
      ['Entity-obfuscated javascript: reference link blocked', '[click][x]\n\n[x]: &#106;avascript:alert(1)', '<p>click</p>'],
      ['Named-colon + Tab javascript: reference link blocked', '[click][x]\n\n[x]: java&Tab;script&colon;alert(1)', '<p>click</p>'],
      ['Protocol-relative &sol;&sol; reference link blocked', '[click][x]\n\n[x]: &sol;&sol;evil.example/x', '<p>click</p>'],
      ['Decimal quote in link title stays attribute-escaped', '[x](https://example.com "a&#34; onclick=&#34;alert(1)")', '<p><a href="https://example.com" title="a&quot; onclick=&quot;alert(1)">x</a></p>'],
      ['Hex quote in link title stays attribute-escaped', '[x](https://example.com "a&#x22; onclick=&#x22;alert(1)")', '<p><a href="https://example.com" title="a&quot; onclick=&quot;alert(1)">x</a></p>'],
      ['Named quote in image alt stays attribute-escaped', '![a&quot; onerror=&quot;alert(1)](https://example.com/a.png)', '<p><img src="https://example.com/a.png" alt="a&quot; onerror=&quot;alert(1)" /></p>'],
      ['Unknown pass-through entity cannot smuggle tags or attributes', '&eacute;<script>alert(1)</script>&alpha;', '<p>&eacute;&lt;script&gt;alert(1)&lt;/script&gt;&alpha;</p>'],
      ['Unknown pass-through entity in htmlWhitelist attribute stays safe', '<a href="javascript&colon;alert(1)">x</a>', '<p><a>x</a></p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('Decoded newline inside link title does not trigger SEC-12 brs/typography attribute breakout', () => {
      const html = md('![a](https://example.com/a.png "hi  &#10;there") [c](onerror=alert(1)//)').html();
      expect(html).not.toContain('<br>');
      expect(html).toBe(
        '<p><img src="https://example.com/a.png" alt="a" title="hi  \nthere" /> <a href="onerror=alert(1)//">c</a></p>'
      );
    });

    test('Numeric sentinel entities (&#26; / &#x1A;) cannot forge or expand stash tokens (SEC-02)', () => {
      const html1 = md('`<b>x</b>` [a](https://example.com/&#26;0&#26;)').html();
      expect(html1).not.toContain('\u001A');
      expect(html1).toBe('<p><code>&lt;b&gt;x&lt;/b&gt;</code> <a href="https://example.com/0">a</a></p>');

      const html2 = md('`<b>x</b>` &#x1A;0&#x1A;').html();
      expect(html2).not.toContain('\u001A');
      expect(html2).toBe('<p><code>&lt;b&gt;x&lt;/b&gt;</code> 0</p>');
    });
  });

  describe('ReDoS & linear-time performance', () => {
    const md = tinyMarkdown(htmlEntitiesLite);

    test.each([
      ['50k consecutive ampersands', '&'.repeat(50_000)],
      ['50k &a repeats without semicolons', '&a'.repeat(25_000)],
      ['50k &# repeats without semicolons', '&#'.repeat(25_000)],
      ['50k long unclosed entity prefixes', '&aaaaaaaaaa'.repeat(5_000)],
      ['10k unknown pass-through entities', '&eacute;'.repeat(10_000)],
    ])('%s completes in < 150 ms', (_, input) => {
      const start = performance.now();
      const out = md(input).html();
      const elapsed = performance.now() - start;
      expect(out.length).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('Strict opt-in isolation from presets', () => {
    test('htmlEntitiesLite is NOT included in basicPreset or standardPreset', () => {
      expect(basicPreset).not.toContain(htmlEntitiesLite);
      expect(standardPreset).not.toContain(htmlEntitiesLite);
      expect(tinyMarkdownStandard('&copy; &eacute; &#35;').html()).toBe(
        '<p>&amp;copy; &amp;eacute; &amp;#35;</p>'
      );
    });
  });
});
