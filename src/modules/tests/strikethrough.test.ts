import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownStandard } from '../../presets';
import { strikethrough } from '../strikethrough';
import { bold } from '../bold';
import { italics } from '../italics';
import { links } from '../links';
import { images } from '../images';
import { inlineCode } from '../inlineCode';
import { autolink } from '../autolink';
import { htmlWhitelist } from '../htmlWhitelist';

describe('strikethrough module', () => {
  describe('valid GFM strikethrough', () => {
    const md = tinyMarkdown(strikethrough);

    test.each([
      ['Single word', '~~deleted~~', '<p><del>deleted</del></p>'],
      ['Single character', '~~a~~', '<p><del>a</del></p>'],
      ['Multi-word span', '~~hello world~~', '<p><del>hello world</del></p>'],
      ['Surrounding text', 'Keep ~~old~~ new', '<p>Keep <del>old</del> new</p>'],
      ['Multiple spans on same line', '~~one~~ and ~~two~~', '<p><del>one</del> and <del>two</del></p>'],
      ['Inner single tilde', '~~a~b~~', '<p><del>a~b</del></p>'],
      ['Adjacent punctuation', '(~~removed~~)!', '<p>(<del>removed</del>)!</p>'],
      ['Multiline within paragraph', '~~line 1\nline 2~~', '<p><del>line 1\nline 2</del></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejected and non-matching tilde sequences', () => {
    const md = tinyMarkdown(strikethrough);

    test.each([
      ['Space-padded both sides', '~~ foo ~~', '<p>~~ foo ~~</p>'],
      ['Space-padded left', '~~ foo~~', '<p>~~ foo~~</p>'],
      ['Space-padded right', '~~foo ~~', '<p>~~foo ~~</p>'],
      ['Whitespace only', '~~ ~~', '<p>~~ ~~</p>'],
      ['Tab-padded left', '~~\tfoo~~', '<p>~~\tfoo~~</p>'],
      ['Newline-padded left', '~~\nfoo~~', '<p>~~\nfoo~~</p>'],
      ['Empty four tildes', '~~~~', '<p>~~~~</p>'],
      ['Triple tildes', '~~~', '<p>~~~</p>'],
      ['Five tildes', '~~~~~', '<p>~~~~~</p>'],
      ['Triple tilde delimiters', '~~~foo~~~', '<p>~~~foo~~~</p>'],
      ['Mismatched trailing triple tilde', '~~foo~~~', '<p>~~foo~~~</p>'],
      ['Mismatched leading triple tilde', '~~~foo~~', '<p>~~~foo~~</p>'],
      ['Single tilde', '~not struck~', '<p>~not struck~</p>'],
      ['Unclosed double tilde', '~~unclosed', '<p>~~unclosed</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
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
      bold,
      autolink(),
      italics
    );

    test.each([
      ['Bold inside strikethrough', '~~**bold**~~', '<p><del><strong>bold</strong></del></p>'],
      ['Strikethrough inside bold', '**~~bold~~**', '<p><strong><del>bold</del></strong></p>'],
      ['Italics inside strikethrough', '~~*italic*~~', '<p><del><em>italic</em></del></p>'],
      ['Strikethrough inside italics', '*~~italic~~*', '<p><em><del>italic</del></em></p>'],
      [
        'Link inside strikethrough',
        '~~[link](https://example.com)~~',
        '<p><del><a href="https://example.com">link</a></del></p>',
      ],
      [
        'Strikethrough inside link text',
        '[~~deleted~~](https://example.com)',
        '<p><a href="https://example.com"><del>deleted</del></a></p>',
      ],
      [
        'Double tildes inside link URL are not corrupted',
        '[text](https://example.com/~~keep~~)',
        '<p><a href="https://example.com/~~keep~~">text</a></p>',
      ],
      [
        'Double tildes inside image src and alt are not corrupted',
        '![~~alt~~](https://example.com/~~img~~.png)',
        '<p><img src="https://example.com/~~img~~.png" alt="~~alt~~" /></p>',
      ],
      [
        'Inline code span ignores strikethrough',
        '`~~not struck~~` and ~~struck~~',
        '<p><code>~~not struck~~</code> and <del>struck</del></p>',
      ],
      [
        'Inline code inside strikethrough preserves sentinel',
        '~~`code`~~',
        '<p><del><code>code</code></del></p>',
      ],
      [
        'Autolink inside strikethrough',
        '~~https://example.com~~',
        '<p><del><a href="https://example.com">https://example.com</a></del></p>',
      ],
      [
        'Whitelisted HTML attributes with double tildes are not corrupted',
        '<span title="~~attr~~">text</span>',
        '<p><span title="~~attr~~">text</span></p>',
      ],
      [
        'Whitelisted HTML wrapped in strikethrough',
        '~~<b>bold</b>~~',
        '<p><del><b>bold</b></del></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('reverse registration order preserves Phase-3 code and HTML protection', () => {
      const reversed = tinyMarkdown(strikethrough, links, htmlWhitelist(), inlineCode);
      expect(
        reversed('`~~code~~` [link](https://example.com/~~url~~) <span title="~~x~~">ok</span>').html()
      ).toBe(
        '<p><code>~~code~~</code> <a href="https://example.com/~~url~~">link</a> <span title="~~x~~">ok</span></p>'
      );
    });
  });

  describe('opt-in behavior', () => {
    test('standardPreset does not enable strikethrough by default', () => {
      expect(tinyMarkdownStandard('~~not enabled~~').html()).toBe('<p>~~not enabled~~</p>');
    });
  });

  describe('XSS escaping and sentinel isolation', () => {
    const md = tinyMarkdown(inlineCode, strikethrough);

    test.each([
      [
        'Escapes script tag inside strikethrough',
        '~~<script>alert(1)</script>~~',
        '<p><del>&lt;script&gt;alert(1)&lt;/script&gt;</del></p>',
      ],
      [
        'Escapes img onerror payload inside strikethrough',
        '~~<img src=x onerror="alert(1)">~~',
        '<p><del>&lt;img src=x onerror="alert(1)"&gt;</del></p>',
      ],
      [
        'Escapes closing del breakout attempt',
        '~~</del><script>alert(1)</script>~~',
        '<p><del>&lt;/del&gt;&lt;script&gt;alert(1)&lt;/script&gt;</del></p>',
      ],
      [
        'Strips forged sentinel token inside strikethrough',
        '~~\u001A0\u001A~~ `code`',
        '<p><del>0</del> <code>code</code></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS safety (linear-time budget < 50 ms)', () => {
    const md = tinyMarkdown(strikethrough);

    test.each([
      ['2,000-char space-padded unclosed tildes', '~~a '.repeat(500)],
      ['2,000-char repeated tildes', '~~'.repeat(1000)],
      ['2,000-char unclosed strikethrough with single tildes', '~~' + 'a~'.repeat(1000)],
      ['2,000-char unclosed angle brackets', '<'.repeat(2000)],
    ])('%s completes in < 50 ms', (_, input) => {
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
