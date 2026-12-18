import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { typography } from '../typography';
import { bold } from '../bold';
import { italics } from '../italics';
import { links } from '../links';
import { images } from '../images';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { headings } from '../headings';
import { hr } from '../hr';
import { htmlWhitelist } from '../htmlWhitelist';

describe('typography module', () => {
  describe('Dashes, symbols, dot runs, and punctuation collapsing', () => {
    const md = tinyMarkdown(typography);

    test.each([
      ['Em-dash from triple hyphen', 'wait --- what', '<p>wait \u2014 what</p>'],
      ['Em-dash without spaces', 'one---two', '<p>one\u2014two</p>'],
      ['En-dash from double hyphen', 'pages 10--20', '<p>pages 10\u201320</p>'],
      ['En-dash with spaces', 'a -- b', '<p>a \u2013 b</p>'],
      ['Em-dash and en-dash together', 'one --- two -- three', '<p>one \u2014 two \u2013 three</p>'],
      ['Single hyphen unchanged', 'well-known', '<p>well-known</p>'],
      ['Ellipsis from triple dots', 'Wait... really?', '<p>Wait\u2026 really?</p>'],
      ['Multiple ellipses', 'One... two...', '<p>One\u2026 two\u2026</p>'],
      ['Two dots normalize to ellipsis', 'a..b', '<p>a\u2026b</p>'],
      ['Dot-run normalization (markdown-it demo)', 'test.. test... test..... test?..... test!....', '<p>test\u2026 test\u2026 test\u2026 test?.. test!..</p>'],
      ['Single dot unchanged', 'a.b', '<p>a.b</p>'],
      ['Typographic symbols (markdown-it demo)', '(c) (C) (r) (R) (tm) (TM) +-', '<p>\u00A9 \u00A9 \u00AE \u00AE \u2122 \u2122 \u00B1</p>'],
      ['Mixed-case (Tm) converts to trademark', 'Brand(Tm)', '<p>Brand\u2122</p>'],
      ['Repeated punctuation collapsing (markdown-it demo)', '!!!!!! ???? ,,', '<p>!!! ??? ,</p>'],
      ['Three bangs and three questions stay unchanged', '!!! ??? ,', '<p>!!! ??? ,</p>'],
      ['Mixed ?!?! is not collapsed', 'Wait?!?!', '<p>Wait?!?!</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Smart double quotes', () => {
    const md = tinyMarkdown(typography);

    test.each([
      ['Basic double quotes', '"Hello world"', '<p>\u201CHello world\u201D</p>'],
      ['Double quotes in sentence', 'She said "hello" today.', '<p>She said \u201Chello\u201D today.</p>'],
      ['Multiple double-quoted phrases', '"One" and "two"', '<p>\u201COne\u201D and \u201Ctwo\u201D</p>'],
      ['Double quotes inside parens/brackets', '("a") ["b"] {"c"}', '<p>(\u201Ca\u201D) [\u201Cb\u201D] {\u201Cc\u201D}</p>'],
      ['Double quotes after em-dash', '---"quoted"---', '<p>\u2014\u201Cquoted\u201D\u2014</p>'],
      ['Double quotes after en-dash', '--"quoted"--', '<p>\u2013\u201Cquoted\u201D\u2013</p>'],
      ['Empty double quotes', '""', '<p>\u201C\u201D</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Smart single quotes and apostrophes', () => {
    const md = tinyMarkdown(typography);

    test.each([
      ['Basic single quotes', "'Hello'", '<p>\u2018Hello\u2019</p>'],
      ['Single quotes in sentence', "He said 'hi' there.", '<p>He said \u2018hi\u2019 there.</p>'],
      ["Contraction don't", "don't stop", '<p>don\u2019t stop</p>'],
      ['Multiple contractions', "it's what they're doing, we've seen rock'n'roll", '<p>it\u2019s what they\u2019re doing, we\u2019ve seen rock\u2019n\u2019roll</p>'],
      ['Trailing possessive apostrophe', "the dogs' bowls", '<p>the dogs\u2019 bowls</p>'],
      ['Decade abbreviation at start', "'90s music", '<p>\u201990s music</p>'],
      ['Decade abbreviation mid-sentence', "in the '80s and '00s", '<p>in the \u201980s and \u201900s</p>'],
      ['Decade abbreviation inside double quotes', `She said "'90s rock"`, '<p>She said \u201C\u201990s rock\u201D</p>'],
      ['Short year abbreviation', "class of '99", '<p>class of \u201999</p>'],
      ['Single-quoted 4-digit year', "'2026'", '<p>\u20182026\u2019</p>'],
      ['Nested single inside double quotes', `"'nested'"`, '<p>\u201C\u2018nested\u2019\u201D</p>'],
      ['Nested double inside single quotes', `'"nested"'`, '<p>\u2018\u201Cnested\u201D\u2019</p>'],
      ['Contraction inside double quotes', `She said "don't go!"`, '<p>She said \u201Cdon\u2019t go!\u201D</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Block-level Setext H2 and horizontal rule compatibility', () => {
    const md = tinyMarkdown(headings, hr, typography);

    test.each([
      ['Setext H2 with ---', 'Heading\n---', '<h2>Heading</h2>'],
      ['Setext H2 with typography in title', `Don't "stop"\n---`, '<h2>Don\u2019t \u201Cstop\u201D</h2>'],
      ['Horizontal rule ---', 'Above\n\n---\n\nBelow', '<p>Above</p>\n<hr>\n<p>Below</p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('HTML tag, attribute, and inline formatting isolation', () => {
    const md = tinyMarkdown(bold, italics, links, images, htmlWhitelist(), typography);

    test.each([
      [
        'Link href and title attributes untouched while link text is typographized',
        `[don't -- test](https://example.com/a--b "don't -- test")`,
        `<p><a href="https://example.com/a--b" title="don't -- test">don\u2019t \u2013 test</a></p>`,
      ],
      [
        'Image src, alt, and title attributes untouched',
        `![don't -- alt](https://example.com/img--1.png "don't --- title")`,
        `<p><img src="https://example.com/img--1.png" alt="don't -- alt" title="don't --- title" /></p>`,
      ],
      [
        'Quotes inside bold tags',
        '**"hello"**',
        '<p><strong>\u201Chello\u201D</strong></p>',
      ],
      [
        'Quotes wrapping bold tags',
        '"**hello**"',
        '<p>\u201C<strong>hello</strong>\u201D</p>',
      ],
      [
        'Quotes wrapping link',
        '"[hello](https://example.com)"',
        '<p>\u201C<a href="https://example.com">hello</a>\u201D</p>',
      ],
      [
        'Whitelisted HTML tag attributes untouched (including symbols and dots)',
        '<a href="https://example.com/a..b" title="(c) +- ......">don\'t -- (c)</a>',
        '<p><a href="https://example.com/a..b" title="(c) +- ......">don\u2019t \u2013 \u00A9</a></p>',
      ],
      [
        'Bare URL dashes and dots preserved',
        'Visit https://example.com/a--b---c..d today.',
        '<p>Visit https://example.com/a--b---c..d today.</p>',
      ],
      [
        'Quoted bare URL gets smart quotes while URL dashes stay intact',
        '"https://example.com/a--b"',
        '<p>\u201Chttps://example.com/a--b\u201D</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Inline code, fenced code block, and backslash escape isolation', () => {
    const md = tinyMarkdown(codeBlocks, inlineCode, typography);

    test.each([
      [
        'Inline code preserves straight quotes, dashes, symbols, dots, and punctuation',
        `Run \`don't -- test --- ... (c) (r) (tm) +- ...... !!!!!! ???? ,, "hi"\` now --- please.`,
        `<p>Run <code>don't -- test --- ... (c) (r) (tm) +- ...... !!!!!! ???? ,, "hi"</code> now \u2014 please.</p>`,
      ],
      [
        'Quotes wrapping inline code become smart quotes',
        '`code` and "`code`"',
        '<p><code>code</code> and \u201C<code>code</code>\u201D</p>',
      ],
      [
        'Fenced code block untouched',
        '```js\nconst s = "don\'t -- (c) +- ..... !!!!!!";\n```',
        '<pre><code class="language-js">const s = "don\'t -- (c) +- ..... !!!!!!";\n</code></pre>',
      ],
      ['escaped single hyphen followed by space', '\\- hello', '<p>- hello</p>'],
      ['escaped single hyphen inside word', 'foo\\-bar', '<p>foo-bar</p>'],
      ['escaped triple dash', '\\---', '<p>---</p>'],
      ['escaped parenthesized symbols', '\\(c) \\(r) \\(tm)', '<p>(c) (r) (tm)</p>'],
      ['escaped plus-minus', '\\+- and +\\-', '<p>+- and +-</p>'],
      ['escaped dot runs', '\\.. and \\... and \\.....', '<p>.. and ... and .....</p>'],
      ['escaped repeated punctuation', '\\!!!!!! \\???? \\,,', '<p>!!!!!! ???? ,,</p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('XSS / HTML escaping safety & ReDoS (< 500ms budget)', () => {
    const md = tinyMarkdown(typography);

    test.each([
      [
        'Escaped script tag stays escaped',
        '<script>alert("hi")</script>',
        '<p>&lt;script&gt;alert(\u201Chi\u201D)&lt;/script&gt;</p>',
      ],
      [
        'Escaped img onerror payload stays escaped',
        `<img src=x onerror="alert('xss')">`,
        '<p>&lt;img src=x onerror=\u201Dalert(\u2018xss\u2019)\u201D&gt;</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['50k dots', '.'.repeat(50_000)],
      ['50k bangs and questions', '!'.repeat(25_000) + '?'.repeat(25_000)],
      ['50k commas', ','.repeat(50_000)],
      ['20k symbol tokens', '(c)(r)(tm)+-'.repeat(5_000)],
    ])('linear-time performance on %s', (_, payload) => {
      const start = performance.now();
      md(payload).html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });
});
