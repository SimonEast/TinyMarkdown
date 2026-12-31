import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import { attrs } from '../modules/attrs';
import { autolink } from '../modules/autolink';
import { brs } from '../modules/brs';
import { headingIds } from '../modules/headingIds';
import { inlineCode } from '../modules/inlineCode';
import { italics } from '../modules/italics';
import { links } from '../modules/links';
import { tables } from '../modules/tables';
import { gfmSafe, standard, vitepress } from '../presets';
import type { BlockHook, InlineHook, PluginInput, RenderHook } from '../types';

describe('tinyMarkdown core engine', () => {
  describe('Basic paragraph rendering', () => {
    const md = tinyMarkdown();

    test.each([
      ['Single paragraph', 'Hello world', '<p>Hello world</p>'],
      ['Multiple paragraphs', 'First para\n\nSecond para', '<p>First para</p>\n<p>Second para</p>'],
      ['Windows line endings CRLF', 'Line 1\r\n\r\nLine 2', '<p>Line 1</p>\n<p>Line 2</p>'],
      ['Excessive blank lines', 'Para 1\n\n\n\nPara 2', '<p>Para 1</p>\n<p>Para 2</p>'],
      ['Leading and trailing whitespace', '   \n\nHello\n\n  ', '<p>Hello</p>'],
      ['Empty input', '', ''],
      ['Whitespace only input', '   \n\n  ', ''],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
      expect(md.render(input)).toBe(expected);
      expect(md(input).toString()).toBe(expected);
    });
  });

  describe('Security: Pre-inline base escaping', () => {
    const md = tinyMarkdown();

    test.each([
      ['Script tag injection', '<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Image onerror injection', '<img src=x onerror=alert(1)>', '<p>&lt;img src=x onerror=alert(1)&gt;</p>'],
      ['Iframe injection', '<iframe src="evil.com"></iframe>', '<p>&lt;iframe src="evil.com"&gt;&lt;/iframe&gt;</p>'],
      ['Less-than and greater-than math', '1 < 2 && 4 > 3', '<p>1 &lt; 2 &amp;&amp; 4 &gt; 3</p>'],
    ])('%s: %s is safely escaped', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Backslash escapes for ASCII punctuation', () => {
    const md = tinyMarkdown(inlineCode, links, italics, brs);

    test.each([
      ['Escaped asterisk suppresses italics', '\\*not italic*', '<p>*not italic*</p>'],
      ['Escaped hash renders literal #', '\\#tag', '<p>#tag</p>'],
      ['Escaped bracket suppresses link', '\\[not a link](/foo)', '<p>[not a link](/foo)</p>'],
      ['Escaped backslash before emphasis', '\\\\*emphasis*', '<p>\\<em>emphasis</em></p>'],
      ['Escaped < still HTML-escapes script tag (XSS safety)', '\\<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['Escaped ampersand HTML-escapes cleanly', '\\&ouml;', '<p>&amp;ouml;</p>'],
      ['Escaped double quote HTML-escapes cleanly', '\\"quoted\\"', '<p>&quot;quoted&quot;</p>'],
      ['All 32 ASCII punctuation escapes', '\\!\\"\\#\\$\\%\\&\\\'\\(\\)\\*\\+\\,\\-\\.\\/\\:\\;\\<\\=\\>\\?\\@\\[\\\\\\]\\^\\_\\`\\{\\|\\}\\~', '<p>!&quot;#$%&amp;\'()*+,-./:;&lt;=&gt;?@[\\]^_`{|}~</p>'],
      ['Backslash before non-punctuation stays literal', '\\a \\1 \\ b', '<p>\\a \\1 \\ b</p>'],
      ['Backslash before newline preserved for brs', 'Line 1\\\nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Backslashes inside inlineCode stay literal', '`\\*code*`', '<p><code>\\*code*</code></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Callable instance & Result API', () => {
    test('Curried one-liner syntax', () => {
      expect(tinyMarkdown()('Hello').html()).toBe('<p>Hello</p>');
    });

    test('Access to IR tuples via .ir', () => {
      const res = tinyMarkdown()('Hello\n\nWorld');
      expect(res.ir).toEqual([
        ['p', 'Hello', undefined],
        ['p', 'World', undefined],
      ]);
    });

    test('Non-string or nullish inputs', () => {
      const md = tinyMarkdown();
      expect(md(null as unknown as string).html()).toBe('');
      expect(md(undefined as unknown as string).html()).toBe('');
      expect(md(123 as unknown as string).html()).toBe('<p>123</p>');
    });
  });

  describe('Plugin lifecycle execution and priority ordering', () => {
    test('Block hooks transform IR tuples', () => {
      const mockHeadingHook: BlockHook = {
        phase: 'block',
        priority: 20,
        transform: (blocks) =>
          blocks.map(([tag, content]) =>
            content?.startsWith('# ') ? ['h1', content.slice(2)] : [tag, content]
          ),
      };

      const md = tinyMarkdown([mockHeadingHook]);
      expect(md('# Hello\n\nParagraph').html()).toBe('<h1>Hello</h1>\n<p>Paragraph</p>');
    });

    test('Inline hooks transform text-bearing blocks in priority order', () => {
      const step1Hook: InlineHook = {
        phase: 'inline',
        priority: 70,
        transform: (text) => text.replace(/world/g, 'earth'),
      };
      const step2Hook: InlineHook = {
        phase: 'inline',
        priority: 80,
        transform: (text) => text.replace(/earth/g, '<strong>earth</strong>'),
      };

      const md = tinyMarkdown([step2Hook, step1Hook]); // Given out of order
      expect(md('hello world').html()).toBe('<p>hello <strong>earth</strong></p>');
    });

    test('Render hooks transform serialized HTML', () => {
      const footerRenderHook: RenderHook = {
        phase: 'render',
        priority: 50,
        transform: (html) => html + '\n<footer>footer</footer>',
      };

      const md = tinyMarkdown([footerRenderHook]);
      expect(md('Hello').html()).toBe('<p>Hello</p>\n<footer>footer</footer>');
    });
  });

  describe('Tag-agnostic serializer', () => {
    test('Serializes container tags and leaf blocks', () => {
      const listHook: BlockHook = {
        phase: 'block',
        priority: 30,
        transform: () => [
          ['ul'],
          ['li', 'Item 1'],
          ['/ul'],
        ],
      };

      const md = tinyMarkdown([listHook]);
      expect(md('anything').html()).toBe('<ul>\n<li>Item 1</li>\n</ul>');
    });

    test('Bypasses inline escaping when IR tuple has raw: true on arbitrary tags', () => {
      const mathBlockHook: BlockHook = {
        phase: 'block',
        priority: 20,
        transform: () => [
          ['math', '<mrow><mi>a</mi><mo>&lt;</mo><mi>b</mi></mrow>', undefined, true],
        ],
      };

      const md = tinyMarkdown([mathBlockHook]);
      // Should not escape < or > inside math block because raw: true was passed
      expect(md('$$ a < b $$').html()).toBe('<math><mrow><mi>a</mi><mo>&lt;</mo><mi>b</mi></mrow></math>');
    });

    test('Passes shared request context with data map across block, inline, and render phases', () => {
      const stateKey = Symbol('test.state');
      const blockHook: BlockHook = {
        phase: 'block',
        priority: 10,
        transform: (blocks, context) => {
          context.data.set(stateKey, 'block-data');
          return blocks;
        },
      };

      const inlineHook: InlineHook = {
        phase: 'inline',
        priority: 60,
        transform: (text, context) => {
          const fromBlock = context.data.get(stateKey);
          return `${text} [from-block:${fromBlock}]`;
        },
      };

      const renderHook: RenderHook = {
        phase: 'render',
        priority: 90,
        transform: (html, context) => {
          const fromBlock = context.data.get(stateKey);
          return `${html}<!-- rendered with ${fromBlock} -->`;
        },
      };

      const md = tinyMarkdown([blockHook, inlineHook, renderHook]);
      expect(md('Test message').html()).toBe('<p>Test message [from-block:block-data]</p><!-- rendered with block-data -->');
    });

    test('Preserves explicit isRaw: false flag while still running inline processing', () => {
      const explicitNonRawHook: BlockHook = {
        phase: 'block',
        priority: 10,
        transform: (blocks) =>
          blocks.map(([tag, text, attrs]) => [tag, text, attrs, false]),
      };

      const md = tinyMarkdown([explicitNonRawHook]);
      const result = md('Hello <b>world</b>');
      expect(result.html()).toBe('<p>Hello &lt;b&gt;world&lt;/b&gt;</p>');
      expect(result.ir).toEqual([['p', 'Hello &lt;b&gt;world&lt;/b&gt;', undefined, false]]);
    });
  });

  describe('Dual-callable plugins, id deduplication & v2.0.0 input handling', () => {
    test('Supports bare factory plugins without brackets identically to calling ()', () => {
      expect(tinyMarkdown(autolink)('https://example.com').html()).toBe(
        tinyMarkdown(autolink())('https://example.com').html()
      );
      expect(tinyMarkdown(attrs)('Hello {.lead}').html()).toBe(
        tinyMarkdown(attrs())('Hello {.lead}').html()
      );
      const mdHeadings = tinyMarkdown([
        { phase: 'block', priority: 30, transform: () => [['h1', 'My Heading']] },
      ], headingIds);
      expect(mdHeadings('ignored').html()).toBe('<h1 id="my-heading">My Heading</h1>');
    });

    test('Last plugin wins: overriding brs in standard avoids double <br><br>', () => {
      const md = tinyMarkdown(standard, brs({ breaks: true }));
      expect(md('Line 1\nLine 2').html()).toBe('<p>Line 1<br>\nLine 2</p>');
      expect(md('Line 1  \nLine 2').html()).toBe('<p>Line 1<br>\nLine 2</p>');
    });

    test('Last plugin wins: overriding autolink in gfmSafe disables bareUrls', () => {
      const md = tinyMarkdown(gfmSafe, autolink({ bareUrls: false }));
      expect(md('Visit https://example.com').html()).toBe('<p>Visit https://example.com</p>');
      expect(md('Visit <https://example.com>').html()).toBe(
        '<p>Visit <a href="https://example.com">https://example.com</a></p>'
      );
    });

    test('Last plugin wins: overriding headingIds in vitepress removes anchors', () => {
      const md = tinyMarkdown(vitepress, headingIds({ anchor: false }));
      const html = md('# Hello World').html();
      expect(html).toBe('<h1 id="hello-world">Hello World</h1>');
      expect(html).not.toContain('header-anchor');
    });

    test('Multi-hook replacement: fewer hooks with same id cleanly replace all earlier hooks', () => {
      const id = 'multi-test';
      const v1: InlineHook[] = [
        { id, phase: 'inline', priority: 60, transform: (t) => `${t}-a1` },
        { id, phase: 'inline', priority: 61, transform: (t) => `${t}-a2` },
      ];
      const v2: InlineHook[] = [
        { id, phase: 'inline', priority: 60, transform: (t) => `${t}-b1` },
      ];
      expect(tinyMarkdown(v1, v2)('start').html()).toBe('<p>start-b1</p>');
    });

    test('Ignores bare single Hook objects and falsy inputs (v2.0.0)', () => {
      const bareHook: InlineHook = {
        phase: 'inline',
        priority: 60,
        transform: (t) => t.toUpperCase(),
      };
      const md = tinyMarkdown(
        bareHook as unknown as PluginInput,
        null as unknown as PluginInput,
        undefined as unknown as PluginInput,
        false as unknown as PluginInput
      );
      expect(md('hello').html()).toBe('<p>hello</p>');
      expect(tinyMarkdown([bareHook])('hello').html()).toBe('<p>HELLO</p>');
    });

    test('Presets remain callable and composable with other plugins', () => {
      expect(standard('# Hi').html()).toBe('<h1>Hi</h1>');
      const md = tinyMarkdown(standard, tables);
      expect(md('# Hi\n\n| A | B |\n|---|---|\n| 1 | 2 |').html()).toContain('<table>');
    });
  });
});
