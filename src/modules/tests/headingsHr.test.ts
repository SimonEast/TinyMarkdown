import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { headings } from '../headings';
import { hr } from '../hr';
import { lists } from '../lists';
import { blockquotes } from '../blockquotes';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { tables } from '../tables';
import { bold } from '../bold';
import { italics } from '../italics';
import { links } from '../links';

describe('headings plugin', () => {
  const md = tinyMarkdown(headings);

  //---- Happy path ATX headings ----
  test.each([
    ['# Heading 1', '<h1>Heading 1</h1>'],
    ['## Heading 2', '<h2>Heading 2</h2>'],
    ['### Heading 3', '<h3>Heading 3</h3>'],
    ['#### Heading 4', '<h4>Heading 4</h4>'],
    ['##### Heading 5', '<h5>Heading 5</h5>'],
    ['###### Heading 6', '<h6>Heading 6</h6>'],
    // 0-3 leading spaces allowed (CommonMark §4.2)
    [' # Indented 1', '<h1>Indented 1</h1>'],
    ['  ## Indented 2', '<h2>Indented 2</h2>'],
    ['   ### Indented 3', '<h3>Indented 3</h3>'],
    // Closing hashes (with and without trailing whitespace)
    ['# Heading 1 #', '<h1>Heading 1</h1>'],
    ['## Heading 2 ##', '<h2>Heading 2</h2>'],
    ['### Heading 3 ##########', '<h3>Heading 3</h3>'],
    ['### foo ###  ', '<h3>foo</h3>'],
    ['## bar ##\t ', '<h2>bar</h2>'],
    // Heading with internal or non-closing hash
    ['### Heading with # inside ###', '<h3>Heading with # inside</h3>'],
    ['### foo#', '<h3>foo#</h3>'],
    ['### foo ### b', '<h3>foo ### b</h3>'],
    // Empty ATX headings
    ['#', '<h1></h1>'],
    ['# ', '<h1></h1>'],
    ['### ###', '<h3></h3>'],
    ['### ###   ', '<h3></h3>'],
    ['  ##  ', '<h2></h2>'],
  ])('parses valid heading: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Non-headings / edge cases ----
  test.each([
    ['#NoSpace', '<p>#NoSpace</p>'],
    ['####### SevenHashes', '<p>####### SevenHashes</p>'],
    ['    # FourSpaces', '<p>    # FourSpaces</p>'],
    ['\t# TabIndented', '<p>\t# TabIndented</p>'],
    ['Just a paragraph', '<p>Just a paragraph</p>'],
  ])('ignores non-headings: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('interleaved adjacent headings and paragraphs without blank lines', () => {
    const input = '# Heading 1\n## Heading 2\nParagraph text';
    expect(md(input).html()).toBe(
      '<h1>Heading 1</h1>\n<h2>Heading 2</h2>\n<p>Paragraph text</p>'
    );
  });

  test('heading preceding paragraph', () => {
    const input = '# Title\nBody text directly under';
    expect(md(input).html()).toBe(
      '<h1>Title</h1>\n<p>Body text directly under</p>'
    );
  });

  test('paragraph preceding heading', () => {
    const input = 'Intro text\n# Section Title';
    expect(md(input).html()).toBe(
      '<p>Intro text</p>\n<h1>Section Title</h1>'
    );
  });

  //---- Setext headings (underlined syntax) ----
  describe('Setext headings', () => {
    test.each([
      ['Single equals H1', 'Heading 1\n=', '<h1>Heading 1</h1>'],
      ['Multiple equals H1', 'Heading 1\n=======', '<h1>Heading 1</h1>'],
      ['Single hyphen H2', 'Heading 2\n-', '<h2>Heading 2</h2>'],
      ['Multiple hyphens H2', 'Heading 2\n-------', '<h2>Heading 2</h2>'],
      ['Underline with up to 3 leading spaces', 'Heading 1\n   ===', '<h1>Heading 1</h1>'],
      ['Underline with trailing whitespace', 'Heading 2\n---   \t', '<h2>Heading 2</h2>'],
      ['Multi-line text Setext heading', 'Line 1\nLine 2\n=====', '<h1>Line 1\nLine 2</h1>'],
      ['Multi-line Setext trims outer spaces/tabs and per-line leading spaces (#82)', '  Foo bar\n  baz\t\n====', '<h1>Foo bar\nbaz</h1>'],
      ['0-3 leading spaces on both text and underline (#84)', '   Foo\n   ---', '<h2>Foo</h2>'],
      ['4-space indented underline is rejected (#87)', 'Foo\n    ---', '<p>Foo\n    ---</p>'],
      ['Intro paragraph before Setext heading', 'Intro text\n\nHeading\n===', '<p>Intro text</p>\n<h1>Heading</h1>'],
      ['Setext heading before outro text', 'Heading\n===\nOutro text', '<h1>Heading</h1>\n<p>Outro text</p>'],
      ['Standalone === without preceding text', '===', '<p>===</p>'],
      ['Standalone --- without preceding text (headings only)', '---', '<p>---</p>'],
      ['Tab-indented underline is not a Setext heading', 'Heading\n\t===', '<p>Heading\n\t===</p>'],
    ])('parses setext heading: %s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('ReDoS safety: 5,000-line Setext & ATX input parses in linear time (< 50ms)', () => {
      const input = Array.from({ length: 2500 }, (_, i) => `Heading ${i}\n---`).join('\n');
      const start = performance.now();
      const html = md(input).html();
      expect(performance.now() - start).toBeLessThan(50);
      expect(html).toContain('<h2>Heading 0</h2>');
      expect(html).toContain('<h2>Heading 2499</h2>');
    });

    test('ReDoS safety: 5,000 repeated Setext underlines after list item parse in O(N) (< 50ms)', () => {
      const input = '- item\n' + '=\n'.repeat(5000);
      const start = performance.now();
      const html = md(input).html();
      expect(performance.now() - start).toBeLessThan(50);
      expect(html).toContain('- item\n=');
    });
  });
});

