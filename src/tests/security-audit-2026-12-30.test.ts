import { describe, expect, test } from 'vitest';
import {
  abbreviations,
  attrs,
  autolink,
  commonmarkSpec,
  headingIds,
  headings,
  htmlUnrestricted,
  htmlWhitelist,
  italics,
  links,
  referenceLinks,
  safeOutput,
  strikethrough,
  tinyMarkdown,
} from '../index';

describe('Security Audit 2026-12-30 (Ticket #108)', () => {
  describe('VULN-005: attrs() URL validation, list-URL attributes, and unconditional srcdoc block', () => {
    const ALL_URL_ALLOWED = [
      'href',
      'src',
      'action',
      'formaction',
      'poster',
      'data',
      'cite',
      'background',
      'longdesc',
      'lowsrc',
      'dynsrc',
      'codebase',
      'classid',
      'profile',
      'manifest',
      'icon',
      'itemid',
      'itemtype',
      'usemap',
      'archive',
      'xlink:href',
      'srcset',
      'imagesrcset',
      'ping',
      'srcdoc',
    ];
    const md = tinyMarkdown(italics, attrs({ allowed: ALL_URL_ALLOWED }));

    test.each([
      'poster',
      'data',
      'cite',
      'background',
      'longdesc',
      'lowsrc',
      'dynsrc',
      'codebase',
      'classid',
      'profile',
      'manifest',
      'icon',
      'itemid',
      'itemtype',
      'usemap',
      'archive',
    ])('blocks dangerous schemes and allows safe https: on %s', (attr) => {
      const jsOut = md(`*Text*{${attr}="javascript:alert(1)"}`).html();
      expect(jsOut).toBe('<p><em>Text</em></p>');

      const entityOut = md(`*Text*{${attr}="&#106;avascript&colon;alert(1)"}`).html();
      expect(entityOut).toBe('<p><em>Text</em></p>');

      const dataOut = md(`*Text*{${attr}="data:text/html,<script>alert(1)</script>"}`).html();
      expect(dataOut).toBe('<p><em>Text</em></p>');

      const safeOut = md(`*Text*{${attr}="https://example.com/resource"}`).html();
      expect(safeOut).toBe(`<p><em ${attr}="https://example.com/resource">Text</em></p>`);
    });

    test.each(['href', 'src', 'action', 'formaction', 'xlink:href', 'srcdoc'])(
      'unconditionally blocks %s even when listed in allowed',
      (attr) => {
        const out = md(`*Text*{${attr}="https://example.com"}`).html();
        expect(out).toBe('<p><em>Text</em></p>');
      }
    );

    test.each([
      ['srcset with javascript: candidate', 'srcset="https://example.com/a.png 1x, javascript:alert(1) 2x"'],
      ['imagesrcset with entity-encoded data:', 'imagesrcset="&#x64;ata:text/html,<svg> 1x"'],
      ['ping with unsafe url', 'ping="https://example.com/p javascript:alert(1)"'],
    ])('blocks unsafe list-URL attribute: %s', (_label, snippet) => {
      const out = md(`*Text*{${snippet}}`).html();
      expect(out).toBe('<p><em>Text</em></p>');
    });

    test.each([
      ['safe srcset', 'srcset="https://example.com/a.png 1x, https://example.com/b.png 2x"', 'srcset="https://example.com/a.png 1x, https://example.com/b.png 2x"'],
      ['safe ping', 'ping="https://example.com/p1 https://example.com/p2"', 'ping="https://example.com/p1 https://example.com/p2"'],
    ])('allows safe list-URL attribute: %s', (_label, snippet, expected) => {
      const out = md(`*Text*{${snippet}}`).html();
      expect(out).toBe(`<p><em ${expected}>Text</em></p>`);
    });
  });

  describe('VULN-006: isExternalHref() entity decoding and leading control/whitespace stripping', () => {
    const mdSafe = tinyMarkdown(
      htmlUnrestricted,
      safeOutput({ targetBlank: true, nofollow: true, ugc: true })
    );

    test.each([
      ['decimal entity h', '<a href="&#104;ttps://evil.example">x</a>'],
      ['hex entity h', '<a href="&#x68;ttps://evil.example">x</a>'],
      ['named &colon;', '<a href="https&colon;//evil.example">x</a>'],
      ['named &colon without semicolon', '<a href="https&colon//evil.example">x</a>'],
      ['leading ASCII space', '<a href=" https://evil.example">x</a>'],
      ['leading tab entity', '<a href="&#x09;https://evil.example">x</a>'],
      ['leading control char', '<a href="\x01https://evil.example">x</a>'],
    ])('safeOutput enforces target=_blank and rel=noopener nofollow ugc on %s', (_label, raw) => {
      const html = mdSafe(raw).html();
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener nofollow ugc"');
    });

    const mdAttrs = tinyMarkdown(
      htmlWhitelist(),
      attrs({ allowed: ['target', 'rel'], nofollow: true })
    );

    test.each([
      ['decimal entity h', '<a href="&#104;ttps://evil.example">x</a>{target="_blank"}'],
      ['named &colon;', '<a href="https&colon;//evil.example">x</a>{target="_blank"}'],
      ['leading space', '<a href=" https://evil.example">x</a>{target="_blank"}'],
    ])('attrs enforces nofollow and noopener on %s', (_label, input) => {
      const html = mdAttrs(input).html();
      expect(html).toContain('target="_blank"');
      expect(html).toContain('noopener');
      expect(html).toContain('nofollow');
    });
  });

  describe('VULN-007: headingIds() prefixExistingIds replacer callback safety', () => {
    const md = tinyMarkdown(
      headings,
      htmlWhitelist({ tags: ['h1'], globalAttributes: ['id'] }),
      headingIds({ prefix: 'doc-', prefixExistingIds: true })
    );

    test.each([
      ['$&', '<h1 id="$&">Hi</h1>', '<p><h1 id="doc-$&">Hi</h1></p>'],
      ['$`', '<h1 id="$`">Hi</h1>', '<p><h1 id="doc-$`">Hi</h1></p>'],
      ["$'", '<h1 id="$\'">Hi</h1>', '<p><h1 id="doc-$\'">Hi</h1></p>'],
      ['$1', '<h1 id="$1">Hi</h1>', '<p><h1 id="doc-$1">Hi</h1></p>'],
    ])('does not expand special replacement pattern %s', (_label, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('VULN-008: referenceLinks sentinel-aware anchor nesting prevention', () => {
    const NESTED_ANCHOR_RE = /<a\b[^>]*>(?:(?!<\/a>).)*<a\b/is;

    test('does not emit nested <a> when chained with htmlWhitelist()', () => {
      const md = tinyMarkdown(htmlWhitelist(), referenceLinks);
      const html = md('<a href="https://a.example">[ref][r]</a>\n\n[r]: https://b.example').html();
      expect(html).not.toMatch(NESTED_ANCHOR_RE);
      expect(html).toContain('<a href="https://a.example">[ref][r]</a>');
    });

    test('does not emit nested <a> when reference label contains an htmlWhitelist() anchor', () => {
      const md = tinyMarkdown(htmlWhitelist(), referenceLinks);
      const html = md('[<a href="https://a.example">inner</a>][r]\n\n[r]: https://b.example').html();
      expect(html).not.toMatch(NESTED_ANCHOR_RE);
    });

    test('does not emit nested <a> when chained with autolink()', () => {
      const md = tinyMarkdown(autolink, referenceLinks);
      const html = md('[<https://a.example>][r]\n\n[r]: https://b.example').html();
      expect(html).not.toMatch(NESTED_ANCHOR_RE);
    });
  });

  describe('C-05: safeOutput() unquoted attribute before self-closing />', () => {
    test('preserves self-closing slash on <div id=foo/>', () => {
      const md = tinyMarkdown(htmlUnrestricted, safeOutput({ idPrefix: 'p-' }));
      expect(md('<div id=foo/>').html()).toBe('<div id="p-foo"/>');
    });
  });

  describe('D-05: strikethrough skips <[^<>]+> tag boundaries inside inner group', () => {
    test('does not corrupt ~~ inside HTML tag attributes', () => {
      const md = tinyMarkdown(links, strikethrough);
      const html = md('~~[a](https://example.com/~~x~~)~~').html();
      expect(html).toBe('<p><del><a href="https://example.com/~~x~~">a</a></del></p>');
    });

    test('still renders plain strikethrough and rejects space-padded/triple tildes', () => {
      const md = tinyMarkdown(strikethrough);
      expect(md('~~deleted~~').html()).toBe('<p><del>deleted</del></p>');
      expect(md('~~a ~ b~~').html()).toBe('<p><del>a ~ b</del></p>');
      expect(md('~~ spaced ~~').html()).toBe('<p>~~ spaced ~~</p>');
      expect(md('~~~triple~~~').html()).toBe('<p>~~~triple~~~</p>');
    });
  });
});

describe('Security Audit 2026-12-30 — Server-Side Hardening (Ticket #110)', () => {
  describe('VULN-011: abbreviations title length cap and per-parse expansion budget', () => {
    const md = tinyMarkdown(abbreviations);

    test('ignores definitions with titles > 512 chars and keeps <= 512 chars working', () => {
      const okTitle = 'x'.repeat(512);
      const longTitle = 'y'.repeat(513);
      expect(md(`Use OK.\n\n*[OK]: ${okTitle}`).html()).toBe(
        `<p>Use <abbr title="${okTitle}">OK</abbr>.</p>`
      );
      expect(md(`Use NO.\n\n*[NO]: ${longTitle}`).html()).toBe(
        `<p>Use NO.</p>\n<p>*[NO]: ${longTitle}</p>`
      );
    });

    test('bounds output and runtime on 2,000-char title amplification payload', () => {
      const input = `*[a]: ${'x'.repeat(2000)}\n\n${'a '.repeat(1500)}`;
      const start = performance.now();
      const html = md(input).html();
      const elapsed = performance.now() - start;
      expect(html.length).toBeLessThanOrEqual(100_000);
      expect(elapsed).toBeLessThan(50);
    });

    test('enforces per-parse expansion budget on max-length (512-char) repeated abbreviations', () => {
      const input = `*[a]: ${'x'.repeat(512)}\n\n${'a '.repeat(1500)}`;
      const start = performance.now();
      const html = md(input).html();
      const elapsed = performance.now() - start;
      expect(html.length).toBeLessThanOrEqual(100_000);
      expect(elapsed).toBeLessThan(50);
    });
  });

  describe('VULN-012: referenceLinks and commonmarkSpec expansion budget', () => {
    const payload =
      `[x]: https://example.com/${'a'.repeat(2000)} "${'b'.repeat(500)}"\n\n` +
      '[x] '.repeat(625);

    test('referenceLinks bounds output (<= 100 KB) and runtime (< 50 ms)', () => {
      const md = tinyMarkdown(referenceLinks);
      const start = performance.now();
      const html = md(payload).html();
      const elapsed = performance.now() - start;
      expect(html.length).toBeLessThanOrEqual(100_000);
      expect(elapsed).toBeLessThan(50);
      expect(html).toContain('<a href="https://example.com/');
      expect(html).toContain('[x]');
    });

    test('commonmarkSpec bounds output (<= 100 KB) and runtime (< 50 ms)', () => {
      const md = tinyMarkdown(commonmarkSpec());
      const start = performance.now();
      const html = md(payload).html();
      const elapsed = performance.now() - start;
      expect(html.length).toBeLessThanOrEqual(100_000);
      expect(elapsed).toBeLessThan(50);
      expect(html).toContain('<a href="https://example.com/');
    });

    test('commonmarkSpec bounds repeated reference image expansion (<= 100 KB)', () => {
      const imgPayload =
        `[x]: https://example.com/${'a'.repeat(2000)} "${'b'.repeat(500)}"\n\n` +
        '![alt][x] '.repeat(625);
      const md = tinyMarkdown(commonmarkSpec());
      const start = performance.now();
      const html = md(imgPayload).html();
      const elapsed = performance.now() - start;
      expect(html.length).toBeLessThanOrEqual(100_000);
      expect(elapsed).toBeLessThan(50);
    });
  });

  describe('VULN-013: commonmarkSpec linear-time deeply nested list rendering', () => {
    test('renders 8,000 nested list items in < 150 ms with balanced tags', () => {
      const md = tinyMarkdown(commonmarkSpec());
      const input = '- '.repeat(8000) + 'hi';
      const start = performance.now();
      const html = md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(150);
      expect(html).toContain('hi');
      expect((html.match(/<ul>/g) ?? []).length).toBe(8000);
      expect((html.match(/<\/ul>/g) ?? []).length).toBe(8000);
    });
  });
});
