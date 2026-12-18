import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownBasic, tinyMarkdownStandard } from '../../presets';
import { ins } from '../ins';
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

describe('ins module', () => {
  describe('valid inserted-text syntax', () => {
    const md = tinyMarkdown(ins);

    test.each([
      ['Single word', '++inserted++', '<p><ins>inserted</ins></p>'],
      ['Single character', '++a++', '<p><ins>a</ins></p>'],
      ['Multi-word span', '++inserted text++', '<p><ins>inserted text</ins></p>'],
      ['Surrounding text', 'Add ++new clause++ here', '<p>Add <ins>new clause</ins> here</p>'],
      ['Multiple spans on same line', '++one++ and ++two++', '<p><ins>one</ins> and <ins>two</ins></p>'],
      ['Inner single plus', '++a+b++', '<p><ins>a+b</ins></p>'],
      ['Inner spaced single plus', '++1 + 2++', '<p><ins>1 + 2</ins></p>'],
      ['Adjacent punctuation', '(++inserted++)!', '<p>(<ins>inserted</ins>)!</p>'],
      ['Multiline within paragraph', '++line 1\nline 2++', '<p><ins>line 1\nline 2</ins></p>'],
      ['Unicode and emoji content', '++café ✨++', '<p><ins>café ✨</ins></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejected and non-matching plus sequences', () => {
    const md = tinyMarkdown(ins);

    test.each([
      ['Space-padded both sides', '++ text ++', '<p>++ text ++</p>'],
      ['Space-padded left', '++ a++', '<p>++ a++</p>'],
      ['Space-padded right', '++a ++', '<p>++a ++</p>'],
      ['Whitespace only', '++ ++', '<p>++ ++</p>'],
      ['Tab-padded left', '++\tfoo++', '<p>++\tfoo++</p>'],
      ['Tab-padded right', '++foo\t++', '<p>++foo\t++</p>'],
      ['Newline-padded left', '++\nfoo++', '<p>++\nfoo++</p>'],
      ['Newline-padded right', '++foo\n++', '<p>++foo\n++</p>'],
      ['Empty four pluses', '++++', '<p>++++</p>'],
      ['Triple plus', '+++', '<p>+++</p>'],
      ['Five pluses', '+++++', '<p>+++++</p>'],
      ['Triple plus delimiters', '+++foo+++', '<p>+++foo+++</p>'],
      ['Mismatched trailing triple plus', '++foo+++', '<p>++foo+++</p>'],
      ['Mismatched leading triple plus', '+++foo++', '<p>+++foo++</p>'],
      ['Single plus', '+not inserted+', '<p>+not inserted+</p>'],
      ['Unclosed double plus', '++unclosed', '<p>++unclosed</p>'],
      ['C++ and G++ prose stays literal', 'Compare C++ and G++ compilers', '<p>Compare C++ and G++ compilers</p>'],
      ['Increment operators stay literal', 'i++ + j++', '<p>i++ + j++</p>'],
      ['Paragraph break prevents cross-paragraph match', '++first\n\nsecond++', '<p>++first</p>\n<p>second++</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('escapes, inline code, and fenced code blocks', () => {
    const md = tinyMarkdown(codeBlocks, inlineCode, ins);

    test.each([
      ['Backslash-escaped opening delimiter', '\\++not ins++', '<p>++not ins++</p>'],
      ['Backslash-escaped closing delimiter', '++not ins\\++', '<p>++not ins++</p>'],
      ['Backslash-escaped inner plus', '++a \\++ b++', '<p><ins>a ++ b</ins></p>'],
      ['Double backslash before opening delimiter', '\\\\++inserted++', '<p>\\<ins>inserted</ins></p>'],
      [
        'Inline code span ignores ins',
        '`++not ins++` and ++inserted++',
        '<p><code>++not ins++</code> and <ins>inserted</ins></p>',
      ],
      ['Inline code inside ins preserves sentinel', '++`code`++', '<p><ins><code>code</code></ins></p>'],
      [
        'Fenced code block ignores ins',
        '```\n++not ins++\n```',
        '<pre><code>++not ins++\n</code></pre>',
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
      ins,
      bold,
      autolink(),
      italics
    );

    test.each([
      ['Bold inside ins', '++**bold insert**++', '<p><ins><strong>bold insert</strong></ins></p>'],
      ['Ins inside bold', '**++bold insert++**', '<p><strong><ins>bold insert</ins></strong></p>'],
      ['Italics inside ins', '++*italic insert*++', '<p><ins><em>italic insert</em></ins></p>'],
      ['Ins inside italics', '*++italic insert++*', '<p><em><ins>italic insert</ins></em></p>'],
      ['Strikethrough + ins diff pair', '~~old~~ ++new++', '<p><del>old</del> <ins>new</ins></p>'],
      ['Mark inside ins', '++==highlighted==++', '<p><ins><mark>highlighted</mark></ins></p>'],
      [
        'Link inside ins',
        '++[link](https://example.com)++',
        '<p><ins><a href="https://example.com">link</a></ins></p>',
      ],
      [
        'Link with ++ in URL inside ins does not break tag',
        '++[link](https://example.com/?a++b)++',
        '<p><ins><a href="https://example.com/?a++b">link</a></ins></p>',
      ],
      [
        'Ins inside link text',
        '[++link++](https://example.com)',
        '<p><a href="https://example.com"><ins>link</ins></a></p>',
      ],
      [
        'Double plus inside link URL is not corrupted',
        '[text](https://example.com/++keep++)',
        '<p><a href="https://example.com/++keep++">text</a></p>',
      ],
      [
        'Double plus inside image src and alt is not corrupted',
        '![++alt++](https://example.com/++img++.png)',
        '<p><img src="https://example.com/++img++.png" alt="++alt++" /></p>',
      ],
      [
        'Autolink inside ins',
        '++https://example.com++',
        '<p><ins><a href="https://example.com">https://example.com</a></ins></p>',
      ],
      [
        'Whitelisted HTML attributes with double plus are not corrupted',
        '<span title="++attr++">text</span>',
        '<p><span title="++attr++">text</span></p>',
      ],
      [
        'Whitelisted HTML wrapped in ins',
        '++<b>bold</b>++',
        '<p><ins><b>bold</b></ins></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['emphasis before ins', tinyMarkdown(emphasis, ins)],
      ['ins before emphasis', tinyMarkdown(ins, emphasis)],
    ])('composes cleanly with CommonMark emphasis (%s)', (_, parser) => {
      expect(parser('++**bold insert**++').html()).toBe(
        '<p><ins><strong>bold insert</strong></ins></p>'
      );
      expect(parser('**++bold insert++**').html()).toBe(
        '<p><strong><ins>bold insert</ins></strong></p>'
      );
      expect(parser('++*italic*++').html()).toBe('<p><ins><em>italic</em></ins></p>');
      expect(parser('*++italic++*').html()).toBe('<p><em><ins>italic</ins></em></p>');
    });

    test('reverse registration order preserves Phase-3 code and HTML protection', () => {
      const reversed = tinyMarkdown(ins, strikethrough, links, htmlWhitelist(), inlineCode);
      expect(
        reversed(
          '`++code++` [link](https://example.com/++url++) <span title="++x++">ok</span> ~~++both++~~'
        ).html()
      ).toBe(
        '<p><code>++code++</code> <a href="https://example.com/++url++">link</a> <span title="++x++">ok</span> <del><ins>both</ins></del></p>'
      );
    });
  });

  describe('opt-in behavior', () => {
    test('basicPreset does not enable ins by default', () => {
      expect(tinyMarkdownBasic('++not enabled++').html()).toBe('<p>++not enabled++</p>');
    });

    test('standardPreset does not enable ins by default', () => {
      expect(tinyMarkdownStandard('++not enabled++').html()).toBe('<p>++not enabled++</p>');
    });
  });

  describe('XSS escaping and sentinel isolation', () => {
    const md = tinyMarkdown(inlineCode, links, ins);

    test.each([
      [
        'Escapes script tag inside ins',
        '++<script>alert(1)</script>++',
        '<p><ins>&lt;script&gt;alert(1)&lt;/script&gt;</ins></p>',
      ],
      [
        'Escapes img onerror payload inside ins',
        '++<img src=x onerror="alert(1)">++',
        '<p><ins>&lt;img src=x onerror="alert(1)"&gt;</ins></p>',
      ],
      [
        'Escapes closing ins breakout attempt',
        '++</ins><script>alert(1)</script>++',
        '<p><ins>&lt;/ins&gt;&lt;script&gt;alert(1)&lt;/script&gt;</ins></p>',
      ],
      [
        'Strips forged sentinel token inside ins',
        '++\u001A0\u001A++ `code`',
        '<p><ins>0</ins> <code>code</code></p>',
      ],
      [
        'Blocks javascript: link inside ins',
        '++[click](javascript:alert(1))++',
        '<p><ins>click</ins></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS safety (linear-time budget < 500 ms)', () => {
    const md = tinyMarkdown(ins);

    test.each([
      ['5,000-char space-padded unclosed pluses', '++a '.repeat(1250)],
      ['5,000-char repeated pluses', '++'.repeat(2500)],
      ['5,000-char unclosed ins with single plus', '++' + 'a+'.repeat(2500)],
      ['5,000-char unclosed angle brackets', '<'.repeat(5000)],
      ['5,000-char unclosed ins with tags and spaces', '++<a> '.repeat(850)],
    ])('%s completes in < 500 ms', (_, input) => {
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