describe('hr plugin', () => {
  const md = tinyMarkdown(hr);

  test.each([
    ['---', '<hr>'],
    ['***', '<hr>'],
    ['___', '<hr>'],
    ['- - -', '<hr>'],
    ['* * *', '<hr>'],
    ['_ _ _', '<hr>'],
    [' ---', '<hr>'],
    ['  ***', '<hr>'],
    ['   ___', '<hr>'],
    ['  -  -  -  ', '<hr>'],
    ['-------------------', '<hr>'],
    ['*******************', '<hr>'],
    ['___________________', '<hr>'],
  ])('parses horizontal rule: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test.each([
    ['--', '<p>--</p>'],
    ['**', '<p>**</p>'],
    ['__', '<p>__</p>'],
    ['-*-', '<p>-*-</p>'],
    ['---text', '<p>---text</p>'],
    ['    ---', '<p>    ---</p>'],
    ['    ***', '<p>    ***</p>'],
    ['    ___', '<p>    ___</p>'],
    ['\t---', '<p>\t---</p>'],
  ])('ignores invalid horizontal rules: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('adjacent hr without blank lines', () => {
    const input = 'Paragraph before\n---\nParagraph after';
    expect(md(input).html()).toBe(
      '<p>Paragraph before</p>\n<hr>\n<p>Paragraph after</p>'
    );
  });
});

describe('headings and hr integration', () => {
  const md = tinyMarkdown(headings, hr, lists, bold, italics, links);

  test('supports inline formatting in headings', () => {
    const input = '# **Bold** and *Italic* [Link](https://example.com)';
    expect(md(input).html()).toBe(
      '<h1><strong>Bold</strong> and <em>Italic</em> <a href="https://example.com">Link</a></h1>'
    );
  });

  test('supports inline formatting in Setext headings', () => {
    const input = '**Bold** and *Italic* [Link](https://example.com)\n=================================================';
    expect(md(input).html()).toBe(
      '<h1><strong>Bold</strong> and <em>Italic</em> <a href="https://example.com">Link</a></h1>'
    );
  });

  test.each([
    ['Unordered hyphen list followed by ---', '- Foo\n---', '<ul>\n<li>Foo</li>\n</ul>\n<hr>'],
    ['Unordered asterisk list followed by ---', '* Foo\n---', '<ul>\n<li>Foo</li>\n</ul>\n<hr>'],
    ['Unordered plus list followed by ---', '+ Foo\n---', '<ul>\n<li>Foo</li>\n</ul>\n<hr>'],
    ['Ordered dot list followed by ---', '1. Foo\n---', '<ol>\n<li>Foo</li>\n</ol>\n<hr>'],
    ['Ordered paren list followed by ---', '1) Foo\n---', '<ol>\n<li>Foo</li>\n</ol>\n<hr>'],
    ['Unordered list followed by ===', '- Foo\n===', '<ul>\n<li>Foo</li>\n</ul>\n<p>===</p>'],
    ['Thematic break *** followed by ---', '***\n---', '<hr>\n<hr>'],
    ['Thematic break ___ followed by ---', '___\n---', '<hr>\n<hr>'],
    ['Thematic break --- followed by ---', '---\n---', '<hr>\n<hr>'],
    ['Leading thematic break followed by consecutive Setext headings (#96)', '---\nFoo\n---\nBar\n---\nBaz', '<hr>\n<h2>Foo</h2>\n<h2>Bar</h2>\n<p>Baz</p>'],
  ])('Setext underline interaction with preceding block: %s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('differentiates between Setext H2 and standalone horizontal rules', () => {
    const doc = [
      'Setext Heading Level 2',
      '----------------------',
      '',
      '---',
      '',
      'Paragraph text.',
    ].join('\n');

    expect(md(doc).html()).toBe(
      '<h2>Setext Heading Level 2</h2>\n<hr>\n<p>Paragraph text.</p>'
    );
  });

  test('full document with headings, paragraphs, and divider rules', () => {
    const doc = [
      '# Document Title',
      '',
      'First introduction paragraph.',
      '',
      '---',
      '',
      '## Subtitle',
      '',
      'Second paragraph.',
    ].join('\n');

    const res = md(doc);
    expect(res.html()).toBe(
      '<h1>Document Title</h1>\n<p>First introduction paragraph.</p>\n<hr>\n<h2>Subtitle</h2>\n<p>Second paragraph.</p>'
    );

    // Verify IR structure directly
    expect(res.ir).toEqual([
      ['h1', 'Document Title', undefined],
      ['p', 'First introduction paragraph.', undefined],
      ['hr', undefined, undefined],
      ['h2', 'Subtitle', undefined],
      ['p', 'Second paragraph.', undefined],
    ]);
  });
});

