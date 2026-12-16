import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { headings } from '../headings';
import { hr } from '../hr';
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
    // Closing hashes
    ['# Heading 1 #', '<h1>Heading 1</h1>'],
    ['## Heading 2 ##', '<h2>Heading 2</h2>'],
    ['### Heading 3 ##########', '<h3>Heading 3</h3>'],
    // Heading with internal hash
    ['### Heading with # inside ###', '<h3>Heading with # inside</h3>'],
    // Empty heading
    ['# ', '<h1></h1>'],
  ])('parses valid heading: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Non-headings / edge cases ----
  test.each([
    ['#NoSpace', '<p>#NoSpace</p>'],
    ['####### SevenHashes', '<p>####### SevenHashes</p>'],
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
      ['Intro paragraph before Setext heading', 'Intro text\n\nHeading\n===', '<p>Intro text</p>\n<h1>Heading</h1>'],
      ['Setext heading before outro text', 'Heading\n===\nOutro text', '<h1>Heading</h1>\n<p>Outro text</p>'],
      ['Standalone === without preceding text', '===', '<p>===</p>'],
      ['Standalone --- without preceding text (headings only)', '---', '<p>---</p>'],
    ])('parses setext heading: %s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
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
  const md = tinyMarkdown(headings, hr, bold, italics, links);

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
