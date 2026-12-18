import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { isSafeUrl } from '../utils';
import { autolink } from '../modules/autolink';
import { footnotes } from '../modules/footnotes';
import { htmlEntities } from '../modules/htmlEntities';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { images } from '../modules/images';
import { inlineCode } from '../modules/inlineCode';
import { italics } from '../modules/italics';
import { links } from '../modules/links';
import { referenceLinks } from '../modules/referenceLinks';
import { typography } from '../modules/typography';
import { tinyMarkdownQa } from '../presets';

describe('Ticket #53 Audit: URL Sanitization, Autolink & HTML Whitelist', () => {
  describe('1. isSafeUrl() — control chars, whitespace, backslashes, schemes (src/utils.ts)', () => {
    test.each([
      ['NUL inside scheme', 'java\x00script:alert(1)'],
      ['C0 SOH inside scheme', 'java\x01script:alert(1)'],
      ['TAB inside scheme', 'java\tscript:alert(1)'],
      ['LF inside scheme', 'java\nscript:alert(1)'],
      ['CR inside scheme', 'java\rscript:alert(1)'],
      ['VT inside scheme', 'java\x0bscript:alert(1)'],
      ['FF inside scheme', 'java\x0cscript:alert(1)'],
      ['C0 US prefix', '\x1fjavascript:alert(1)'],
      ['DEL (0x7F) inside scheme', 'java\x7fscript:alert(1)'],
      ['DEL (0x7F) prefix', '\x7fjavascript:alert(1)'],
      ['C1 (0x85) inside scheme', 'java\u0085script:alert(1)'],
      ['C1 (0x9F) prefix', '\u009fjavascript:alert(1)'],
      ['leading backslash before scheme', '\\javascript:alert(1)'],
      ['vbscript scheme', 'vbscript:msgbox(1)'],
      ['data HTML scheme', 'data:text/html,<script>alert(1)</script>'],
      ['file scheme', 'file:///etc/passwd'],
      ['blob scheme', 'blob:https://example.com/123'],
      ['ftp scheme', 'ftp://example.com/file'],
      ['about scheme', 'about:blank'],
      ['irc scheme', 'irc://irc.example.com/chan'],
    ])('rejects unsafe URL (%s)', (_label, url) => {
      expect(isSafeUrl(url)).toBe(false);
    });

    test.each([
      ['https URL', 'https://example.com/path?a=1&b=2#top'],
      ['http URL', 'http://example.com'],
      ['mailto with query string', 'mailto:user@example.com?subject=Hello&body=World'],
      ['tel URL', 'tel:+61400123456'],
      ['root-relative path', '/docs/security'],
      ['dot-relative path', './guide/intro.md'],
      ['fragment only', '#section-1'],
      ['query with colon after ?', '?next=javascript:alert(1)'],
      ['path with colon after /', '/wiki/Category:Security'],
    ])('permits safe URL (%s)', (_label, url) => {
      expect(isSafeUrl(url)).toBe(true);
    });

    // AUD-07 (Low): protocol-relative and backslash-authority URLs
    test.each([
      ['protocol-relative //', '//evil.example/phish'],
      ['triple-slash ///', '///evil.example/phish'],
      ['backslash-authority \\\\', '\\\\evil.example\\share'],
      ['mixed /\\ authority', '/\\evil.example/phish'],
      ['mixed \\/ authority', '\\/evil.example/phish'],
    ])('[AUD-07] rejects protocol-relative / backslash-authority URL (%s)', (_label, url) => {
      expect(isSafeUrl(url)).toBe(false);
    });
  });

  describe('2. [AUD-01 Critical] Phase-5 autolink unstashed href attribute-breakout XSS', () => {
    test('qaPreset: bare URL with *asterisks* does not break out of href via italics + typography', () => {
      const input = 'https://example.com/a*b*c [x](onmouseover=alert(1)//)';
      const html = tinyMarkdownQa(input).html();

      expect(html).not.toMatch(/href="[^"]*<em>/);
      expect(html).not.toContain('\u201d');
      expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
    });

    test('qaPreset: bare URL with _underscores_ does not break out of href via italics + typography', () => {
      const input = 'https://example.com/_foo_ [x](onmouseover=alert(1)//)';
      const html = tinyMarkdownQa(input).html();

      expect(html).not.toMatch(/href="[^"]*<em>/);
      expect(html).not.toContain('\u201d');
      expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
    });

    test('autolink + footnotes + typography: bare URL with [^a] does not break out of href', () => {
      const md = tinyMarkdown(autolink(), footnotes, typography, links);
      const input = 'https://example.com/[^a] [x](onmouseover=alert(1)//)\n\n[^a]: note';
      const html = md(input).html();

      expect(html).not.toMatch(/href="[^"]*<sup/);
      expect(html).not.toContain('\u201d');
      expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
    });

    test('bareDomains + italics + typography: bare domain with *asterisks* does not break out of href', () => {
      const md = tinyMarkdown(autolink({ bareDomains: true }), italics, typography, links);
      const input = 'example.com/a*b*c [x](onmouseover=alert(1)//)';
      const html = md(input).html();

      expect(html).not.toMatch(/href="[^"]*<em>/);
      expect(html).not.toContain('\u201d');
      expect(html).not.toMatch(/<a[^>]*\sonmouseover=/i);
    });

    test('Phase-3 angle-bracket autolink holds firm against *asterisks*, mailto query, and unsafe schemes', () => {
      const md = tinyMarkdown(autolink({ emails: true }), italics, typography, links);
      expect(md('<https://example.com/a*b*c> [x](onmouseover=alert(1)//)').html()).toBe(
        '<p><a href="https://example.com/a*b*c">https://example.com/a*b*c</a> <a href="onmouseover=alert(1)//">x</a></p>'
      );
      expect(md('<javascript:alert(1)>').html()).toBe('<p>&lt;javascript:alert(1)&gt;</p>');
      expect(md('<mailto:user@example.com?subject=hi>').html()).toBe(
        '<p>&lt;<a href="mailto:user@example.com">mailto:user@example.com</a>?subject=hi&gt;</p>'
      );
    });
  });

  describe('3. [AUD-02 High] htmlWhitelist custom URL-bearing attributes, srcset, and srcdoc', () => {
    test.each([
      [
        'form action javascript:',
        { tags: ['form'], tagAttributes: { form: ['action'] } },
        '<form action="javascript:alert(1)">go</form>',
        '<p><form>go</form></p>',
      ],
      [
        'form action entity-encoded javascript:',
        { tags: ['form'], tagAttributes: { form: ['action'] } },
        '<form action="&#106;avascript:alert(1)">go</form>',
        '<p><form>go</form></p>',
      ],
      [
        'button formaction javascript:',
        { tags: ['button'], tagAttributes: { button: ['formaction'] } },
        '<button formaction="javascript:alert(1)">go</button>',
        '<p><button>go</button></p>',
      ],
      [
        'object data javascript:',
        { tags: ['object'], tagAttributes: { object: ['data'] } },
        '<object data="javascript:alert(1)"></object>',
        '<p><object></object></p>',
      ],
      [
        'object data data:text/html',
        { tags: ['object'], tagAttributes: { object: ['data'] } },
        '<object data="data:text/html,<script>alert(1)</script>"></object>',
        '<p><object></object></p>',
      ],
      [
        'blockquote cite javascript:',
        { tags: ['blockquote'], tagAttributes: { blockquote: ['cite'] } },
        '<blockquote cite="javascript:alert(1)">q</blockquote>',
        '<p><blockquote>q</blockquote></p>',
      ],
      [
        'table background javascript:',
        { tags: ['table'], tagAttributes: { table: ['background'] } },
        '<table background="javascript:alert(1)"></table>',
        '<p><table></table></p>',
      ],
      [
        'a ping javascript:',
        { tags: ['a'], tagAttributes: { a: ['href', 'ping'] } },
        '<a href="https://example.com" ping="https://ok.example javascript:alert(1)">x</a>',
        '<p><a href="https://example.com">x</a></p>',
      ],
      [
        'img longdesc javascript:',
        { tags: ['img'], tagAttributes: { img: ['src', 'longdesc'] } },
        '<img src="https://example.com/a.png" longdesc="javascript:alert(1)">',
        '<p><img src="https://example.com/a.png"></p>',
      ],
      [
        'img srcset second candidate javascript:',
        { tags: ['img'], tagAttributes: { img: ['srcset'] } },
        '<img srcset="https://example.com/1.png 1x, javascript:alert(1) 2x">',
        '<p><img></p>',
      ],
      [
        'img srcset entity-encoded second candidate',
        { tags: ['img'], tagAttributes: { img: ['srcset'] } },
        '<img srcset="https://example.com/1.png 1x, &#106;avascript:alert(1) 2x">',
        '<p><img></p>',
      ],
      [
        'iframe srcdoc raw HTML',
        { tags: ['iframe'], tagAttributes: { iframe: ['srcdoc'] } },
        '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
        '<p><iframe></iframe></p>',
      ],
    ])('strips unsafe custom attribute (%s)', (_label, opts, input, expected) => {
      const md = tinyMarkdown(htmlWhitelist(opts));
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('4. [AUD-03 & AUD-04 Medium] htmlWhitelist default allowlist hardening', () => {
    const md = tinyMarkdown(htmlWhitelist());

    test('[AUD-03] target="_blank" enforces rel="noopener" by default (with opt-in noreferrer)', () => {
      const html = md('<a href="https://example.com" target="_blank">Link</a>').html();
      expect(html).toContain('rel="noopener"');
      const withNoreferrer = tinyMarkdown(htmlWhitelist({ noreferrer: true }))(
        '<a href="https://example.com" target="_blank">Link</a>'
      ).html();
      expect(withNoreferrer).toContain('rel="noopener noreferrer"');
    });

    test('[AUD-03] target="_blank" rel="opener" strips opener and enforces noopener by default', () => {
      const html = md('<a href="https://example.com" target="_blank" rel="opener">Link</a>').html();
      expect(html).not.toMatch(/\bopener\b/i);
      expect(html).toContain('rel="noopener"');
    });

    test('[AUD-03] strips non-_blank frame-targeting values like target="_top"', () => {
      const html = md('<a href="https://example.com" target="_top">Link</a>').html();
      expect(html).not.toContain('target="_top"');
    });

    test('[AUD-04] prevents unprefixed DOM-clobbering id attribute by default', () => {
      const html = md('<a id="config" href="https://example.com">x</a>').html();
      expect(html).not.toContain('id="config"');
    });

    test('[AUD-04] prevents arbitrary host-CSS utility class injection by default', () => {
      const html = md('<div class="fixed inset-0 z-50 bg-white">Overlay</div>').html();
      expect(html).not.toContain('class="fixed inset-0 z-50 bg-white"');
    });
  });

  describe('5. [AUD-05, AUD-06, AUD-08 Low] htmlWhitelist tokenizer & parser-differential edge cases', () => {
    const md = tinyMarkdown(htmlWhitelist());

    test('[AUD-05] deduplicates repeated attributes on the same tag', () => {
      const html = md('<a href="https://a.com" href="https://b.com" title="1" title="2">x</a>').html();
      expect(html).toBe('<p><a href="https://a.com" title="1">x</a></p>');
    });

    test('[AUD-06] escapes malformed closing tags with attributes instead of swallowing content', () => {
      const html = md('</b title=">visible">').html();
      expect(html).toBe('<p>&lt;/b title="&gt;visible"&gt;</p>');
    });

    test('[AUD-06] rejects non-HTML5 vertical-tab (\\v) attribute separator', () => {
      const html = md('<a\x0bhref="https://example.com">x</a>').html();
      expect(html).toBe('<p>&lt;a\x0bhref="https://example.com"&gt;x</a></p>');
    });

    test('[AUD-06] rejects non-HTML5 NBSP (\\u00A0) attribute separator', () => {
      const html = md('<a\u00A0href="https://example.com">x</a>').html();
      expect(html).toBe('<p>&lt;a\u00A0href="https://example.com"&gt;x</a></p>');
    });

    test('[AUD-08] htmlWhitelist + autolink does not emit nested <a> tags', () => {
      const mdCombined = tinyMarkdown(htmlWhitelist(), autolink());
      const html = mdCombined('<a href="https://example.com">https://example.com</a>').html();
      expect(html).toBe('<p><a href="https://example.com">https://example.com</a></p>');
    });
  });

  describe('6. Held-Firm Verification — HTML5 tokenizer, entities, links/images/referenceLinks', () => {
    const mdWhitelist = tinyMarkdown(htmlWhitelist());
    const mdFull = tinyMarkdown(inlineCode, htmlWhitelist(), htmlEntities, images, links, referenceLinks);

    test.each([
      ['slash-as-whitespace img', '<img/src="x"/onerror="alert(1)">', '<p>&lt;img/src="x"/onerror="alert(1)"&gt;</p>'],
      ['slash-as-whitespace anchor', '<a/href="javascript:alert(1)">x</a>', '<p>&lt;a/href="javascript:alert(1)"&gt;x</a></p>'],
      ['slash between attrs', '<a href="https://example.com"/onclick="alert(1)">x</a>', '<p>&lt;a href="https://example.com"/onclick="alert(1)"&gt;x</a></p>'],
      ['no space between attrs', '<a href="https://example.com"onclick="alert(1)">x</a>', '<p>&lt;a href="https://example.com"onclick="alert(1)"&gt;x</a></p>'],
      ['NUL separator', '<a\x00href="https://example.com">x</a>', '<p>&lt;a\x00href="https://example.com"&gt;x</a></p>'],
      ['backtick-quoted attr', '<a href=`javascript:alert(1)`>x</a>', '<p>&lt;a href=`javascript:alert(1)`&gt;x</a></p>'],
      ['angle brackets inside quoted attr', '<a title="a<b>c">x</a>', '<p><a title="a&lt;b&gt;c">x</a></p>'],
      ['NUL inside href value', '<a href="java\x00script:alert(1)">x</a>', '<p><a>x</a></p>'],
      ['out-of-BMP entity inside href', '<a href="java&#65536;script:alert(1)">x</a>', '<p><a>x</a></p>'],
      ['omitted-semicolon hex entity', '<a href="&#x6aavascript:alert(1)">x</a>', '<p><a>x</a></p>'],
      ['long zero-padded decimal entity', '<a href="&#00000000106;avascript:alert(1)">x</a>', '<p><a>x</a></p>'],
      ['double-encoded entity stays literal', '<a href="&amp;#106;avascript:alert(1)">x</a>', '<p><a href="&amp;#106;avascript:alert(1)">x</a></p>'],
    ])('htmlWhitelist holds firm: %s', (_label, input, expected) => {
      expect(mdWhitelist(input).html()).toBe(expected);
    });

    test.each([
      ['inline link + htmlEntities decimal', '[click](&#106;avascript:alert(1))', '<p>click</p>'],
      ['inline link + htmlEntities &Tab;&colon;', '[click](java&Tab;script&colon;alert(1))', '<p>click</p>'],
      ['inline link + htmlEntities &NewLine;', '[click](java&NewLine;script:alert(1))', '<p>click</p>'],
      ['inline image + htmlEntities hex', '![pic](&#x6a;avascript:alert(1))', '<p>pic</p>'],
      ['reference link + htmlEntities', '[click][x]\n\n[x]: &#106;avascript&colon;alert(1)', '<p>click</p>'],
      ['reference image + htmlEntities', '![pic][x]\n\n[x]: java&Tab;script:alert(1)', '<p>pic</p>'],
      ['reference link prototype key __proto__', '[__proto__][__proto__]\n\n[__proto__]: https://example.com', '<p><a href="https://example.com">__proto__</a></p>'],
      ['reference link prototype key constructor', '[constructor]\n\n[constructor]: javascript:alert(1)', '<p>constructor</p>'],
    ])('links/images/referenceLinks + htmlEntities holds firm: %s', (_label, input, expected) => {
      expect(mdFull(input).html()).toBe(expected);
    });
  });
});
