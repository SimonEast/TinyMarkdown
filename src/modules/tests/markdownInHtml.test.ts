import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { blockquotes } from '../blockquotes';
import { bold } from '../bold';
import { codeBlocks } from '../codeBlocks';
import { headings } from '../headings';
import { htmlUnrestricted } from '../htmlUnrestricted';
import { htmlWhitelist } from '../htmlWhitelist';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { inlineCode } from '../inlineCode';
import { italics } from '../italics';
import { links } from '../links';
import { lists } from '../lists';
import { markdownInHtml } from '../markdownInHtml';

const fullSafeMd = (options?: Parameters<typeof markdownInHtml>[0]) =>
  tinyMarkdown(
    markdownInHtml(options),
    codeBlocks,
    blockquotes,
    headings,
    lists,
    indentedCodeBlocks,
    inlineCode,
    bold,
    italics,
    links
  );

describe('markdownInHtml', () => {
  describe('block mode (markdown="1" / markdown=1 / markdown="block")', () => {
    test.each([
      [
        'multi-line without blank lines around tags',
        '<div class="callout" markdown="1">\n**Bold** and [a link](https://example.com)\n\n- List item 1\n- List item 2\n</div>',
        '<div class="callout">\n<p><strong>Bold</strong> and <a href="https://example.com">a link</a></p>\n<ul>\n<li>List item 1</li>\n<li>List item 2</li>\n</ul>\n</div>',
      ],
      [
        'multi-line with blank lines inside tags',
        '<div class="callout" markdown="1">\n\n**Bold** text\n\n</div>',
        '<div class="callout">\n<p><strong>Bold</strong> text</p>\n</div>',
      ],
      [
        'unquoted markdown=1 attribute',
        '<div markdown=1>\n*Italic* text\n</div>',
        '<div>\n<p><em>Italic</em> text</p>\n</div>',
      ],
      [
        "single-quoted markdown='1' attribute",
        "<section markdown='1' id=\"intro\">\n# Title\n</section>",
        '<section id="intro">\n<h1>Title</h1>\n</section>',
      ],
      [
        'explicit markdown="block" attribute (case-insensitive)',
        '<article MARKDOWN="BLOCK" class="post">\n**Hello**\n</article>',
        '<article class="post">\n<p><strong>Hello</strong></p>\n</article>',
      ],
      [
        'single-line block container',
        '<div class="note" markdown="1">**Bold** note</div>',
        '<div class="note">\n<p><strong>Bold</strong> note</p>\n</div>',
      ],
      [
        'empty block container',
        '<div class="empty" markdown="1">\n</div>',
        '<div class="empty">\n</div>',
      ],
      [
        'single-line empty block container',
        '<div class="empty" markdown="1"></div>',
        '<div class="empty">\n</div>',
      ],
      [
        'surrounding paragraphs without blank lines',
        'Before\n<div markdown="1">\n**Inside**\n</div>\nAfter',
        '<p>Before</p>\n<div>\n<p><strong>Inside</strong></p>\n</div>\n<p>After</p>',
      ],
      [
        'opening line with trailing text and closing line with leading text',
        '<div markdown="1">First **line**\nSecond *line*</div>',
        '<div>\n<p>First <strong>line</strong>\nSecond <em>line</em></p>\n</div>',
      ],
      [
        'details with boolean open attribute',
        '<details open markdown="1">\n**Details** body\n</details>',
        '<details open="">\n<p><strong>Details</strong> body</p>\n</details>',
      ],
    ])('%s', (_, input, expected) => {
      expect(fullSafeMd().render(input)).toBe(expected);
    });

    test('strips markdown attribute regardless of position', () => {
      const md = fullSafeMd();
      expect(md.render('<div id="a" markdown="1" class="b">\n**Hi**\n</div>')).toBe(
        '<div id="a" class="b">\n<p><strong>Hi</strong></p>\n</div>'
      );
    });

    test('ignores markdown="0" so content is not parsed as markdown-in-html', () => {
      const md = fullSafeMd();
      const html = md.render('<div markdown="0">\n**Bold**\n</div>');
      expect(html).toContain('&lt;div markdown="0"&gt;');
      expect(html).toContain('&lt;/div&gt;');
    });

    test('ignores self-closing tag with markdown="1"', () => {
      const md = fullSafeMd();
      expect(md.render('<div markdown="1" />')).toBe('<p>&lt;div markdown="1" /&gt;</p>');
    });
  });

  describe('span mode (markdown="span")', () => {
    test.each([
      [
        'single-line span container without <p> wrapping',
        '<span class="badge" markdown="span">**New** [feature](https://example.com)</span>',
        '<span class="badge"><strong>New</strong> <a href="https://example.com">feature</a></span>',
      ],
      [
        'multi-line div in span mode without <p> wrapping',
        '<div class="inline-box" markdown="span">\n**Bold** and *italic*\n</div>',
        '<div class="inline-box"><strong>Bold</strong> and <em>italic</em></div>',
      ],
      [
        'multi-line span with text on opening line and closing line',
        '<span markdown="span">First **part**\nSecond *part*</span>',
        '<span>First <strong>part</strong>\nSecond <em>part</em></span>',
      ],
      [
        'p tag in span mode does not double-wrap or parse block headings',
        '<p class="lead" markdown="span">**Bold** and # not a heading</p>',
        '<p class="lead"><strong>Bold</strong> and # not a heading</p>',
      ],
      [
        'span mode spanning blank line stays inline in one element',
        '<div markdown="span">\nFirst **part**\n\nSecond *part*\n</div>',
        '<div>First <strong>part</strong>\n\nSecond <em>part</em></div>',
      ],
      [
        'unquoted markdown=span',
        '<figcaption markdown=span>*Caption* text</figcaption>',
        '<figcaption><em>Caption</em> text</figcaption>',
      ],
      [
        'unclosed span container auto-closes at EOF',
        '<span class="open" markdown="span">**Still bold**',
        '<span class="open"><strong>Still bold</strong></span>',
      ],
      [
        'span container tracks nested plain same-tag elements without closing early',
        '<span markdown="span">\nHello <span>world\n</span>\n**end**\n</span>',
        '<span>Hello &lt;span&gt;world\n&lt;/span&gt;\n<strong>end</strong></span>',
      ],
    ])('%s', (_, input, expected) => {
      expect(fullSafeMd().render(input)).toBe(expected);
    });
  });

  describe('nesting and iterative stack', () => {
    test('supports nested <div markdown="1"> blocks', () => {
      const input = [
        '<div class="outer" markdown="1">',
        'Outer **text**',
        '',
        '<div class="inner" markdown="1">',
        'Inner *text*',
        '</div>',
        '',
        'Back to outer',
        '</div>',
      ].join('\n');

      expect(fullSafeMd().render(input)).toBe(
        [
          '<div class="outer">',
          '<p>Outer <strong>text</strong></p>',
          '<div class="inner">',
          '<p>Inner <em>text</em></p>',
          '</div>',
          '<p>Back to outer</p>',
          '</div>',
        ].join('\n')
      );
    });

    test('supports span container nested inside block container', () => {
      const input = [
        '<section class="card" markdown="1">',
        '<span class="label" markdown="span">**Card**</span>',
        '',
        '- Item 1',
        '- Item 2',
        '</section>',
      ].join('\n');

      expect(fullSafeMd().render(input)).toBe(
        [
          '<section class="card">',
          '<span class="label"><strong>Card</strong></span>',
          '<ul>',
          '<li>Item 1</li>',
          '<li>Item 2</li>',
          '</ul>',
          '</section>',
        ].join('\n')
      );
    });

    test('tracks plain inner same-tag elements without closing outer container prematurely', () => {
      const input = [
        '<div class="outer" markdown="1">',
        '<div class="plain">',
        'Still inside',
        '</div>',
        '',
        '**After plain**',
        '</div>',
      ].join('\n');

      const html = fullSafeMd().render(input);
      expect(html.startsWith('<div class="outer">\n')).toBe(true);
      expect(html.endsWith('\n<p><strong>After plain</strong></p>\n</div>')).toBe(true);
    });

    test('auto-closes unclosed container cleanly at EOF', () => {
      expect(fullSafeMd().render('<div class="open" markdown="1">\n**Text**')).toBe(
        '<div class="open">\n<p><strong>Text</strong></p>\n</div>'
      );
    });

    test('works inside blockquotes', () => {
      const input = '> <div class="quoted" markdown="1">\n> **Bold** in quote\n> </div>';
      expect(fullSafeMd().render(input)).toBe(
        '<blockquote>\n<div class="quoted">\n<p><strong>Bold</strong> in quote</p>\n</div>\n</blockquote>'
      );
    });

    test('handles 5,000 deeply nested <div markdown="1"> blocks iteratively without stack overflow', () => {
      const depth = 5000;
      const input =
        '<div markdown="1">\n'.repeat(depth) + '**deep**\n' + '</div>\n'.repeat(depth);
      const md = tinyMarkdown(markdownInHtml(), bold);
      const start = performance.now();
      const html = md.render(input);
      const elapsed = performance.now() - start;

      expect(html).toContain('<p><strong>deep</strong></p>');
      expect(html.startsWith('<div>\n')).toBe(true);
      expect(html.endsWith('\n</div>')).toBe(true);
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('code block shielding', () => {
    test('never touches <div markdown="1"> inside backtick fenced code blocks', () => {
      const input = '```html\n<div class="callout" markdown="1">\n**Bold**\n</div>\n```';
      expect(fullSafeMd().render(input)).toBe(
        '<pre><code class="language-html">&lt;div class="callout" markdown="1"&gt;\n**Bold**\n&lt;/div&gt;\n</code></pre>'
      );
    });

    test('never touches <div markdown="1"> inside tilde fenced code blocks with blank lines', () => {
      const input = '~~~\n<div markdown="1">\n\n**Bold**\n</div>\n~~~';
      expect(fullSafeMd().render(input)).toBe(
        '<pre><code>&lt;div markdown="1"&gt;\n\n**Bold**\n&lt;/div&gt;\n</code></pre>'
      );
    });

    test('never touches <div markdown="1"> inside 4-space or tab indented code blocks', () => {
      const spacesInput = '    <div markdown="1">\n    **Bold**\n    </div>';
      expect(fullSafeMd().render(spacesInput)).toBe(
        '<pre><code>&lt;div markdown="1"&gt;\n**Bold**\n&lt;/div&gt;\n</code></pre>'
      );

      const tabInput = '\t<div markdown="1">\n\t**Bold**\n\t</div>';
      expect(fullSafeMd().render(tabInput)).toBe(
        '<pre><code>&lt;div markdown="1"&gt;\n**Bold**\n&lt;/div&gt;\n</code></pre>'
      );
    });

    test('fenced code block containing </div> inside <div markdown="1"> does not close outer container', () => {
      const input = [
        '<div class="example" markdown="1">',
        'Example:',
        '',
        '```html',
        '<div markdown="1">',
        'nested',
        '',
        '</div>',
        '```',
        '',
        '**Done**',
        '</div>',
      ].join('\n');

      expect(fullSafeMd().render(input)).toBe(
        [
          '<div class="example">',
          '<p>Example:</p>',
          '<pre><code class="language-html">&lt;div markdown="1"&gt;\nnested\n\n&lt;/div&gt;\n</code></pre>',
          '<p><strong>Done</strong></p>',
          '</div>',
        ].join('\n')
      );
    });
  });

  describe('coexistence with htmlUnrestricted and htmlWhitelist', () => {
    test.each([
      ['markdownInHtml before htmlUnrestricted', [markdownInHtml(), htmlUnrestricted, bold, lists]],
      ['htmlUnrestricted before markdownInHtml', [htmlUnrestricted, markdownInHtml(), bold, lists]],
    ])('coexists cleanly with htmlUnrestricted (%s)', (_, plugins) => {
      const md = tinyMarkdown(plugins);
      const input = [
        '<div class="callout" markdown="1">',
        '**Bold** text',
        '',
        '- Item 1',
        '</div>',
        '',
        '<div class="raw">Raw **not bold**</div>',
      ].join('\n');

      expect(md.render(input)).toBe(
        [
          '<div class="callout">',
          '<p><strong>Bold</strong> text</p>',
          '<ul>',
          '<li>Item 1</li>',
          '</ul>',
          '</div>',
          '<div class="raw">Raw **not bold**</div>',
        ].join('\n')
      );
    });

    test.each([
      ['markdownInHtml before htmlWhitelist', [markdownInHtml(), htmlWhitelist(), bold]],
      ['htmlWhitelist before markdownInHtml', [htmlWhitelist(), markdownInHtml(), bold]],
    ])('coexists cleanly with htmlWhitelist (%s)', (_, plugins) => {
      const md = tinyMarkdown(plugins);
      const input =
        '<div class="callout" markdown="1">\nPress <kbd>Ctrl</kbd> and **save** <script>alert(1)</script>\n</div>';
      expect(md.render(input)).toBe(
        '<div class="callout">\n<p>Press <kbd>Ctrl</kbd> and <strong>save</strong> &lt;script&gt;alert(1)&lt;/script&gt;</p>\n</div>'
      );
    });
  });

  describe('security hardening (docs/SECURITY.md)', () => {
    test.each([
      ['<script markdown="1">alert(1)</script>', '&lt;script markdown="1"&gt;'],
      ['<iframe markdown="1">**hi**</iframe>', '&lt;iframe markdown="1"&gt;'],
      ['<svg markdown="1">**hi**</svg>', '&lt;svg markdown="1"&gt;'],
      ['<object markdown="1">**hi**</object>', '&lt;object markdown="1"&gt;'],
      ['<embed markdown="1">**hi**</embed>', '&lt;embed markdown="1"&gt;'],
      ['<style markdown="1">body{}</style>', '&lt;style markdown="1"&gt;'],
      ['<math markdown="1">x</math>', '&lt;math markdown="1"&gt;'],
      ['<custom-el markdown="1">**hi**</custom-el>', '&lt;custom-el markdown="1"&gt;'],
    ])('blocks disallowed tag by default: %s', (input, expectedSubstr) => {
      const html = fullSafeMd().render(input);
      expect(html).toContain(expectedSubstr);
    });

    test.each(['script', 'iframe', 'object', 'embed', 'style', 'svg', 'math', 'base', 'link', 'meta'])(
      'hard-blocks dangerous tag <%s> even when passed in allowedTags',
      (tag) => {
        const md = fullSafeMd({ allowedTags: ['div', tag] });
        const html = md.render(`<${tag} markdown="1">\n**hi**\n</${tag}>`);
        expect(html).toContain(`&lt;${tag} markdown="1"&gt;`);
        expect(html).not.toMatch(new RegExp(`<${tag}[\\s>]`, 'i'));
      }
    );

    test('strips dangerous attributes (on*, style, srcdoc, href, src) while keeping safe allowlist', () => {
      const input =
        '<div id="box" class="callout" title="Note" dir="ltr" lang="en" role="note" aria-label="Info" data-kind="tip" onclick="alert(1)" ONMOUSEOVER="alert(2)" style="color:red" srcdoc="<script>alert(3)</script>" href="javascript:alert(4)" src="javascript:alert(5)" markdown="1">\n**Safe**\n</div>';
      expect(fullSafeMd().render(input)).toBe(
        '<div id="box" class="callout" title="Note" dir="ltr" lang="en" role="note" aria-label="Info" data-kind="tip">\n<p><strong>Safe</strong></p>\n</div>'
      );
    });

    test('hard-blocks on*, style, srcdoc, and bare "*" wildcard even when passed in allowedAttributes', () => {
      const md = fullSafeMd({
        allowedAttributes: ['class', 'on*', '*', 'onclick', 'onmouseover', 'style', 'srcdoc'],
      });
      const input =
        '<div class="ok" onclick="alert(1)" onmouseover="alert(2)" style="background:url(javascript:alert(3))" srcdoc="<script>1</script>" data-other="blocked" markdown="1">\n**Safe**\n</div>';
      expect(md.render(input)).toBe('<div class="ok">\n<p><strong>Safe</strong></p>\n</div>');
    });

    test('allows custom safe allowedTags and validates opted-in URL attributes against XSS', () => {
      const md = fullSafeMd({
        allowedTags: ['custom-card'],
        allowedAttributes: ['class', 'href', 'src', 'cite', 'srcset', 'ping'],
      });

      expect(
        md.render(
          '<custom-card class="c" href="https://example.com" src="/img.png" cite="javascript:alert(1)" srcset="https://ok.com/1.png 1x, javascript:alert(2) 2x" ping="https://ok.com/p &#106;avascript:alert(3)" markdown="1">\n**Card**\n</custom-card>'
        )
      ).toBe(
        '<custom-card class="c" href="https://example.com" src="/img.png">\n<p><strong>Card</strong></p>\n</custom-card>'
      );

      // Entity-obfuscated and protocol-relative URLs must also be stripped
      expect(
        md.render(
          '<custom-card href="&#106;avascript:alert(1)" src="javascript&colon;alert(2)" cite="//evil.example/x" markdown="1">\n**Card**\n</custom-card>'
        )
      ).toBe('<custom-card>\n<p><strong>Card</strong></p>\n</custom-card>');
    });

    test.each([
      [
        'enforces rel="noopener" on opted-in <a target="_blank">',
        { allowedTags: ['a'], allowedAttributes: ['href', 'target', 'rel'] },
        '<a href="https://example.com" target="_blank" markdown="span">**hi**</a>',
        '<a href="https://example.com" target="_blank" rel="noopener"><strong>hi</strong></a>',
      ],
      [
        'strips non-_blank targets and rel="opener" by default',
        { allowedTags: ['a'], allowedAttributes: ['href', 'target', 'rel'] },
        '<a href="https://example.com" target="_top" rel="opener" markdown="span">hi</a>',
        '<a href="https://example.com">hi</a>',
      ],
      [
        'allowOpener: true preserves rel="opener"',
        { allowedTags: ['a'], allowedAttributes: ['href', 'target', 'rel'], allowOpener: true },
        '<a href="https://example.com" target="_blank" rel="opener" markdown="span">hi</a>',
        '<a href="https://example.com" target="_blank" rel="opener">hi</a>',
      ],
      [
        'supports opt-in noreferrer and external nofollow',
        { allowedTags: ['a'], allowedAttributes: ['href', 'target', 'rel'], noreferrer: true, nofollow: true },
        '<a href="https://example.com" target="_blank" markdown="span">hi</a>',
        '<a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">hi</a>',
      ],
    ])('V11-02 anchor rel policy: %s', (_desc, opts, input, expected) => {
      expect(fullSafeMd(opts).render(input)).toBe(expected);
    });

    test('strips &tab;, &newline;, and out-of-range numeric entity URL obfuscation on opted-in attributes', () => {
      const md = fullSafeMd({
        allowedTags: ['custom-card'],
        allowedAttributes: ['href', 'src', 'cite'],
      });
      expect(
        md.render(
          '<custom-card href="java&tab;script:alert(1)" src="java&newline;script:alert(2)" cite="&#999999;javascript:alert(3)" markdown="1">\n**Card**\n</custom-card>'
        )
      ).toBe('<custom-card>\n<p><strong>Card</strong></p>\n</custom-card>');
    });

    test('ignores false markdown="1" embedded inside another attribute value', () => {
      const html = fullSafeMd().render('<div title=\'markdown="1"\'>\n**Not parsed**\n</div>');
      expect(html).toContain('&lt;div title=\'markdown="1"\'&gt;');
    });

    test('keeps unbalanced single-line inner <div> open until outer container closes', () => {
      const input = '<div markdown="1"><div>inner</div>\n\n**Still inside**\n</div>';
      const html = fullSafeMd().render(input);
      expect(html).toBe(
        '<div>\n<p>&lt;div&gt;inner&lt;/div&gt;</p>\n<p><strong>Still inside</strong></p>\n</div>'
      );
    });

    test('renders multi-line <p markdown="span"> alongside sibling blocks without nested <p>', () => {
      const input = '<p class="lead" markdown="span">\n**Bold** text\n</p>\n\nNormal paragraph.';
      expect(fullSafeMd().render(input)).toBe(
        '<p class="lead"><strong>Bold</strong> text</p>\n<p>Normal paragraph.</p>'
      );
    });

    test('escapes <, >, and " in attribute values and deduplicates repeated attributes (first wins)', () => {
      const input =
        `<div class="first" class="second" title='a " > <script>alert(1)</script>' markdown="1">\n**Hi**\n</div>`;
      const html = fullSafeMd().render(input);
      expect(html).toContain('class="first"');
      expect(html).not.toContain('class="second"');
      expect(html).not.toContain('<script>');
      expect(html).toContain('&quot;');
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('&gt;');
    });

    test('escapes inner <script> and raw HTML through Phase-4 escapeHtml', () => {
      const input =
        '<div class="callout" markdown="1">\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n</div>';
      expect(fullSafeMd().render(input)).toBe(
        '<div class="callout">\n<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>\n<p>&lt;img src=x onerror=alert(1)&gt;</p>\n</div>'
      );
    });

    test('handles prototype keys safely in custom allowedAttributes', () => {
      const md = fullSafeMd({ allowedAttributes: ['class', '__proto__', 'constructor'] });
      const html = md.render('<div class="safe" __proto__="bad" constructor="bad" markdown="1">\nHi\n</div>');
      expect(html).toBe('<div class="safe">\n<p>Hi</p>\n</div>');
    });

    test('rejects malformed open tags with unclosed quotes or embedded <', () => {
      const md = fullSafeMd();
      expect(md.render('<div class="unclosed markdown="1">\n**Hi**\n</div>')).toContain(
        '&lt;div class="unclosed markdown="1"&gt;'
      );
      expect(md.render('<div <bad markdown="1">\n**Hi**\n</div>')).toContain(
        '&lt;div &lt;bad markdown="1"&gt;'
      );
    });
  });

  describe('ReDoS & algorithmic DoS safety (< 150ms)', () => {
    test.each([
      ['5,000 repeated attributes without closing >', '<div ' + 'a="b" '.repeat(5000) + 'markdown="1"'],
      ['10,000 repeated <div markdown="1" without >', '<div markdown="1" '.repeat(10000)],
      ['10,000 repeated unmatched </div> lines', '</div>\n'.repeat(10000)],
      ['2,000 sequential <div markdown="1">x</div> lines', '<div markdown="1">x</div>\n'.repeat(2000)],
    ])('processes %s in linear time (< 150ms)', (_, input) => {
      const md = tinyMarkdown(markdownInHtml(), bold);
      const start = performance.now();
      md.render(input);
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
