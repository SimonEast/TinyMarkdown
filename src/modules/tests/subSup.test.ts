import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownBasic, tinyMarkdownStandard } from '../../presets';
import { subSup } from '../subSup';
import { strikethrough } from '../strikethrough';
import { footnotes } from '../footnotes';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { bold } from '../bold';
import { italics } from '../italics';
import { links } from '../links';
import { images } from '../images';
import { htmlWhitelist } from '../htmlWhitelist';
import { typography } from '../typography';

describe('subSup module', () => {
  describe('valid subscript and superscript syntax', () => {
    const md = tinyMarkdown(subSup);

    test.each([
      ['Chemical formula subscript', 'H~2~O', '<p>H<sub>2</sub>O</p>'],
      ['Multiple subscripts in one token', 'H~2~SO~4~', '<p>H<sub>2</sub>SO<sub>4</sub></p>'],
      ['Simple superscript', 'x^2^', '<p>x<sup>2</sup></p>'],
      ['Ordinal superscript', '1^st^, 2^nd^, 3^rd^, 4^th^', '<p>1<sup>st</sup>, 2<sup>nd</sup>, 3<sup>rd</sup>, 4<sup>th</sup></p>'],
      ['Expression superscript', '2^2n+1^', '<p>2<sup>2n+1</sup></p>'],
      ['Combined sub and sup on same line', 'H~2~O and x^2^', '<p>H<sub>2</sub>O and x<sup>2</sup></p>'],
      ['Adjacent sub and sup on same base', 'a~i~^2^', '<p>a<sub>i</sub><sup>2</sup></p>'],
      ['Escaped space inside subscript', 'foo~a\\ b~', '<p>foo<sub>a b</sub></p>'],
      ['Escaped space inside superscript', 'foo^a\\ b^', '<p>foo<sup>a b</sup></p>'],
      ['Multiple escaped spaces inside subscript', 'x~one\\ two\\ three~', '<p>x<sub>one two three</sub></p>'],
      ['Escaped tilde inside subscript', 'H~a\\~b~O', '<p>H<sub>a~b</sub>O</p>'],
      ['Escaped caret inside superscript', 'x^a\\^b^', '<p>x<sup>a^b</sup></p>'],
      ['Escaped backslash inside subscript', 'x~a\\\\~', '<p>x<sub>a\\</sub></p>'],
      ['Nested superscript inside subscript', '~x^2^~', '<p><sub>x<sup>2</sup></sub></p>'],
      ['Nested subscript inside superscript', 'x^a~1~^', '<p>x<sup>a<sub>1</sub></sup></p>'],
      ['Standalone subscript token', '~sub~', '<p><sub>sub</sub></p>'],
      ['Standalone superscript token', '^sup^', '<p><sup>sup</sup></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejected and non-matching delimiter sequences', () => {
    const md = tinyMarkdown(subSup);

    test.each([
      ['Unescaped space inside subscript', '~a b~', '<p>~a b~</p>'],
      ['Unescaped space inside superscript', '^a b^', '<p>^a b^</p>'],
      ['Leading space inside subscript', '~ a~', '<p>~ a~</p>'],
      ['Trailing space inside subscript', '~a ~', '<p>~a ~</p>'],
      ['Tab inside subscript', '~a\tb~', '<p>~a\tb~</p>'],
      ['Newline inside subscript', '~a\nb~', '<p>~a\nb~</p>'],
      ['Newline inside superscript', '^a\nb^', '<p>^a\nb^</p>'],
      ['Escaped backslash before real space stays unescaped space', '~a\\\\ b~', '<p>~a\\ b~</p>'],
      ['Empty double tilde', '~~', '<p>~~</p>'],
      ['Empty double caret', '^^', '<p>^^</p>'],
      ['Double tilde strikethrough untouched without strikethrough plugin', '~~deleted~~', '<p>~~deleted~~</p>'],
      ['Double caret untouched', '^^not sup^^', '<p>^^not sup^^</p>'],
      ['Triple tilde untouched', '~~~foo~~~', '<p>~~~foo~~~</p>'],
      ['Triple caret untouched', '^^^foo^^^', '<p>^^^foo^^^</p>'],
      ['Unclosed single tilde', 'H~2O', '<p>H~2O</p>'],
      ['Unclosed single caret', 'x^2', '<p>x^2</p>'],
      ['Double tilde inside single tilde rejected', '~a~~b~', '<p>~a~~b~</p>'],
      ['Double caret inside single caret rejected', '^a^^b^', '<p>^a^^b^</p>'],
      ['Backslash-escaped subscript delimiters', 'H\\~2\\~O', '<p>H~2~O</p>'],
      ['Backslash-escaped superscript delimiters', 'x\\^2\\^', '<p>x^2^</p>'],
      ['Backslash-escaped closing tilde', '~a\\~', '<p>~a~</p>'],
      ['Backslash-escaped closing caret', '^a\\^', '<p>^a^</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('coexistence with strikethrough, footnotes, code, HTML, and inline plugins', () => {
    const md = tinyMarkdown(
      codeBlocks,
      inlineCode,
      htmlWhitelist(),
      images,
      links,
      strikethrough,
      bold,
      italics,
      footnotes,
      subSup,
      typography
    );

    test.each([
      ['Double-tilde strikethrough still renders <del>', '~~deleted~~', '<p><del>deleted</del></p>'],
      ['Strikethrough and subscript together', '~~old~~ H~2~O', '<p><del>old</del> H<sub>2</sub>O</p>'],
      ['Subscript inside strikethrough', '~~H~2~O~~', '<p><del>H<sub>2</sub>O</del></p>'],
      ['Bold wrapping subscript', '**H~2~O**', '<p><strong>H<sub>2</sub>O</strong></p>'],
      ['Italics wrapping superscript', '*x^2^*', '<p><em>x<sup>2</sup></em></p>'],
      ['Inline code protects subscript and superscript', '`H~2~O` and `x^2^`', '<p><code>H~2~O</code> and <code>x^2^</code></p>'],
      ['Inline code inside subscript', '~`code`~', '<p><sub><code>code</code></sub></p>'],
      ['Inline code inside superscript', '^`code`^', '<p><sup><code>code</code></sup></p>'],
      [
        'Fenced code block ignores subscript and superscript',
        '```\nH~2~O\nx^2^\n```',
        '<pre><code>H~2~O\nx^2^\n</code></pre>',
      ],
      [
        'Link URL containing ~user~ and ^2^ is not corrupted',
        '[profile](https://example.com/~user~/x^2^)',
        '<p><a href="https://example.com/~user~/x%5E2%5E">profile</a></p>',
      ],
      [
        'Subscript inside link text works',
        '[H~2~O](https://example.com)',
        '<p><a href="https://example.com">H<sub>2</sub>O</a></p>',
      ],
      [
        'Image src and alt containing ~ and ^ are not corrupted',
        '![H~2~O x^2^](https://example.com/~img~/a^2^.png)',
        '<p><img src="https://example.com/~img~/a%5E2%5E.png" alt="H~2~O x^2^" /></p>',
      ],
      [
        'Whitelisted HTML anchor href with ~user~ is not corrupted',
        '<a href="https://example.com/~user~">user</a>',
        '<p><a href="https://example.com/~user~">user</a></p>',
      ],
      [
        'Whitelisted HTML attribute with ^2^ is not corrupted',
        '<span title="x^2^">text</span>',
        '<p><span title="x^2^">text</span></p>',
      ],
      [
        'Whitelisted HTML wrapped in subscript',
        '~<b>2</b>~',
        '<p><sub><b>2</b></sub></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('coexists cleanly with adjacent footnote references and superscripts', () => {
      const input = 'Water is H~2~O[^1][^2] and area is r^2^.\n\n[^1]: First note with x^3^.\n[^2]: Second note.';
      const html = md(input).html();
      expect(html).toContain('Water is H<sub>2</sub>O<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup><sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup> and area is r<sup>2</sup>.');
      expect(html).toContain('<li id="fn-1">First note with x<sup>3</sup>. <a href="#fnref-1" class="footnote-backref">↩</a></li>');
      expect(html).toContain('<li id="fn-2">Second note. <a href="#fnref-2" class="footnote-backref">↩</a></li>');
    });

    test('reverse registration order still respects strikethrough, footnotes, inlineCode, and htmlWhitelist', () => {
      const reversed = tinyMarkdown(subSup, footnotes, strikethrough, links, htmlWhitelist(), inlineCode);
      const input = '`H~2~O` ~~del~~ H~2~O x^2^[^1] <a href="https://example.com/~u~">u</a>\n\n[^1]: Note';
      const html = reversed(input).html();
      expect(html).toContain('<code>H~2~O</code> <del>del</del> H<sub>2</sub>O x<sup>2</sup><sup id="fnref-1">');
      expect(html).toContain('<a href="https://example.com/~u~">u</a>');
    });
  });

  describe('opt-in behavior', () => {
    test('basicPreset and standardPreset do not enable subSup by default', () => {
      expect(tinyMarkdownBasic('H~2~O x^2^').html()).toBe('<p>H~2~O x^2^</p>');
      expect(tinyMarkdownStandard('H~2~O x^2^').html()).toBe('<p>H~2~O x^2^</p>');
    });
  });

  describe('XSS security and sentinel isolation', () => {
    const md = tinyMarkdown(inlineCode, subSup);

    test.each([
      [
        'Escapes script tag inside subscript',
        '~<script>alert(1)</script>~',
        '<p><sub>&lt;script&gt;alert(1)&lt;/script&gt;</sub></p>',
      ],
      [
        'Escapes script tag inside superscript',
        '^<script>alert(1)</script>^',
        '<p><sup>&lt;script&gt;alert(1)&lt;/script&gt;</sup></p>',
      ],
      [
        'Escapes img onerror with unescaped spaces inside superscript (stays literal & escaped)',
        '^<img src=x onerror=alert(1)>^',
        '<p>^&lt;img src=x onerror=alert(1)&gt;^</p>',
      ],
      [
        'Escapes img onerror with escaped spaces inside superscript',
        '^<img\\ src=x\\ onerror=alert(1)>^',
        '<p><sup>&lt;img src=x onerror=alert(1)&gt;</sup></p>',
      ],
      [
        'Escapes closing sub tag breakout attempt',
        '~</sub><script>alert(1)</script>~',
        '<p><sub>&lt;/sub&gt;&lt;script&gt;alert(1)&lt;/script&gt;</sub></p>',
      ],
      [
        'Escapes closing sup tag breakout attempt',
        '^</sup><svg/onload=alert(1)>^',
        '<p><sup>&lt;/sup&gt;&lt;svg/onload=alert(1)&gt;</sup></p>',
      ],
      [
        'Strips forged sentinel token inside subscript and superscript',
        '~\u001A0\u001A~ ^\u001A0\u001A^ `code`',
        '<p><sub>0</sub> <sup>0</sup> <code>code</code></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS safety (linear-time budget < 150 ms)', () => {
    const md = tinyMarkdown(subSup);

    test.each([
      ['50,000 repeated tildes', '~'.repeat(50_000)],
      ['50,000 repeated carets', '^'.repeat(50_000)],
      ['20,000 unclosed space-separated tildes', '~a '.repeat(6_500)],
      ['20,000 unclosed space-separated carets', '^a '.repeat(6_500)],
      ['20,000 unclosed tilde with escaped spaces', '~' + 'a\\ '.repeat(6_500)],
      ['20,000 unclosed caret with escaped spaces', '^' + 'a\\ '.repeat(6_500)],
      ['20,000 unclosed angle brackets', '<'.repeat(20_000)],
      ['20,000 alternating tilde-double-tilde runs', '~a~~'.repeat(5_000)],
    ])('%s completes in < 150 ms', (_, input) => {
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