describe('headings and hr XSS / HTML escaping', () => {
  const md = tinyMarkdown(headings, hr);

  test.each([
    [
      'ATX heading escapes script tag',
      '# <script>alert(1)</script>',
      '<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>',
    ],
    [
      'ATX heading escapes img onerror payload',
      '## Title <img src=x onerror="alert(1)">',
      '<h2>Title &lt;img src=x onerror="alert(1)"&gt;</h2>',
    ],
    [
      'ATX heading escapes closing tag breakout attempt',
      '### </h3><svg onload=alert(1)>',
      '<h3>&lt;/h3&gt;&lt;svg onload=alert(1)&gt;</h3>',
    ],
    [
      'Setext H1 escapes script tag',
      '<script>alert(1)</script>\n===',
      '<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>',
    ],
    [
      'Setext H2 escapes event handler payload',
      '<img src=x onerror=alert(1)>\n---',
      '<h2>&lt;img src=x onerror=alert(1)&gt;</h2>',
    ],
    [
      'Invalid HR with trailing HTML payload is escaped as paragraph',
      '--- <script>alert(1)</script>',
      '<p>--- &lt;script&gt;alert(1)&lt;/script&gt;</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('Setext multi-line blocker and cross-plugin CommonMark edge cases', () => {
  const md = tinyMarkdown(blockquotes, headings, lists, hr, tables, indentedCodeBlocks, italics);

  test.each([
    [
      'paragraph line followed by bullet item then --- does not become Setext H2',
      'Intro line\n- item\n---',
      '<p>Intro line</p>\n<ul>\n<li>item</li>\n</ul>\n<hr>',
    ],
    [
      'paragraph line followed by 1. ordered item then === does not become Setext H1',
      'Intro line\n1. item\n===',
      '<p>Intro line</p>\n<ol>\n<li>item</li>\n</ol>\n<p>===</p>',
    ],
    [
      'paragraph line followed by *** HR then --- does not become Setext H2',
      'Intro line\n***\n---',
      '<p>Intro line</p>\n<hr>\n<hr>',
    ],
    [
      'multi-line Setext with inline emphasis and trailing tab (#82)',
      '  Foo *bar\nbaz*\t\n====',
      '<h1>Foo <em>bar\nbaz</em></h1>',
    ],
    [
      '4-space indented code block before --- is not hijacked by tables (#85)',
      '    Foo\n    ---\n\n    Foo\n---',
      '<pre><code>Foo\n---\n\nFoo\n</code></pre>\n<hr>',
    ],
    [
      '4-space indented underline stays literal paragraph text, not table (#87)',
      'Foo\n    ---',
      '<p>Foo\n---</p>',
    ],
    [
      'lazy blockquote continuation === cannot form a Setext heading (#93)',
      '> foo\nbar\n===',
      '<blockquote>\n<p>foo\nbar\n===</p>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});
