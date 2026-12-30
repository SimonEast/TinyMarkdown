import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { extractHeadingText } from '../internal/headingSlug';
import { attrs } from '../modules/attrs';
import { footnotes } from '../modules/footnotes';
import { headingIds } from '../modules/headingIds';
import { headings } from '../modules/headings';
import { htmlUnrestricted } from '../modules/htmlUnrestricted';
import { htmlWhitelist } from '../modules/htmlWhitelist';
import { images } from '../modules/images';
import { inlineCode } from '../modules/inlineCode';
import { links } from '../modules/links';
import { referenceLinks } from '../modules/referenceLinks';
import { safeOutput } from '../modules/safeOutput';
import { toc } from '../modules/toc';
import { typography } from '../modules/typography';
import { commonmarkSpec } from '../modules/commonmarkSpec';
import {
  commonmark,
  commonmarkFull,
  gfm,
  gfmSafe,
  qa,
  standard,
  vitepress,
} from '../presets';

/**
 * Asserts that no double-quoted HTML attribute value in `html` contains a raw `"`
 * and that no live `on*=` event handler attribute appears inside an opening tag.
 */
function assertNoLiveEventHandlerOrRawTag(html: string): void {
  // Inspect only opening tags with double-quoted attribute values masked out so escaped
  // literal text like `alt="&quot; onmouseover=&quot;alert(1)"` is not falsely flagged.
  const tags = html.match(/<[a-zA-Z][^>]*>/g) ?? [];
  for (const tag of tags) {
    const unquotedTag = tag.replace(/"[^"]*"/g, '""');
    expect(unquotedTag).not.toMatch(/\son[a-z]+\s*=/i);
  }
  expect(html).not.toMatch(/<script[\s>]/i);
}

