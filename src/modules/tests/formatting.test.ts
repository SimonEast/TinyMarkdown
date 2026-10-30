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
      ['Underscore with punctuation', '(_parenthesized_)', '<p>(<em>parenthesized</em>)</p>'],
      ['Underscore followed by punctuation', '_hello_!', '<p><em>hello</em>!</p>'],
      ['Asterisks allow intraword emphasis', 'foo*bar*baz', '<p>foo<em>bar</em>baz</p>'],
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
  });

  describe('brs module', () => {
    const md = tinyMarkdown(brs);

    test.each([
      ['Two trailing spaces', 'Line 1  \nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Trailing backslash', 'Line 1\\\nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Three trailing spaces', 'Line 1   \nLine 2', '<p>Line 1<br>\nLine 2</p>'],
      ['Single trailing space (no break)', 'Line 1 \nLine 2', '<p>Line 1 \nLine 2</p>'],
      ['No trailing spaces (no break)', 'Line 1\nLine 2', '<p>Line 1\nLine 2</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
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
});
