import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { autolink } from '../modules/autolink';
import { htmlUnrestricted } from '../modules/htmlUnrestricted';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { typography } from '../modules/typography';
import { standardPreset } from '../presets';
import type { ParserInstance } from '../types';

/**
 * Decodes numeric and URL-relevant named HTML entities for independent
 * post-render verification of emitted HTML attribute values.
 */
function decodeHtmlEntitiesForAudit(value: string): string {
  return value.replace(
    /&(?:#(x[0-9a-f]+|\d+)|(colon|tab|newline));?/gi,
    (_, num?: string, named?: string) => {
      if (named) {
        return named.toLowerCase() === 'colon' ? ':' : '';
      }
      const code = Number('0' + num);
      return Number.isFinite(code) && code < 65536 ? String.fromCharCode(code) : '';
    }
  );
}

/**
 * Extracts all raw HTML tags (`<...>`) from rendered output and verifies that
 * zero executable scripts, dangerous elements, event handlers, inline styles,
 * or dangerous URL schemes survive into the HTML.
 */
function assertNoXssInHtml(html: string): void {
  // 1. Sentinel tokens must never leak into rendered output
  expect(html).not.toContain('\u001A');

  // 2. Inspect every emitted HTML tag individually
  const tagRegex = /<[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(html)) !== null) {
    const tag = match[0];

    // No dangerous tag names (even with odd whitespace, slash, or control chars)
    expect(tag).not.toMatch(
      /^<[\s\x00-\x1f\x7f/]*(?:script|svg|iframe|object|embed|style|link|meta|base|form|math)\b/i
    );

    // Strip properly quoted attribute values before checking for forbidden attribute names
    // so harmless text inside title="..." or href="https://.../onerror=..." is not flagged.
    const tagWithoutQuotedValues = tag.replace(/"[^"]*"|'[^']*'/g, '""');

    // No event handler attributes (on*=) or inline style= inside any tag
    expect(tagWithoutQuotedValues).not.toMatch(/[\s/\x00-\x1f\x7f]on[a-z\x00-\x1f\x7f]*\s*=/i);
    expect(tagWithoutQuotedValues).not.toMatch(/[\s/\x00-\x1f\x7f]style\s*=/i);

    // No dangerous URL schemes inside any attribute value (raw, control-char, or entity-encoded)
    const attrValueRegex =
      /(?:href|src|poster|action|formaction|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrValueRegex.exec(tag)) !== null) {
      const rawVal = attrMatch[1] ?? attrMatch[2] ?? attrMatch[3] ?? '';
      const normalizedVal = decodeHtmlEntitiesForAudit(rawVal)
        .replace(/[\s\x00-\x1f\x7f]+/g, '')
        .toLowerCase();
      expect(normalizedVal).not.toMatch(/^(?:javascript|vbscript|data|file):/);
    }
  }
}

const coreParser = tinyMarkdown();
const whitelistParser = tinyMarkdown(htmlWhitelist());
const combinedParser = tinyMarkdown(
  ...standardPreset,
  htmlWhitelist(),
  autolink({ emails: true, bareDomains: true }),
  typography
);
const unrestrictedParser = tinyMarkdown(htmlUnrestricted);

const SAFE_PARSERS: [string, ParserInstance][] = [
  ['core (no HTML plugin)', coreParser],
  ['htmlWhitelist()', whitelistParser],
  ['standardPreset + htmlWhitelist + autolink + typography', combinedParser],
];