describe('Ticket #102 — GitHub Code Scanning (22 alerts) regression suite', () => {
  describe('Alert #1 — Safe presets vs htmlUnrestricted (demo innerHTML surface)', () => {
    const xssPayloads = [
      '<img src=x onerror=alert(1)>',
      '<script>alert(1)</script>',
      '[x](javascript:alert(1))',
    ];

    const safeParsers: Array<[string, (md: string) => { html(): string }]> = [
      ['core tinyMarkdown()', tinyMarkdown()],
      ['standard', standard],
      ['qa (htmlWhitelist)', qa],
      ['gfmSafe (htmlWhitelist)', gfmSafe],
      ['commonmarkSpec() default', tinyMarkdown(commonmarkSpec())],
      [
        'demo-like htmlWhitelist + links + images + inlineCode + typography',
        tinyMarkdown(links, images, inlineCode, typography, htmlWhitelist()),
      ],
    ];

    test.each(safeParsers)('%s escapes/blocks XSS payloads', (_name, parse) => {
      for (const payload of xssPayloads) {
        const html = parse(payload).html();
        assertNoLiveEventHandlerOrRawTag(html);
        expect(html).not.toMatch(/href\s*=\s*"javascript:/i);
      }
    });

    test('trusted-input htmlUnrestricted and commonmarkSpec({ allowRawHtml: true }) pass raw HTML by design', () => {
      expect(tinyMarkdown(htmlUnrestricted)('<script>alert(1)</script>').html()).toContain(
        '<script>alert(1)</script>'
      );
      expect(
        tinyMarkdown(commonmarkSpec({ allowRawHtml: true }))('<script>alert(1)</script>').html()
      ).toContain('<script>alert(1)</script>');
    });
  });

  describe('Alerts #15, #26 — Footnotes DEDENT regex precedence bug', () => {
    const parsers: Array<[string, (md: string) => { html(): string }]> = [
      ['footnotes', tinyMarkdown(footnotes)],
      ['footnotes + htmlWhitelist + safeOutput', tinyMarkdown(footnotes, htmlWhitelist(), safeOutput())],
      ['vitepress', vitepress],
    ];

    test.each(parsers)(
      'Alert #15: %s preserves mid-line tabs on 1-space-indented continuation lines',
      (_name, parse) => {
        const md = 'Ref[^a]\n\n[^a]: first\n foo\tbar\n\tbaz\tqux\n    lead\ttab';
        const html = parse(md).html();

        expect(html).toContain('foo\tbar');
        expect(html).toContain('baz\tqux');
        expect(html).toContain('lead\ttab');
      }
    );

    test.each(parsers)(
      'Alert #26: %s preserves mid-line tabs in multi-paragraph footnote continuations',
      (_name, parse) => {
        const md = 'Ref[^m]\n\n[^m]: para1\n\n  para2\twith\ttabs\n\n\tpara3\talso\ttabbed';
        const html = parse(md).html();

        expect(html).toContain('para2\twith\ttabs');
        expect(html).toContain('para3\talso\ttabbed');
      }
    );

    test('Alert #15/#26: XSS payloads inside indented footnote continuations are escaped in safe configs', () => {
      const md = 'Ref[^x]\n\n[^x]: safe\n <script>alert(1)</script>\t<img src=x onerror=alert(1)>';
      const safeHtml = tinyMarkdown(footnotes, htmlWhitelist(), safeOutput())(md).html();
      assertNoLiveEventHandlerOrRawTag(safeHtml);
      expect(safeHtml).toContain('&lt;script&gt;');
      expect(safeHtml).toContain('\t');
    });
  });

  describe('Alerts #20, #27 — Bounded iterative HTML tag stripping (nested-tag reassembly & ReDoS)', () => {
    test('Alert #20: extractPlainAlt strips nested tags in image alt without reassembling <script>', () => {
      const payloads = [
        '![<scr<b>ipt>alert(1)</script>](https://example.com/a.png)',
        '![<scr<script>ipt>alert(1)</script>](https://example.com/b.png)',
      ];
      const combos: Array<[string, (md: string) => { html(): string }]> = [
        ['images + htmlWhitelist', tinyMarkdown(images, htmlWhitelist())],
        ['images + htmlUnrestricted', tinyMarkdown(images, htmlUnrestricted)],
        ['images + htmlWhitelist + inlineCode + typography', tinyMarkdown(images, htmlWhitelist(), inlineCode, typography)],
        ['gfmSafe', gfmSafe],
        ['vitepress', vitepress],
      ];

      for (const [_name, parse] of combos) {
        for (const payload of payloads) {
          const html = parse(payload).html();
          assertNoLiveEventHandlerOrRawTag(html);
          expect(html).not.toContain('<script>');
        }
      }
    });

    test('Alert #27: extractHeadingText iteratively strips nested HTML tags', () => {
      expect(extractHeadingText('<scr<b>ipt>alert(1)</script>')).toBe('alert(1)');
      expect(extractHeadingText('<scr<script>ipt>Title')).toBe('Title');
    });

    test('Alert #27: headings with nested tags are safe across headingIds, toc, htmlWhitelist, htmlUnrestricted, vitepress', () => {
      const md = '[[toc]]\n\n# <scr<b>ipt>alert(1)</script>\n\n## <scr<script>ipt>Sub';
      const safeHtml = tinyMarkdown(headings, headingIds(), toc(), htmlWhitelist())(md).html();
      assertNoLiveEventHandlerOrRawTag(safeHtml);
      expect(safeHtml).not.toContain('<script>');

      // Even under raw-HTML configs (htmlUnrestricted / vitepress), TOC nav links & heading IDs
      // escape extracted heading text and never emit executable <script> tags.
      for (const parse of [
        tinyMarkdown(headings, headingIds(), toc(), htmlUnrestricted),
        vitepress,
      ]) {
        const html = parse(md).html();
        const navMatch = html.match(/<nav[\s\S]*?<\/nav>/);
        expect(navMatch).not.toBeNull();
        expect(navMatch![0]).not.toContain('<script>');
      }
    });

    test('Alert #20/#27: deeply nested "<" runs complete in < 50ms (ReDoS guard)', () => {
      const evil = '<'.repeat(5000) + 'a' + '>'.repeat(5000);
      const t0 = performance.now();
      const altHtml = tinyMarkdown(images, htmlWhitelist())(`![${evil}](https://example.com/x.png)`).html();
      const hText = extractHeadingText(evil);
      const elapsed = performance.now() - t0;

      expect(elapsed).toBeLessThan(50);
      expect(altHtml).toBeDefined();
      expect(hText).toBeDefined();
    });
  });

  describe('Alerts #13, #28 — CommonMark §4.6 Type 2 comment closing (--> vs --!>)', () => {
    const commentPayloads = [
      '<!-- comment --!><script>alert(1)</script>',
      '<!-- --!><img src=x onerror=alert(1)>',
    ];

    test.each([
      ['core tinyMarkdown()', tinyMarkdown()],
      ['htmlWhitelist()', tinyMarkdown(htmlWhitelist())],
      ['gfmSafe', gfmSafe],
      ['commonmarkSpec() default', tinyMarkdown(commonmarkSpec())],
    ])('safe config %s escapes --!> comment breakout payloads completely', (_name, parse) => {
      for (const payload of commentPayloads) {
        const html = parse(payload).html();
        assertNoLiveEventHandlerOrRawTag(html);
        expect(html).toContain('&lt;!--');
      }
    });

    test('Alert #13/#28: trusted-input configs keep CommonMark §4.6 /-->/ comment block behavior', () => {
      const payload = '<!-- comment --!><script>alert(1)</script>';
      const unrestrictedHtml = tinyMarkdown(htmlUnrestricted)(payload).html();
      const specRawHtml = tinyMarkdown(commonmarkSpec({ allowRawHtml: true }))(payload).html();
      const gfmHtml = gfm(payload).html();
      const cmHtml = commonmark(payload).html();
      const cmFullHtml = commonmarkFull(payload).html();

      for (const html of [unrestrictedHtml, specRawHtml, gfmHtml, cmHtml, cmFullHtml]) {
        expect(html).toContain('<!-- comment --!>');
      }
    });
  });

  describe('Alerts #6–#11, #16–#19, #21–#25 — Attribute-escaping final-step ordering', () => {
    test('Alert #6 (images src) & Alert #7 (images alt): no quote breakout across presets & combos', () => {
      const md = tinyMarkdown(images, htmlWhitelist(), inlineCode, typography);
      const inputs = [
        '![`" onmouseover="alert(1)`](https://example.com/a.png)',
        '!["><script>alert(1)</script>](https://example.com/b.png)',
        '![pic](https://example.com/`"onerror="alert(1)`)',
        "![pic](https://example.com/'onclick='alert(1))",
      ];

      for (const input of inputs) {
        for (const parse of [md, standard, gfmSafe]) {
          const html = parse(input).html();
          assertNoLiveEventHandlerOrRawTag(html);
        }
      }
    });

    test('Alert #8 (links href) & Alert #16 (inlineLinkParser title): no quote breakout', () => {
      const combo = tinyMarkdown(links, images, inlineCode, typography, htmlWhitelist());
      const inputs = [
        '[link](https://example.com/`"onclick="alert(1)`)',
        '[link](https://example.com "a`" onmouseover="alert(1)")',
        '![img](https://example.com/a.png "`"><script>alert(1)</script>")',
      ];

      for (const input of inputs) {
        for (const parse of [combo, standard, gfmSafe]) {
          const html = parse(input).html();
          assertNoLiveEventHandlerOrRawTag(html);
        }
      }
    });

    test('Alert #9 (htmlWhitelist general attrs) & Alert #10 (htmlWhitelist rel): no quote breakout', () => {
      const mdDefault = tinyMarkdown(htmlWhitelist());
      const mdPolicy = tinyMarkdown(htmlWhitelist({ allowOpener: false, noreferrer: true, nofollow: true }));

      const html9 = mdDefault('<b title="x&quot; onmouseover=&quot;alert(1)">ok</b>').html();
      assertNoLiveEventHandlerOrRawTag(html9);
      expect(html9).not.toContain('onmouseover="alert(1)"');

      const html9b = mdDefault('<b title=\'a" onmouseover="alert(1)\'>ok</b>').html();
      assertNoLiveEventHandlerOrRawTag(html9b);
      expect(html9b).toContain('&quot;');

      const html10 = mdPolicy('<a href="https://example.com" target="_blank" rel="x&quot; onclick=&quot;alert(1)">go</a>').html();
      assertNoLiveEventHandlerOrRawTag(html10);
      expect(html10).toContain('noopener');
      expect(html10).toContain('noreferrer');
      expect(html10).toContain('nofollow');
    });

    test('Alert #11 (ref img alt), Alert #17 (ref title), Alert #18 (ref img src), Alert #19 (ref link href)', () => {
      const combo = tinyMarkdown(links, images, referenceLinks, inlineCode, htmlWhitelist(), safeOutput());
      const doc = [
        '![alt1][img1]',
        '[lnk1][l1]',
        '',
        '[img1]: https://example.com/`"onerror="alert(1)` "`"onmouseover="alert(1)`"',
        '[l1]: https://example.com/`"onclick="alert(1)` "`"><script>alert(1)</script>`"',
      ].join('\n');

      for (const parse of [combo, standard, gfmSafe]) {
        const html = parse(doc).html();
        assertNoLiveEventHandlerOrRawTag(html);
      }
    });

    test('Alert #21 (attrs serialized attr value & existing unquoted attrs)', () => {
      const combo = tinyMarkdown(
        links,
        attrs({ allowed: ['id', 'class', 'title', 'target', 'rel'] }),
        htmlWhitelist(),
        safeOutput()
      );

      const inputs = [
        '[x](https://example.com){title="a\\" onmouseover=\\"alert(1)"}',
        '<a href="https://example.com" title=unquoted>x</a>{title="b&quot; onclick=alert(1)"}',
        '[x](https://example.com){target="_blank" rel="opener"}',
      ];

      for (const input of inputs) {
        const html = combo(input).html();
        assertNoLiveEventHandlerOrRawTag(html);
      }
      expect(vitepress('[x](https://example.com){.btn title="hi"}').html()).not.toContain('onmouseover');
    });

    test('Alert #22 (headingIds href="#...") with customSlugify, explicit {#...}, and prefixExistingIds', () => {
      const customMd = tinyMarkdown(
        headings,
        attrs(),
        headingIds({
          anchor: true,
          prefix: 'sec-',
          prefixExistingIds: true,
          slugify: (s) => `${s}" onmouseover="alert(1)`,
        })
      );
      const html = customMd('# Hello\n\n## Custom {#my-id}').html();
      assertNoLiveEventHandlerOrRawTag(html);
      expect(html).toContain('id="sec-my-id"');
      expect(html).toContain('href="#sec-my-id"');
    });

    test('Alert #23 (safeOutput id) & Alert #24 (safeOutput rel)', () => {
      const md = tinyMarkdown(
        links,
        headings,
        attrs({ allowed: ['id', 'class', 'rel', 'target'] }),
        headingIds(),
        htmlWhitelist({ globalAttributes: ['id', 'class', 'title'] }),
        safeOutput({ idPrefix: 'u-', targetBlank: true, noreferrer: true, nofollow: true, ugc: true })
      );

      const html23 = md('# Heading {#bad-id}\n\n<div id="x&quot;onclick=&quot;alert(1)">hi</div>').html();
      assertNoLiveEventHandlerOrRawTag(html23);
      expect(html23).toContain('id="u-bad-id"');

      const html24 = md('[go](https://example.com){rel="foo\\"onclick=\\"alert(1)"}').html();
      assertNoLiveEventHandlerOrRawTag(html24);
      expect(html24).toContain('noopener');
      expect(html24).toContain('ugc');
    });

    test('Alert #25 (toc href="#...") with headingIds, attrs, and htmlWhitelist', () => {
      const md = tinyMarkdown(
        headings,
        attrs(),
        headingIds({
          prefix: 'p-',
          slugify: (s) => `${s}"><script>alert(1)</script>`,
        }),
        toc({ minLevel: 1, maxLevel: 3 }),
        htmlWhitelist()
      );

      const html = md('[[toc]]\n\n# Intro\n\n## Details {#d-1}').html();
      assertNoLiveEventHandlerOrRawTag(html);
      expect(html).toContain('<nav class="table-of-contents">');
      expect(html).toContain('href="#d-1"');
    });
  });
});
