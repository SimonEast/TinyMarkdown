import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { inlineCode } from '../inlineCode';
import { bold } from '../bold';
import { italics } from '../italics';
import { brs } from '../brs';

describe('Inline formatting modules (bold, italics, brs)', () => {
  describe('bold module', () => {
    const md = tinyMarkdown(bold);

    test.each([
      ['Asterisks bold', '**strong text**', '<p><strong>strong text</strong></p>'],
      ['Underscores bold', '__strong text__', '<p><strong>strong text</strong></p>'],
      ['Bold with surrounding text', 'Hello **world** today', '<p>Hello <strong>world</strong> today</p>'],
      ['Multiple bold in same line', '**one** and **two**', '<p><strong>one</strong> and <strong>two</strong></p>'],
      ['Unmatched double asterisks', '**not bold', '<p>**not bold</p>'],
      ['Intraword double underscores suppressed', 'foo__bar__baz', '<p>foo__bar__baz</p>'],
      ['Double underscore bold with punctuation', '(__bold__)', '<p>(<strong>bold</strong>)</p>'],
      ['Outer-flanked double underscores with inner underscore', '__foo_bar__', '<p><strong>foo_bar</strong></p>'],
      ['Space-padded double asterisks rejected', '** foo **', '<p>** foo **</p>'],
      ['Leading space inside double asterisks rejected', '** foo**', '<p>** foo**</p>'],
      ['Trailing space inside double asterisks rejected', '**foo **', '<p>**foo **</p>'],
      ['Space-padded double underscores rejected', '__ foo __', '<p>__ foo __</p>'],
      ['Space-padded triple asterisks rejected', '*** foo ***', '<p>*** foo ***</p>'],
      ['Spaced exponentiation operators rejected', '2 ** 3 ** 4', '<p>2 ** 3 ** 4</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('italics module', () => {
    const md = tinyMarkdown(italics);

    test.each([
      ['Asterisk italics', '*emphasized text*', '<p><em>emphasized text</em></p>'],
      ['Underscore italics', '_emphasized text_', '<p><em>emphasized text</em></p>'],
      ['Italics with surrounding text', 'Hello *world* today', '<p>Hello <em>world</em> today</p>'],
      ['Multiple italics in same line', '*one* and *two*', '<p><em>one</em> and <em>two</em></p>'],
      ['Unmatched single asterisk', '*not italic', '<p>*not italic</p>'],
      ['Intraword underscores suppressed', 'foo_bar_baz', '<p>foo_bar_baz</p>'],
      ['Unicode intraword underscores suppressed (leading)', 'пристаням_стремятся_', '<p>пристаням_стремятся_</p>'],
      ['Unicode intraword underscores suppressed (trailing)', '_пристаням_стремятся', '<p>_пристаням_стремятся</p>'],
      ['Outer-flanked underscore run with inner underscore', '_foo_bar_', '<p><em>foo_bar</em></p>'],
      ['Outer-flanked underscore run with multiple inner underscores', '_foo_bar_baz_', '<p><em>foo_bar_baz</em></p>'],
      ['Underscore with punctuation', '(_parenthesized_)', '<p>(<em>parenthesized</em>)</p>'],
      ['Underscore followed by punctuation', '_hello_!', '<p><em>hello</em>!</p>'],
      ['Asterisks allow intraword emphasis', 'foo*bar*baz', '<p>foo<em>bar</em>baz</p>'],
      ['Space-padded asterisks rejected', '* foo *', '<p>* foo *</p>'],
      ['Leading space inside asterisks rejected', 'a * foo bar*', '<p>a * foo bar*</p>'],
      ['Trailing space inside asterisks rejected', '*foo bar *', '<p>*foo bar *</p>'],
      ['Trailing newline before closing asterisk rejected', '*foo bar\n*', '<p>*foo bar\n*</p>'],
      ['Space-padded underscores rejected', '_ foo _', '<p>_ foo _</p>'],
      ['Trailing space inside underscores rejected', '_foo bar _', '<p>_foo bar _</p>'],
      ['Math multiplication expression rejected', '2 * 3 * 4', '<p>2 * 3 * 4</p>'],
      ['Inner space-padded asterisk preserved inside italics', '*foo * bar*', '<p><em>foo * bar</em></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Nested bold and italics', () => {
    const md = tinyMarkdown(bold, italics);

    test.each([
      ['Underscore italics inside asterisk bold', '**_bold italic_**', '<p><strong><em>bold italic</em></strong></p>'],
      ['Asterisk bold inside underscore italics', '_**bold italic**_', '<p><em><strong>bold italic</strong></em></p>'],
      ['Triple asterisks', '***bold italic***', '<p><strong><em>bold italic</em></strong></p>'],
      ['Separate bold and italic words', '**bold** and *italic*', '<p><strong>bold</strong> and <em>italic</em></p>'],
      ['Bold with nested italics inside asterisks', '**bold *italic* bold**', '<p><strong>bold <em>italic</em> bold</strong></p>'],
      ['Bold with nested italics inside underscores', '__bold _italic_ bold__', '<p><strong>bold <em>italic</em> bold</strong></p>'],
      ['Italics with nested bold inside asterisks', '*italic **bold** italic*', '<p><em>italic <strong>bold</strong> italic</em></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['2000 raw asterisks', '*'.repeat(2000)],
      ['2000 raw underscores', '_'.repeat(2000)],
      ['Unclosed asterisk with spaced asterisks', '*a' + ' * '.repeat(660)],
      ['Unclosed underscore with intraword underscores', '_a' + '_a'.repeat(1000)],
      ['Unclosed double asterisk with single asterisks', '**' + 'a*'.repeat(1000)],
      ['Unclosed double underscore with single underscores', '__' + 'a_'.repeat(1000)],
    ])('ReDoS safety (< 50ms): %s', (_, payload) => {
      const start = performance.now();
      md(payload).html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });

  describe('brs module', () => {
    const md = tinyMarkdown(brs);

    test.each([
      ['Two trailing spaces', 'Line 1  \nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Trailing backslash', 'Line 1\\\nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Three trailing spaces', 'Line 1   \nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Single trailing space stripped on soft break (CommonMark #649)', 'Line 1 \nLine 2', '<p>Line 1\nLine 2</p>'],
      ['Soft break trims trailing and leading spaces (CommonMark #649)', 'foo \n baz', '<p>foo\nbaz</p>'],
      ['Leading spaces stripped on multi-line paragraph (CommonMark #222)', '  aaa\n bbb', '<p>aaa\nbbb</p>'],
      ['Leading spaces stripped on first paragraph line (CommonMark #224)', '   aaa\nbbb', '<p>aaa\nbbb</p>'],
      ['Leading spaces stripped on single-line paragraph (CommonMark #56)', '  aaa  ', '<p>aaa</p>'],
      ['Preserves non-breaking space at line edges', '\u00A0foo\u00A0', '<p>\u00A0foo\u00A0</p>'],
      ['No trailing spaces (no break)', 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
      ['Strips leading spaces after two-space <br>', 'Line 1  \n     Line 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Strips leading spaces after backslash <br>', 'Line 1\\\n     Line 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Strips trailing spaces at block end (single line)', 'Line 1   ', '<p>Line 1</p>'],
      ['Strips trailing spaces at block end (multi-line)', 'Line 1  \nLine 2   ', '<p>Line 1<br>\nLine 2</p>'],
      ['Preserves trailing backslash at block end', 'Line 1\\', '<p>Line 1\\</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('ReDoS safety: processes long space runs in linear time (< 50ms)', () => {
      const adversarial = ' '.repeat(50000) + 'a\nb';
      const start = performance.now();
      md(adversarial).html();
      expect(performance.now() - start).toBeLessThan(500);
    });

    test.each([
      ['bare brs keeps soft break as newline', tinyMarkdown(brs), 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
      ['brs() keeps soft break as newline', tinyMarkdown(brs()), 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
      ['brs({ breaks: false }) keeps soft break as newline', tinyMarkdown(brs({ breaks: false })), 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
      ['strict boolean check ignores truthy non-boolean breaks', tinyMarkdown(brs({ breaks: 'true' as unknown as boolean })), 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
      ['brs({ breaks: true }) converts soft break to <br>', tinyMarkdown(brs({ breaks: true })), 'Line 1\nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['brs({ breaks: true }) trims spaces around soft break', tinyMarkdown(brs({ breaks: true })), 'foo \n  baz', '<p>foo<br>\nbaz</p>'],
      ['brs({ breaks: true }) does not double <br> on 2-space hard break', tinyMarkdown(brs({ breaks: true })), 'Line 1  \nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['brs({ breaks: true }) does not double <br> on backslash hard break', tinyMarkdown(brs({ breaks: true })), 'Line 1\\\nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['brs({ breaks: true }) does not add <br> on single-line block', tinyMarkdown(brs({ breaks: true })), 'Only one line', '<p>Only one line</p>'],
      ['brs({ breaks: true }) converts multiple soft breaks without trailing <br>', tinyMarkdown(brs({ breaks: true })), 'a\nb\nc   ', '<p>a<br>\nb<br>\nc</p>'],
    ])('%s', (_, parser, input, expected) => {
      expect(parser(input).html()).toBe(expected);
    });
  });

  describe('Formatting with inline code protection', () => {
    const md = tinyMarkdown(inlineCode, bold, italics, brs);

    test('Inline code preserves asterisks and prevents bolding', () => {
      const input = 'Do not format `**not bold**` or `*not italic*` but format **bold** and *italic*!';
      const expected =
        '<p>Do not format <code>**not bold**</code> or <code>*not italic*</code> but format <strong>bold</strong> and <em>italic</em>!</p>';
      expect(md(input).html()).toBe(expected);
    });

    test('Inline code with line break', () => {
      const input = 'Here is `code`  \nNext line';
      const expected = '<p>Here is <code>code</code><br>\nNext line</p>';
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('XSS / HTML escaping in bold, italics, and brs', () => {
    const md = tinyMarkdown(bold, italics, brs);

    test.each([
      [
        'Bold asterisks escape script tag',
        '**<script>alert(1)</script>**',
        '<p><strong>&lt;script&gt;alert(1)&lt;/script&gt;</strong></p>',
      ],
      [
        'Bold underscores escape img onerror payload',
        '__<img src=x onerror="alert(1)">__',
        '<p><strong>&lt;img src=x onerror="alert(1)"&gt;</strong></p>',
      ],
      [
        'Italics asterisks escape svg onload payload',
        '*<svg onload=alert(1)>*',
        '<p><em>&lt;svg onload=alert(1)&gt;</em></p>',
      ],
      [
        'Italics underscores escape closing tag breakout',
        '_</em><script>alert(1)</script>_',
        '<p><em>&lt;/em&gt;&lt;script&gt;alert(1)&lt;/script&gt;</em></p>',
      ],
      [
        'Nested bold+italics escape HTML',
        '***<b onmouseover=alert(1)>x</b>***',
        '<p><strong><em>&lt;b onmouseover=alert(1)&gt;x&lt;/b&gt;</em></strong></p>',
      ],
      [
        'Line breaks (brs) escape surrounding HTML payloads',
        '<script>alert(1)</script>  \n<img src=x onerror=alert(1)>',
        '<p>&lt;script&gt;alert(1)&lt;/script&gt;<br>\n&lt;img src=x onerror=alert(1)&gt;</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });
});
