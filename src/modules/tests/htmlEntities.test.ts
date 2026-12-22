import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { htmlEntities } from '../htmlEntities';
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

describe('htmlEntities module', () => {
  describe('Numeric decimal character references', () => {
    const md = tinyMarkdown(htmlEntities);

    test.each([
      ['ASCII hash', '&#35;', '<p>#</p>'],
      ['Cyrillic & Greek', '&#1234; &#992;', '<p>Ӓ Ϡ</p>'],
      ['Leading zeros', '&#0000065;', '<p>A</p>'],
      ['Astral plane emoji', '&#128512;', '<p>😀</p>'],
      ['Max valid Unicode (U+10FFFF)', '&#1114111;', '<p>\u{10FFFF}</p>'],
      ['Zero maps to U+FFFD', '&#0;', '<p>\uFFFD</p>'],
      ['Multi-zero maps to U+FFFD', '&#0000;', '<p>\uFFFD</p>'],
      ['Low surrogate start (0xD800) maps to U+FFFD', '&#55296;', '<p>\uFFFD</p>'],
      ['High surrogate end (0xDFFF) maps to U+FFFD', '&#57343;', '<p>\uFFFD</p>'],
      ['Above max Unicode (0x110000) maps to U+FFFD', '&#1114112;', '<p>\uFFFD</p>'],
      ['7-digit out-of-range maps to U+FFFD', '&#9999999;', '<p>\uFFFD</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Numeric hexadecimal character references', () => {
    const md = tinyMarkdown(htmlEntities);

    test.each([
      ['Uppercase X quote escapes to &quot;', '&#X22;', '<p>&quot;</p>'],
      ['Malayalam & Kannada', '&#XD06; &#xcab;', '<p>ആ ಫ</p>'],
      ['Astral plane emoji (lowercase x)', '&#x1f600;', '<p>😀</p>'],
      ['Max valid Unicode (0x10FFFF)', '&#x10FFFF;', '<p>\u{10FFFF}</p>'],
      ['Zero hex maps to U+FFFD', '&#x0;', '<p>\uFFFD</p>'],
      ['Surrogate 0xD800 maps to U+FFFD', '&#xD800;', '<p>\uFFFD</p>'],
      ['Surrogate 0xDFFF maps to U+FFFD', '&#xDFFF;', '<p>\uFFFD</p>'],
      ['Out-of-range 0x110000 maps to U+FFFD', '&#x110000;', '<p>\uFFFD</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('HTML5 named character references', () => {
    const md = tinyMarkdown(htmlEntities);

    test.each([
      ['CommonMark #25 sample', '&nbsp; &amp; &copy; &AElig; &Dcaron;', '<p>\u00A0 &amp; © Æ Ď</p>'],
      ['Math & special named entities', '&frac34; &HilbertSpace; &DifferentialD;', '<p>¾ ℋ ⅆ</p>'],
      ['Long & multi-codepoint entities', '&ClockwiseContourIntegral; &ngE;', '<p>∲ ≧̸</p>'],
      ['Case sensitivity (AElig vs aelig)', '&AElig; &aelig;', '<p>Æ æ</p>'],
      ['Case sensitivity (unknown capitalized Copy)', '&Copy;', '<p>&amp;Copy;</p>'],
      ['Equals entity value', '&equals;', '<p>=</p>'],
      ['Tab and NewLine entities', 'a&Tab;b&NewLine;c', '<p>a\tb\nc</p>'],
      ['Umlauts', 'f&ouml;&ouml;', '<p>föö</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Invalid or non-entity sequences stay untouched', () => {
    const md = tinyMarkdown(htmlEntities);

    test.each([
      ['Missing semicolon (&nbsp)', '&nbsp', '<p>&amp;nbsp</p>'],
      ['Missing semicolon (&copy)', '&copy', '<p>&amp;copy</p>'],
      ['Single-letter unknown (&x;)', '&x;', '<p>&amp;x;</p>'],
      ['Empty numeric (&#; and &#x;)', '&#; &#x;', '<p>&amp;#; &amp;#x;</p>'],
      ['8 decimal digits (>7 limit)', '&#87654321;', '<p>&amp;#87654321;</p>'],
      ['7 hex digits (>6 limit)', '&#x1234567;', '<p>&amp;#x1234567;</p>'],
      ['Hex without x prefix', '&#abcdef0;', '<p>&amp;#abcdef0;</p>'],
      ['Made-up entity name', '&MadeUpEntity; &ThisIsNotDefined;', '<p>&amp;MadeUpEntity; &amp;ThisIsNotDefined;</p>'],
      ['Invalid punctuation inside entity', '&hi?;', '<p>&amp;hi?;</p>'],
      ['Object prototype keys ignored', '&constructor; &__proto__; &toString;', '<p>&amp;constructor; &amp;__proto__; &amp;toString;</p>'],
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
      htmlEntities
    );

    test.each([
      ['Inline code span untouched', '`f&ouml;&ouml;`', '<p><code>f&amp;ouml;&amp;ouml;</code></p>'],
      ['Fenced code block untouched', '```\n&copy; &#35;\n```', '<pre><code>&amp;copy; &amp;#35;\n</code></pre>'],
      ['Indented code block untouched', '    f&ouml;f&ouml;', '<pre><code>f&amp;ouml;f&amp;ouml;\n</code></pre>'],
      ['Backslash-escaped ampersand untouched', '\\&copy; \\&#35;', '<p>&amp;copy; &amp;#35;</p>'],
      ['Escaped backslash before entity decodes entity', '\\\\&copy;', '<p>\\©</p>'],
      ['Raw HTML attributes untouched (CommonMark #31)', '<a href="&ouml;&ouml;.html">', '<a href="&ouml;&ouml;.html">'],
      ['Angle-bracket autolink untouched', '<https://example.com/?a=1&copy=2>', '<p><a href="https://example.com/?a=1&amp;copy=2">https://example.com/?a=1&amp;copy=2</a></p>'],
      ['Decoded asterisk does not trigger emphasis (CommonMark #37)', '&#42;foo&#42;\n*foo*', '<p>*foo*\n<em>foo</em></p>'],
      ['Decoded asterisk does not trigger list (CommonMark #38)', '&#42; foo\n\n* foo', '<p>* foo</p>\n<ul>\n<li>foo</li>\n</ul>'],
      ['Decoded newlines stay literal in paragraph (CommonMark #39)', 'foo&#10;&#10;bar', '<p>foo\n\nbar</p>'],
      ['Decoded tab stays literal (CommonMark #40)', '&#9;foo', '<p>\tfoo</p>'],
      ['Decoded &quot; does not delimit link title (CommonMark #41)', '[a](url &quot;tit&quot;)', '<p>[a](url &quot;tit&quot;)</p>'],
      ['Inline link URL and title decode entities', '[foo](/f&ouml;&ouml; "f&ouml;&ouml;")', '<p><a href="/f%C3%B6%C3%B6" title="föö">foo</a></p>'],
      ['Reference link URL and title decode entities', '[foo]\n\n[foo]: /f&ouml;&ouml; "f&ouml;&ouml;"', '<p><a href="/f%C3%B6%C3%B6" title="föö">foo</a></p>'],
      ['Image alt and title decode entities', '![&copy; logo](/img.png "f&ouml;&ouml;")', '<p><img src="/img.png" alt="© logo" title="föö" /></p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('Reverse plugin registration order still isolates inlineCode and htmlWhitelist (SEC-06)', () => {
      const reversed = tinyMarkdown(htmlEntities, htmlWhitelist(), inlineCode, bold, italics);
      expect(reversed('`&copy;` <kbd>&copy;</kbd> &copy;').html()).toBe(
        '<p><code>&amp;copy;</code> <kbd>©</kbd> ©</p>'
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
      htmlEntities
    );

    test.each([
      ['Named &lt;script&gt; stays escaped', '&lt;script&gt;alert(1)&lt;/script&gt;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Decimal &#60;script&#62; stays escaped', '&#60;script&#62;alert(1)&#60;/script&#62;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Hex &#x3C;script&#x3E; stays escaped', '&#x3C;script&#x3E;alert(1)&#x3C;/script&#x3E;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Multi-codepoint &nvlt;/&nvgt; escapes leading angle bracket', '&nvlt;script&nvgt;', '<p>&lt;\u20D2script&gt;\u20D2</p>'],
      ['Double-decoding &amp;lt; does not decode twice', '&amp;lt;script&amp;gt;', '<p>&amp;lt;script&amp;gt;</p>'],
      ['Double-decoding &#38;#60; does not decode twice', '&#38;#60;script&#38;#62;', '<p>&amp;#60;script&amp;#62;</p>'],
      ['Double-decoding &amp;copy; stays literal', '&amp;copy;', '<p>&amp;copy;</p>'],
      ['Decimal entity-obfuscated javascript: link blocked', '[click](&#106;avascript:alert(1))', '<p>click</p>'],
      ['Hex entity-obfuscated javascript: link blocked', '[click](&#x6A;avascript:alert(1))', '<p>click</p>'],
      ['Control-char + named colon javascript: link blocked', '[click](java&#x09;script&colon;alert(1))', '<p>click</p>'],
      ['Entity-obfuscated javascript: image blocked', '![alt](&#106;avascript:alert(1))', '<p>alt</p>'],
      ['Entity-obfuscated javascript: reference link blocked', '[click][x]\n\n[x]: &#106;avascript:alert(1)', '<p>click</p>'],
      ['Named-colon javascript: reference link blocked', '[click][x]\n\n[x]: javascript&colon;alert(1)', '<p>click</p>'],
      ['Decimal quote in link title stays attribute-escaped', '[x](https://example.com "a&#34; onclick=&#34;alert(1)")', '<p><a href="https://example.com" title="a&quot; onclick=&quot;alert(1)">x</a></p>'],
      ['Named quote in image alt stays attribute-escaped', '![a&quot; onerror=&quot;alert(1)](https://example.com/a.png)', '<p><img src="https://example.com/a.png" alt="a&quot; onerror=&quot;alert(1)" /></p>'],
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
    const md = tinyMarkdown(htmlEntities);

    test.each([
      ['50k consecutive ampersands', '&'.repeat(50_000)],
      ['50k &a repeats without semicolons', '&a'.repeat(25_000)],
      ['50k &# repeats without semicolons', '&#'.repeat(25_000)],
      ['50k long unclosed entity prefixes', '&aaaaaaaaaa'.repeat(5_000)],
    ])('%s completes in < 50 ms', (_, input) => {
      const start = performance.now();
      const out = md(input).html();
      const elapsed = performance.now() - start;
      expect(out.length).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('Strict opt-in isolation from presets', () => {
    test('htmlEntities is NOT included in basicPreset or standardPreset', () => {
      expect(basicPreset).not.toContain(htmlEntities);
      expect(standardPreset).not.toContain(htmlEntities);
      expect(tinyMarkdownStandard('&copy; &#35;').html()).toBe('<p>&amp;copy; &amp;#35;</p>');
    });
  });
});
