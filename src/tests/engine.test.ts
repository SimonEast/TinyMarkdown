import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../engine';
import type { BlockHook, InlineHook, RenderHook } from '../types';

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
        priority: 10,
        transform: (text) => text.replace(/world/g, 'earth'),
      };
      const step2Hook: InlineHook = {
        phase: 'inline',
        priority: 20,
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

  describe('Stack-aware serializer resilience', () => {
    test('Automatically closes unclosed container tags', () => {
      const unclosedListHook: BlockHook = {
        phase: 'block',
        priority: 30,
        transform: () => [
          ['ul'],
          ['li', 'Item 1'],
          // Missing ['/ul']
        ],
      };

      const md = tinyMarkdown([unclosedListHook]);
      expect(md('anything').html()).toBe('<ul>\n<li>Item 1</li>\n</ul>');
    });
  });
});