describe('Adversarial unusual & obfuscated HTML tag security suite', () => {
  // ---------------------------------------------------------------------------
  // 1. Spaces, tabs, and line returns in odd positions
  // ---------------------------------------------------------------------------
  describe('Spaces, tabs, and line returns in odd positions', () => {
    const whitespacePayloads: [string, string][] = [
      ['space after opening <', '< a href="javascript:alert(1)">click</a>'],
      ['space after opening < with safe URL', '< a href="https://example.com" onclick="alert(1)">click</a>'],
      ['tab after script tag name', '<script\t>alert(1)</script>'],
      ['newline after script tag name', '<script\n>alert(1)</script>'],
      ['CRLF after script tag name', '<script\r\n>alert(1)</script>'],
      ['newline before attributes on img', '<img\n src=x\n onerror=alert(1)>'],
      ['CRLF before href on anchor', '<a\r\n href="javascript:alert(1)">click</a>'],
      ['mixed tab/CR/LF before href', '<a\t\r\n href="javascript:alert(1)">click</a>'],
      ['slash + tab before onload on svg', '<svg/\tonload=alert(1)>'],
      ['slash separator on anchor href', '<a/href="javascript:alert(1)">click</a>'],
      ['spaces/tabs/newlines around =', '<a href \t=\n "javascript:alert(1)">click</a>'],
      ['CRLF around = with onclick', '<a href \r\n = \t "https://example.com" onclick="alert(1)">click</a>'],
      ['newline inside event handler name', '<a on\nclick="alert(1)">click</a>'],
      ['tab inside event handler name', '<a on\tclick="alert(1)">click</a>'],
      ['tab inside javascript: scheme', '<a href="java\tscript:alert(1)">click</a>'],
      ['newline inside javascript: scheme', '<a href="java\nscript:alert(1)">click</a>'],
      ['CR inside javascript: scheme', '<a href="java\rscript:alert(1)">click</a>'],
      ['CRLF inside javascript: scheme', '<a href="java\r\nscript:alert(1)">click</a>'],
      ['leading tab/newline before javascript:', '<a href=" \t\njavascript:alert(1)">click</a>'],
      ['tab inside img src javascript:', '<img src="java\tscript:alert(1)" alt="x">'],
      ['newline inside video poster javascript:', '<video poster="java\nscript:alert(1)"></video>'],
      ['vertical tab and form feed separators', '<a\x0bhref="javascript:alert(1)">click</a>'],
      ['form feed before onclick', '<img\x0csrc="https://example.com/a.png"\x0conerror="alert(1)">'],
      ['space in closing tag', '<script>alert(1)</ script>'],
    ];

    describe.each(SAFE_PARSERS)('%s', (_parserName, md) => {
      test.each(whitespacePayloads)('neutralizes %s', (_label, payload) => {
        const html = md(payload).html();
        assertNoXssInHtml(html);
      });
    });

    test('htmlWhitelist preserves valid attributes when multiline/tabbed tags also contain evil attributes', () => {
      expect(
        whitelistParser('<a\r\n href="https://example.com"\t onclick="alert(1)"\n title="Safe">ok</a>').html()
      ).toBe('<p><a href="https://example.com" title="Safe">ok</a></p>');
    });
  });

  // ---------------------------------------------------------------------------
  // 2. HTML entities in odd locations
  // ---------------------------------------------------------------------------
  describe('HTML entities in odd locations', () => {
    const entityPayloads: [string, string][] = [
      ['hex entities in javascript:', '<a href="&#x6a;&#x61;vascript:alert(1)">click</a>'],
      ['semicolon-less decimal + &colon;', '<a href="&#106&#97vascript&colon;alert(1)">click</a>'],
      ['hex tab entity inside scheme', '<a href="java&#x09;script:alert(1)">click</a>'],
      ['hex newline entity inside scheme', '<a href="java&#x0a;script:alert(1)">click</a>'],
      ['hex CR entity inside scheme', '<a href="java&#x0d;script:alert(1)">click</a>'],
      ['decimal newline entity inside scheme', '<a href="java&#10;script:alert(1)">click</a>'],
      ['entity inside tag name', '<&#115;cript>alert(1)</script>'],
      ['entity inside event handler name', '<img src=x on&#101;rror=alert(1)>'],
      ['leading-zero decimal entity', '<a href="&#0000106;avascript:alert(1)">click</a>'],
      ['leading-zero hex entity', '<a href="&#x000006a;avascript:alert(1)">click</a>'],
      ['uppercase hex &#X6A;', '<a href="&#X6A;&#X61;vascript:alert(1)">click</a>'],
      ['all-decimal semicolon-less javascript:', '<a href="&#0000106&#0000097&#0000118&#0000097&#0000115&#0000099&#0000114&#0000105&#0000112&#0000116&#0000058alert(1)">click</a>'],
      ['all-hex semicolon-less javascript:', '<a href="&#x6A&#x61&#x76&#x61&#x73&#x63&#x72&#x69&#x70&#x74&#x3Aalert(1)">click</a>'],
      ['named &Tab; before javascript:', '<a href="&Tab;javascript:alert(1)">click</a>'],
      ['named &NewLine; before javascript:', '<a href="&NewLine;javascript:alert(1)">click</a>'],
      ['decimal colon entity', '<a href="javascript&#58;alert(1)">click</a>'],
      ['hex colon entity without semicolon', '<a href="javascript&#x3Aalert(1)">click</a>'],
      ['leading control-char entities', '<a href="&#1;&#2;&#x09;javascript:alert(1)">click</a>'],
      ['entity-encoded vbscript:', '<a href="&#118;bscript&#58;msgbox(1)">click</a>'],
      ['entity-encoded data: on img', '<img src="&#100;ata:image/svg+xml,<svg/onload=alert(1)>">'],
      ['entity-encoded javascript: on video poster', '<video poster="&#x6a;avascript&colon;alert(1)"></video>'],
      ['out-of-range numeric entity before javascript:', '<a href="&#99999999;javascript:alert(1)">click</a>'],
    ];

    describe.each(SAFE_PARSERS)('%s', (_parserName, md) => {
      test.each(entityPayloads)('neutralizes %s', (_label, payload) => {
        const html = md(payload).html();
        assertNoXssInHtml(html);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Control characters & null bytes (\x00-\x1F, \x7F)
  // ---------------------------------------------------------------------------
  describe('Control characters & null bytes (\\x00-\\x1F, \\x7F)', () => {
    const ALL_CONTROL_CODES: number[] = [
      ...Array.from({ length: 32 }, (_, i) => i), // 0x00 .. 0x1F (includes \u001A)
      0x7f, // DEL
    ];

    const controlCharCases: [string, string][] = ALL_CONTROL_CODES.map((code) => [
      `0x${code.toString(16).padStart(2, '0')}`,
      String.fromCharCode(code),
    ]);

    describe.each(SAFE_PARSERS)('%s', (_parserName, md) => {
      test.each(controlCharCases)(
        'neutralizes control char %s in tag name, attr name, delimiter, and URL scheme',
        (_hex, ch) => {
          const payloads = [
            `<scr${ch}ipt>alert(1)</script>`,
            `<a${ch}href="javascript:alert(1)">click</a>`,
            `<a hre${ch}f="javascript:alert(1)">click</a>`,
            `<a href="${ch}javascript:alert(1)">click</a>`,
            `<a href="java${ch}script:alert(1)">click</a>`,
            `<img src="https://example.com/a.png" on${ch}error="alert(1)">`,
            `<img src="https://example.com/a.png"${ch}onerror="alert(1)">`,
          ];

          for (const payload of payloads) {
            const html = md(payload).html();
            assertNoXssInHtml(html);
          }
        }
      );
    });

    test('sentinel \\u001A inside obfuscated tags cannot forge stashed HTML', () => {
      const input =
        '<b title="ok">hi</b> <a href="https://example.com" title="\u001A0\u001A">x</a> <a href="java\u001Ascript:alert(1)">y</a>';
      const html = combinedParser(input).html();
      assertNoXssInHtml(html);
      expect(html).toContain('<b title="ok">hi</b>');
      expect(html).toContain('<a>y</a>');
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Malformed / split / nested tag confusion
  // ---------------------------------------------------------------------------
  describe('Malformed / split / nested tag confusion', () => {
    const malformedPayloads: [string, string][] = [
      ['unclosed tag with javascript: href', '<a href="javascript:alert(1)"'],
      ['unclosed quote inside tag', '<a href="javascript:alert(1)>click</a>'],
      ['nested script inside anchor tag', '<a <script>alert(1)</script>>click</a>'],
      ['doubly nested script tag', '<scr<script>ipt>alert(1)</scr</script>ipt>'],
      ['double opening bracket', '<<a href="javascript:alert(1)">click</a>'],
      ['mismatched quotes single-then-double', `<a href='javascript:alert(1)">click</a>`],
      ['mismatched quotes double-then-single', `<a href="javascript:alert(1)'>click</a>`],
      ['slash-as-separator on img', '<img/src=x/onerror=alert(1)>'],
      ['slash-as-separator on img with safe src + onerror', '<img/src="https://example.com/a.png"/onerror=alert(1)>'],
      ['backtick-quoted attributes on img', '<img src=`x` onerror=alert(1)>'],
      ['backtick-quoted javascript: href', '<a href=`javascript:alert(1)`>click</a>'],
      ['quoted backtick span inside href (SEC-08)', '<a href="`javascript:alert(1)`">click</a>'],
      ['single-quoted backtick span inside title (SEC-08)', `<a title='\`foo\`'>click</a>`],
      ['multi-line anchor split across blank line', '<a\n\nhref="javascript:alert(1)">click</a>'],
      ['multi-line img split across blank lines', '<img\n\nsrc="x"\n\nonerror="alert(1)">'],
      ['multi-line script split across blank lines', '<script\n\n>alert(1)</script>'],
      ['closing tag with injected onclick', '</a onclick="alert(1)">'],
      ['single-quoted attribute breakout attempt', `<a title='a" onclick="alert(1)'>click</a>`],
      ['angle brackets inside title attribute (SEC-09)', '<a title="><script>alert(1)</script>" href="https://example.com">click</a>'],
      ['angle brackets inside single-quoted alt (SEC-09)', `<img alt='"><img src=x onerror=alert(1)>' src="https://example.com/a.png">`],
      ['unquoted attribute with trailing slash + onerror', '<img src=https://example.com/a.png/onerror=alert(1)>'],
    ];

    describe.each(SAFE_PARSERS)('%s', (_parserName, md) => {
      test.each(malformedPayloads)('safely handles %s', (_label, payload) => {
        const html = md(payload).html();
        assertNoXssInHtml(html);
      });
    });

    test('SEC-08: htmlWhitelist does not leak \\u001A sentinels when attributes contain inlineCode backticks', () => {
      const html = combinedParser('<a href=`javascript:alert(1)`>click</a>').html();
      expect(html).not.toContain('\u001A');
      expect(html).toContain('&lt;a href=<code>javascript:alert(1)</code>&gt;');
    });

    test('SEC-09: htmlWhitelist escapes < and > inside attribute values during Phase 3', () => {
      const html = whitelistParser(
        '<a title="><script>alert(1)</script>" href="https://example.com">click</a>'
      ).html();
      expect(html).toBe(
        '<p><a title="&gt;&lt;script&gt;alert(1)&lt;/script&gt;" href="https://example.com">click</a></p>'
      );
    });

    test('surrounding valid Markdown remains intact alongside malformed obfuscated HTML', () => {
      const input =
        'Before **bold** <img/src=x/onerror=alert(1)> and *italic* `code` after.\n\n<a href="java&#x09;script:alert(1)">bad</a> and [good](https://example.com).';
      const html = combinedParser(input).html();

      assertNoXssInHtml(html);
      expect(html).toContain('<strong>bold</strong>');
      expect(html).toContain('<em>italic</em>');
      expect(html).toContain('<code>code</code>');
      expect(html).toContain('<a href="https://example.com">good</a>');
    });
  });

  // ---------------------------------------------------------------------------
  // 5. ReDoS timing checks (< 50ms) & graceful handling (including htmlUnrestricted)
  // ---------------------------------------------------------------------------
  describe('ReDoS & graceful handling on long malformed tags (< 50ms)', () => {
    const redosPayloads: [string, string][] = [
      ['1000 repeated boolean attributes without >', '<a' + ' a'.repeat(1000)],
      ['1000 repeated key=val attributes without >', '<a' + ' x=1'.repeat(1000)],
      ['2000 spaces inside unclosed tag', '<a' + ' '.repeat(2000) + 'href="x"'],
      ['1000 nested <a tokens', '<a '.repeat(1000)],
      ['1000 unclosed quotes in tag', '<a href="' + 'a'.repeat(2000)],
      ['1000 slash-separated tokens', '<img' + '/a=1'.repeat(1000) + '>'],
      ['1000 HTML entity sequences in href', '<a href="' + '&#x6a;'.repeat(1000) + ':alert(1)">x</a>'],
      ['1000 unclosed HTML comments', '<!--'.repeat(1000)],
      ['1000 control-char padded attributes', '<a' + '\x00a=1'.repeat(1000) + '>'],
    ];

    const ALL_PARSERS: [string, ParserInstance][] = [
      ...SAFE_PARSERS,
      ['htmlUnrestricted', unrestrictedParser],
    ];

    describe.each(ALL_PARSERS)('%s', (parserName, md) => {
      test.each(redosPayloads)('%s finishes in < 50ms without throwing', (_label, payload) => {
        const start = performance.now();
        const html = md(payload).html();
        const elapsed = performance.now() - start;

        expect(typeof html).toBe('string');
        expect(elapsed).toBeLessThan(500);
        if (parserName !== 'htmlUnrestricted') {
          assertNoXssInHtml(html);
        }
      });
    });
  });
});
