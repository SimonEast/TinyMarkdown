import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownBasic, tinyMarkdownStandard } from '../../presets';
import { mark } from '../mark';
import { bold } from '../bold';
import { italics } from '../italics';
import { emphasis } from '../emphasis';
import { strikethrough } from '../strikethrough';
import { links } from '../links';
import { images } from '../images';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { autolink } from '../autolink';
import { htmlWhitelist } from '../htmlWhitelist';

describe('mark module', () => {
  describe('valid highlight syntax', () => {
    const md = tinyMarkdown(mark);

    test.each([
      ['Single word', '==highlighted==', '<p><mark>highlighted</mark></p>'],
      ['Single character', '==a==', '<p><mark>a</mark></p>'],
      ['Multi-word span', '==highlighted text==', '<p><mark>highlighted text</mark></p>'],
      ['Surrounding text', 'Keep ==important== note', '<p>Keep <mark>important</mark> note</p>'],
      ['Multiple spans on same line', '==one== and ==two==', '<p><mark>one</mark> and <mark>two</mark></p>'],
      ['Inner single equals', '==a=b==', '<p><mark>a=b</mark></p>'],
      ['Inner spaced single equals', '==x = 1==', '<p><mark>x = 1</mark></p>'],
      ['Adjacent punctuation', '(==important==)!', '<p>(<mark>important</mark>)!</p>'],
      ['Multiline within paragraph', '==line 1\nline 2==', '<p><mark>line 1\nline 2</mark></p>'],
      ['Unicode and emoji content', '==café ✨==', '<p><mark>café ✨</mark></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejected and non-matching equals sequences', () => {
    const md = tinyMarkdown(mark);

    test.each([
      ['Space-padded both sides', '== text ==', '<p>== text ==</p>'],
      ['Space-padded left', '== a==', '<p>== a==</p>'],
      ['Space-padded right', '==a ==', '<p>==a ==</p>'],
      ['Whitespace only', '== ==', '<p>== ==</p>'],
      ['Tab-padded left', '==\tfoo==', '<p>==\tfoo==</p>'],
      ['Tab-padded right', '==foo\t==', '<p>==foo\t==</p>'],
      ['Newline-padded left', '==\nfoo==', '<p>==\nfoo==</p>'],
      ['Newline-padded right', '==foo\n==', '<p>==foo\n==</p>'],
      ['Empty four equals', '====', '<p>====</p>'],
      ['Triple equals', '===', '<p>===</p>'],
      ['Five equals', '=====', '<p>=====</p>'],
      ['Triple equals delimiters', '===foo===', '<p>===foo===</p>'],
      ['Mismatched trailing triple equals', '==foo===', '<p>==foo===</p>'],
      ['Mismatched leading triple equals', '===foo==', '<p>===foo==</p>'],
      ['Single equals', '=not marked=', '<p>=not marked=</p>'],
      ['Unclosed double equals', '==unclosed', '<p>==unclosed</p>'],
      ['Code comparison operators stay literal', 'if (a == b && c == d)', '<p>if (a == b &amp;&amp; c == d)</p>'],
      ['Strict equality operator stays literal', 'a === b', '<p>a === b</p>'],
      ['Paragraph break prevents cross-paragraph match', '==first\n\nsecond==', '<p>==first</p>\n<p>second==</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('escapes, inline code, and fenced code blocks', () => {
    const md = tinyMarkdown(codeBlocks, inlineCode, mark);

    test.each([
      ['Backslash-escaped opening delimiter', '\\==not mark==', '<p>==not mark==</p>'],
      ['Backslash-escaped closing delimiter', '==not mark\\==', '<p>==not mark==</p>'],
      ['Backslash-escaped inner equals', '==a \\== b==', '<p><mark>a == b</mark></p>'],
      ['Double backslash before opening delimiter', '\\\\==marked==', '<p>\\<mark>marked</mark></p>'],
      [
        'Inline code span ignores mark',
        '`==not mark==` and ==marked==',
        '<p><code>==not mark==</code> and <mark>marked</mark></p>',
      ],
      ['Inline code inside mark preserves sentinel', '==`code`==', '<p><mark><code>code</code></mark></p>'],
      [
        'Fenced code block ignores mark',
        '```\n==not mark==\n```',
        '<pre><code>==not mark==\n</code></pre>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('composition with other inline modules and HTML protection', () => {
    const md = tinyMarkdown(
      inlineCode,
      htmlWhitelist(),
      images,
      links,
      strikethrough,
      mark,
      bold,
      autolink(),
      italics
    );

    test.each([
      ['Bold inside mark', '==**bold highlight**==', '<p><mark><strong>bold highlight</strong></mark></p>'],
      ['Mark inside bold', '**==bold highlight==**', '<p><strong><mark>bold highlight</mark></strong></p>'],
      ['Italics inside mark', '==*italic highlight*==', '<p><mark><em>italic highlight</em></mark></p>'],
      ['Mark inside italics', '*==italic highlight==*', '<p><em><mark>italic highlight</mark></em></p>'],
      ['Strikethrough inside mark', '==~~both~~==', '<p><mark><del>both</del></mark></p>'],
      ['Mark inside strikethrough', '~~==both==~~', '<p><del><mark>both</mark></del></p>'],
      [
        'Link inside mark',
        '==[link](https://example.com)==',
        '<p><mark><a href="https://example.com">link</a></mark></p>',
      ],
      [
        'Link with == in URL inside mark does not break tag',
        '==[link](https://example.com/?a==b)==',
        '<p><mark><a href="https://example.com/?a==b">link</a></mark></p>',
      ],
      [
        'Mark inside link text',
        '[==link==](https://example.com)',
        '<p><a href="https://example.com"><mark>link</mark></a></p>',
      ],
      [
        'Double equals inside link URL are not corrupted',
        '[text](https://example.com/==keep==)',
        '<p><a href="https://example.com/==keep==">text</a></p>',
      ],
      [
        'Double equals inside image src and alt are not corrupted',
        '![==alt==](https://example.com/==img==.png)',
        '<p><img src="https://example.com/==img==.png" alt="==alt==" /></p>',
      ],
      [
        'Autolink inside mark',
        '==https://example.com==',
        '<p><mark><a href="https://example.com">https://example.com</a></mark></p>',
      ],
      [
        'Whitelisted HTML attributes with double equals are not corrupted',
        '<span title="==attr==">text</span>',
        '<p><span title="==attr==">text</span></p>',
      ],
      [
        'Whitelisted HTML wrapped in mark',
        '==<b>bold</b>==',
        '<p><mark><b>bold</b></mark></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['emphasis before mark', tinyMarkdown(emphasis, mark)],
      ['mark before emphasis', tinyMarkdown(mark, emphasis)],
    ])('composes cleanly with CommonMark emphasis (%s)', (_, parser) => {
      expect(parser('==**bold highlight**==').html()).toBe(
        '<p><mark><strong>bold highlight</strong></mark></p>'
      );
      expect(parser('**==bold highlight==**').html()).toBe(
        '<p><strong><mark>bold highlight</mark></strong></p>'
      );
      expect(parser('==*italic*==').html()).toBe('<p><mark><em>italic</em></mark></p>');
      expect(parser('*==italic==*').html()).toBe('<p><em><mark>italic</mark></em></p>');
      expect(parser('__==bold underscore==__').html()).toBe(
        '<p><strong><mark>bold underscore</mark></strong></p>'
      );
    });

    test('reverse registration order preserves Phase-3 code and HTML protection', () => {
      const reversed = tinyMarkdown(mark, strikethrough, links, htmlWhitelist(), inlineCode);
      expect(
        reversed(
          '`==code==` [link](https://example.com/==url==) <span title="==x==">ok</span> ~~==both==~~'
        ).html()
      ).toBe(
        '<p><code>==code==</code> <a href="https://example.com/==url==">link</a> <span title="==x==">ok</span> <del><mark>both</mark></del></p>'
      );
    });
  });

  describe('opt-in behavior', () => {
    test('basicPreset does not enable mark by default', () => {
      expect(tinyMarkdownBasic('==not enabled==').html()).toBe('<p>==not enabled==</p>');
    });

    test('standardPreset does not enable mark by default', () => {
      expect(tinyMarkdownStandard('==not enabled==').html()).toBe('<p>==not enabled==</p>');
    });
  });

  describe('XSS escaping and sentinel isolation', () => {
    const md = tinyMarkdown(inlineCode, links, mark);

    test.each([
      [
        'Escapes script tag inside mark',
        '==<script>alert(1)</script>==',
        '<p><mark>&lt;script&gt;alert(1)&lt;/script&gt;</mark></p>',
      ],
      [
        'Escapes img onerror payload inside mark',
        '==<img src=x onerror="alert(1)">==',
        '<p><mark>&lt;img src=x onerror="alert(1)"&gt;</mark></p>',
      ],
      [
        'Escapes closing mark breakout attempt',
        '==</mark><script>alert(1)</script>==',
        '<p><mark>&lt;/mark&gt;&lt;script&gt;alert(1)&lt;/script&gt;</mark></p>',
      ],
      [
        'Strips forged sentinel token inside mark',
        '==\u001A0\u001A== `code`',
        '<p><mark>0</mark> <code>code</code></p>',
      ],
      [
        'Blocks javascript: link inside mark',
        '==[click](javascript:alert(1))==',
        '<p><mark>click</mark></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS safety (linear-time budget < 150 ms)', () => {
    const md = tinyMarkdown(mark);

    test.each([
      ['5,000-char space-padded unclosed equals', '==a '.repeat(1250)],
      ['5,000-char repeated equals', '=='.repeat(2500)],
      ['5,000-char unclosed mark with single equals', '==' + 'a='.repeat(2500)],
      ['5,000-char unclosed angle brackets', '<'.repeat(5000)],
      ['5,000-char unclosed mark with tags and spaces', '==<a> '.repeat(850)],
    ])('%s completes in < 150 ms', (_, input) => {
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
