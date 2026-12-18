import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { safeOutput, type SafeOutputOptions } from '../safeOutput';
import { links } from '../links';
import { images } from '../images';
import { autolink } from '../autolink';
import { htmlWhitelist } from '../htmlWhitelist';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { headings } from '../headings';
import { headingIds } from '../headingIds';
import { attrs } from '../attrs';
import { codeBlocks } from '../codeBlocks';

describe('safeOutput plugin', () => {
  describe('link target and rel policy', () => {
    test.each<[string, SafeOutputOptions, string, string]>([
      [
        'default leaves normal links untouched',
        {},
        '[Site](https://example.com) [Docs](/docs)',
        '<p><a href="https://example.com">Site</a> <a href="/docs">Docs</a></p>',
      ],
      [
        'enforces rel="noopener" on target="_blank" and strips opener by default',
        {},
        '<a href="https://example.com" target="_blank" rel="opener">Link</a>',
        '<p><a href="https://example.com" target="_blank" rel="noopener">Link</a></p>',
      ],
      [
        'strips non-_blank targets like target="_top"',
        {},
        '<a href="https://example.com" target="_top">Link</a>',
        '<p><a href="https://example.com">Link</a></p>',
      ],
      [
        'allowOpener: true preserves rel="opener" and skips automatic noopener',
        { allowOpener: true },
        '<a href="https://example.com" target="_blank" rel="opener">Link</a>',
        '<p><a href="https://example.com" target="_blank" rel="opener">Link</a></p>',
      ],
      [
        'noopener: false skips automatic noopener while still stripping opener',
        { noopener: false },
        '<a href="https://example.com" target="_blank" rel="opener">Link</a>',
        '<p><a href="https://example.com" target="_blank">Link</a></p>',
      ],
      [
        'targetBlank: true adds target="_blank" + rel="noopener" to external http(s) links only',
        { targetBlank: true },
        '[Ext](https://example.com) [Rel](/docs) [Hash](#top) [Mail](mailto:a@b.com)',
        '<p><a href="https://example.com" target="_blank" rel="noopener">Ext</a> <a href="/docs">Rel</a> <a href="#top">Hash</a> <a href="mailto:a@b.com">Mail</a></p>',
      ],
      [
        'noreferrer: true adds noreferrer to links',
        { noreferrer: true },
        '[Ext](https://example.com) [Rel](/docs)',
        '<p><a href="https://example.com" rel="noreferrer">Ext</a> <a href="/docs" rel="noreferrer">Rel</a></p>',
      ],
      [
        'nofollow: true + ugc: true apply to external http(s) links only',
        { nofollow: true, ugc: true },
        '[Ext](https://example.com) [Rel](/docs) [Hash](#top)',
        '<p><a href="https://example.com" rel="nofollow ugc">Ext</a> <a href="/docs">Rel</a> <a href="#top">Hash</a></p>',
      ],
      [
        'combines targetBlank + noreferrer + nofollow + ugc cleanly without duplicates',
        { targetBlank: true, noreferrer: true, nofollow: true, ugc: true },
        '<a href="https://example.com" rel="nofollow">Site</a>',
        '<p><a href="https://example.com" target="_blank" rel="nofollow noopener noreferrer ugc">Site</a></p>',
      ],
    ])('%s', (_desc, opts, input, expected) => {
      const md = tinyMarkdown(
        links,
        autolink(),
        htmlWhitelist({ allowOpener: true }),
        safeOutput(opts)
      );
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('referrerPolicy, lazyImages, and idPrefix', () => {
    test.each<[string, SafeOutputOptions, string, string]>([
      [
        'applies validated referrerPolicy to <a> and <img>',
        { referrerPolicy: 'strict-origin-when-cross-origin' },
        '[Site](https://example.com) ![Pic](https://example.com/a.png)',
        '<p><a href="https://example.com" referrerpolicy="strict-origin-when-cross-origin">Site</a> <img src="https://example.com/a.png" alt="Pic" referrerpolicy="strict-origin-when-cross-origin" /></p>',
      ],
      [
        'lazyImages: true adds loading="lazy" to <img> without overwriting existing loading attribute',
        { lazyImages: true },
        '![Pic](https://example.com/a.png) <img src="https://example.com/b.png" loading="eager" />',
        '<p><img src="https://example.com/a.png" alt="Pic" loading="lazy" /> <img src="https://example.com/b.png" loading="eager" /></p>',
      ],
      [
        'idPrefix prefixes all id="..." attributes globally without double-prefixing',
        { idPrefix: 'user-' },
        '# Title {#__proto__}\n\n<div id="location">Box</div>\n\n## Done {#user-done}',
        '<h1 id="user-__proto__">Title</h1>\n<p><div id="user-location">Box</div></p>\n<h2 id="user-done">Done</h2>',
      ],
      [
        'does not touch escaped HTML inside fenced code blocks',
        { targetBlank: true, lazyImages: true, idPrefix: 'u-' },
        '```html\n<a href="https://example.com" id="x">code</a>\n```',
        '<pre><code class="language-html">&lt;a href="https://example.com" id="x"&gt;code&lt;/a&gt;\n</code></pre>',
      ],
    ])('%s', (_desc, opts, input, expected) => {
      const md = tinyMarkdown(
        codeBlocks,
        headings,
        attrs(),
        headingIds(),
        links,
        images,
        htmlWhitelist({
          globalAttributes: ['id', 'title'],
          tagAttributes: { img: ['src', 'alt', 'loading'], a: ['href', 'target', 'rel'] },
        }),
        safeOutput(opts)
      );
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('XSS hardening & option sanitization', () => {
    test('ignores invalid or XSS-injected referrerPolicy values', () => {
      const md = tinyMarkdown(
        links,
        images,
        safeOutput({ referrerPolicy: 'no-referrer" onmouseover="alert(1)' })
      );
      const html = md('[Site](https://example.com) ![Pic](https://example.com/a.png)').html();
      expect(html).not.toContain('referrerpolicy');
      expect(html).not.toContain('onmouseover');
    });

    test('sanitizes malicious idPrefix characters to [a-zA-Z0-9_-]', () => {
      const md = tinyMarkdown(
        headings,
        headingIds(),
        safeOutput({ idPrefix: 'doc-" onclick="alert(1)-' })
      );
      const html = md('# Intro').html();
      expect(html).toBe('<h1 id="doc-onclickalert1-intro">Intro</h1>');
      expect(html).not.toContain('onclick="');
    });

    test('escapes double quotes inside single-quoted rel values to prevent attribute breakout', () => {
      const md = tinyMarkdown(htmlUnrestricted, safeOutput({}));
      const html = md(`<a href="https://example.com" rel='foo" onmouseover="alert(1)'>x</a>`).html();
      expect(html).not.toContain('onmouseover="alert(1)"');
      expect(html).toContain('rel="foo&quot; onmouseover=&quot;alert(1)"');
    });

    test.each<[string, SafeOutputOptions, string, string]>([
      [
        'preserves title containing target=_blank without injecting target or rel',
        {},
        '[click](https://example.com "see target=_blank here")',
        '<p><a href="https://example.com" title="see target=_blank here">click</a></p>',
      ],
      [
        'preserves title containing rel=evil without injecting rel',
        {},
        '[click](https://example.com "see rel=evil here")',
        '<p><a href="https://example.com" title="see rel=evil here">click</a></p>',
      ],
      [
        'keeps internal link internal when title mentions href=https://evil.com',
        { targetBlank: true, nofollow: true },
        '[docs](/docs "see href=https://evil.com")',
        '<p><a href="/docs" title="see href=https://evil.com">docs</a></p>',
      ],
      [
        'adds loading="lazy" even when img alt contains loading=eager',
        { lazyImages: true },
        '![loading=eager](https://example.com/a.png)',
        '<p><img src="https://example.com/a.png" alt="loading=eager" loading="lazy" /></p>',
      ],
    ])('tokenizer boundary safety: %s', (_desc, opts, input, expected) => {
      const md = tinyMarkdown(links, images, safeOutput(opts));
      expect(md(input).html()).toBe(expected);
    });

    test.each<[string, SafeOutputOptions, string, string]>([
      [
        'prefixes id="..." without touching data-id="..."',
        { idPrefix: 'user-' },
        '<div data-id="foo" id="location">x</div>',
        '<div data-id="foo" id="user-location">x</div>',
      ],
      [
        "prefixes single-quoted id='location'",
        { idPrefix: 'user-' },
        `<div id='location'>x</div>`,
        '<div id="user-location">x</div>',
      ],
      [
        'does not truncate tag on > inside quoted title attribute',
        { referrerPolicy: 'no-referrer' },
        '<a title="a>b" href="https://example.com" target="_blank">x</a>',
        '<p><a title="a>b" href="https://example.com" target="_blank" rel="noopener" referrerpolicy="no-referrer">x</a></p>',
      ],
    ])('raw HTML tokenizer edge case: %s', (_desc, opts, input, expected) => {
      const md = tinyMarkdown(htmlUnrestricted, safeOutput(opts));
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('O(N) linear-time performance', () => {
    test('processes 10,000 links, images, and unclosed angle brackets in < 500ms', () => {
      const md = tinyMarkdown(
        links,
        images,
        safeOutput({
          targetBlank: true,
          noreferrer: true,
          nofollow: true,
          ugc: true,
          lazyImages: true,
          referrerPolicy: 'no-referrer',
          idPrefix: 'u-',
        })
      );
      const payload =
        '[x](https://example.com) ![y](https://example.com/i.png) '.repeat(2_000) +
        '<a '.repeat(5_000);
      const start = performance.now();
      const html = md(payload).html();
      const elapsed = performance.now() - start;
      expect(html).toContain('rel="noopener noreferrer nofollow ugc"');
      expect(html).toContain('loading="lazy"');
      expect(elapsed).toBeLessThan(500);
    });

    test('handles 20,000 unclosed <a tags (with and without trailing >) in < 500ms', () => {
      const md = tinyMarkdown(
        htmlUnrestricted,
        safeOutput({ targetBlank: true, referrerPolicy: 'no-referrer', idPrefix: 'u-' })
      );
      const start = performance.now();
      md('<a '.repeat(20_000)).html();
      md('<a '.repeat(20_000) + '>').html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });
});
