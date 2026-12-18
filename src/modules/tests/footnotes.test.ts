import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { footnotes } from '../footnotes';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';
import { headings } from '../headings';
import { lists } from '../lists';
import { tables } from '../tables';
import { subSup } from '../subSup';
import { htmlWhitelist } from '../htmlWhitelist';

describe('footnotes plugin', () => {
  const md = tinyMarkdown(footnotes);

  test('parses basic numeric and named footnotes', () => {
    const input = [
      'Here is a note[^1] and a named note[^ref].',
      '',
      '[^1]: First note text',
      '[^ref]: Named note text',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Here is a note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup> ' +
      'and a named note<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">First note text <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '<li id="fn-2">Named note text <a href="#fnref-2" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('numbers footnotes by order of appearance in text, regardless of definition order', () => {
    const input = [
      'Second reference appears first[^beta], then first reference[^alpha].',
      '',
      '[^alpha]: Alpha definition written first',
      '[^beta]: Beta definition written second',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Second reference appears first<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>, ' +
      'then first reference<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Beta definition written second <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '<li id="fn-2">Alpha definition written first <a href="#fnref-2" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('parses multiple consecutive footnote definitions in a single block', () => {
    const input = [
      'Reference one[^1] and two[^2].',
      '',
      '[^1]: Definition one',
      '[^2]: Definition two',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Reference one<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup> ' +
      'and two<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Definition one <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '<li id="fn-2">Definition two <a href="#fnref-2" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('captures multi-line footnote definitions with indented continuation lines', () => {
    const input = [
      'Reference with details[^detailed].',
      '',
      '[^detailed]: First line of explanation',
      '    indented second line of explanation',
      '    indented third line of explanation',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Reference with details<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">First line of explanation\n' +
      'indented second line of explanation\n' +
      'indented third line of explanation <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('omits unreferenced footnote definitions from the bottom list', () => {
    const input = [
      'Only one reference[^used].',
      '',
      '[^used]: Used definition',
      '[^unused]: Unused definition that should be omitted',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Only one reference<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Used definition <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('leaves unmatched inline markers with no definition as literal text', () => {
    const input = 'This has a reference [^valid] and a missing one [^missing].\n\n[^valid]: Valid note';

    expect(md(input).html()).toBe(
      '<p>This has a reference <sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup> ' +
      'and a missing one [^missing].</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Valid note <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('deduplicates repeated reference IDs and emits one backlink per reference (Ticket #85)', () => {
    const input = [
      'First reference[^1], second[^1], and third[^1] to the same note.',
      '',
      '[^1]: Shared note content',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>First reference<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>, ' +
      'second<sup id="fnref-1-2"><a href="#fn-1" class="footnote-ref">1</a></sup>, ' +
      'and third<sup id="fnref-1-3"><a href="#fn-1" class="footnote-ref">1</a></sup> to the same note.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Shared note content ' +
      '<a href="#fnref-1" class="footnote-backref">↩</a> ' +
      '<a href="#fnref-1-2" class="footnote-backref">↩</a> ' +
      '<a href="#fnref-1-3" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('does not append footnotes section when document contains no footnotes', () => {
    const input = 'Just a standard document without any notes.';
    expect(md(input).html()).toBe('<p>Just a standard document without any notes.</p>');
  });

  test('does not append footnotes section when definitions exist but none are referenced', () => {
    const input = 'Document text without references.\n\n[^unreferenced]: Note that is never cited.';
    expect(md(input).html()).toBe('<p>Document text without references.</p>');
  });
});

describe('footnotes integration with inline formatting and block plugins', () => {
  const md = tinyMarkdown(
    footnotes,
    bold,
    italics,
    inlineCode,
    links,
    headings,
    lists,
    tables,
    subSup,
    htmlWhitelist()
  );

  test('formats rich inline styles inside footnote definition text', () => {
    const input = [
      'Statement with rich note[^rich].',
      '',
      '[^rich]: Contains **bold**, *italics*, `code`, and [link](https://example.com)',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<p>Statement with rich note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Contains <strong>bold</strong>, <em>italics</em>, <code>code</code>, ' +
      'and <a href="https://example.com">link</a> <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('supports footnote references inside headings and list items', () => {
    const input = [
      '# Main Heading[^h]',
      '',
      '- List item[^li]',
      '',
      '[^h]: Heading footnote',
      '[^li]: List footnote',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<h1>Main Heading<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup></h1>\n' +
      '<ul>\n' +
      '<li>List item<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup></li>\n' +
      '</ul>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Heading footnote <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '<li id="fn-2">List footnote <a href="#fnref-2" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('supports footnote references inside table cells', () => {
    const input = [
      '| Name | Status[^status] |',
      '| --- | --- |',
      '| Alpha | Active[^note] |',
      '',
      '[^status]: Status column explanation',
      '[^note]: Specific note for Alpha',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<table>\n' +
      '<thead>\n' +
      '<tr>\n' +
      '<th>Name</th>\n' +
      '<th>Status<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup></th>\n' +
      '</tr>\n' +
      '</thead>\n' +
      '<tbody>\n' +
      '<tr>\n' +
      '<td>Alpha</td>\n' +
      '<td>Active<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup></td>\n' +
      '</tr>\n' +
      '</tbody>\n' +
      '</table>\n' +
      '<section class="footnotes">\n' +
      '<hr>\n' +
      '<ol>\n' +
      '<li id="fn-1">Status column explanation <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
      '<li id="fn-2">Specific note for Alpha <a href="#fnref-2" class="footnote-backref">↩</a></li>\n' +
      '</ol>\n' +
      '</section>'
    );
  });

  test('maintains isolated request state across multiple parser calls without data leakage', () => {
    const md1 = tinyMarkdown(footnotes);
    const md2 = tinyMarkdown(footnotes);

    const docA = 'Doc A with note[^a].\n\n[^a]: Definition A';
    const docB = 'Doc B with note[^b].\n\n[^b]: Definition B';

    const resA = md1(docA).html();
    const resB = md2(docB).html();
    const resA2 = md1(docA).html();

    expect(resA).toContain('Definition A');
    expect(resA).not.toContain('Definition B');

    expect(resB).toContain('Definition B');
    expect(resB).not.toContain('Definition A');

    expect(resA2).toBe(resA);
  });

  test.each([
    [
      'blank-line-separated space-indented continuation paragraph wrapped in <p>',
      'See note[^1].\n\n[^1]: First paragraph\n\n    Second indented paragraph',
      '<p>See note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
        '<section class="footnotes">\n<hr>\n<ol>\n' +
        '<li id="fn-1"><p>First paragraph</p>\n<p>Second indented paragraph <a href="#fnref-1" class="footnote-backref">↩</a></p></li>\n' +
        '</ol>\n</section>',
    ],
    [
      'blank-line-separated tab-indented continuation paragraph wrapped in <p>',
      'See note[^t].\n\n[^t]: First line\n\n\tTab continuation',
      '<p>See note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
        '<section class="footnotes">\n<hr>\n<ol>\n' +
        '<li id="fn-1"><p>First line</p>\n<p>Tab continuation <a href="#fnref-1" class="footnote-backref">↩</a></p></li>\n' +
        '</ol>\n</section>',
    ],
    [
      'multi-paragraph footnote referenced twice places both backlinks in final <p>',
      'One[^1] and two[^1].\n\n[^1]: Para 1\n\n    Para 2',
      '<p>One<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup> and two<sup id="fnref-1-2"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
        '<section class="footnotes">\n<hr>\n<ol>\n' +
        '<li id="fn-1"><p>Para 1</p>\n<p>Para 2 <a href="#fnref-1" class="footnote-backref">↩</a> <a href="#fnref-1-2" class="footnote-backref">↩</a></p></li>\n' +
        '</ol>\n</section>',
    ],
    [
      'paragraph line immediately before and after footnote definition in same block',
      'Lead text[^1].\n[^1]: Inline block def\nTrailing paragraph line',
      '<p>Lead text<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
        '<p>Trailing paragraph line</p>\n' +
        '<section class="footnotes">\n<hr>\n<ol>\n' +
        '<li id="fn-1">Inline block def <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
        '</ol>\n</section>',
    ],
    [
      'footnote definition followed immediately by a heading block',
      'Text[^1].\n\n[^1]: Note before heading\n\n# Next Section',
      '<p>Text<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
        '<h1>Next Section</h1>\n' +
        '<section class="footnotes">\n<hr>\n<ol>\n' +
        '<li id="fn-1">Note before heading <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
        '</ol>\n</section>',
    ],
  ])('handles %s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  describe('inline footnotes ^[text] (Ticket #85)', () => {
    test.each([
      [
        'standalone inline footnote without any block definitions',
        'Inline footnote^[Text of inline footnote] definition.',
        '<p>Inline footnote<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup> definition.</p>\n' +
          '<section class="footnotes">\n<hr>\n<ol>\n' +
          '<li id="fn-1">Text of inline footnote <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
          '</ol>\n</section>',
      ],
      [
        'inline footnote with bold, inline code, link, and escaped bracket',
        'Note^[With **bold**, `code`, [link](https://example.com), and \\] bracket].',
        '<p>Note<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
          '<section class="footnotes">\n<hr>\n<ol>\n' +
          '<li id="fn-1">With <strong>bold</strong>, <code>code</code>, <a href="https://example.com">link</a>, and ] bracket <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
          '</ol>\n</section>',
      ],
      [
        'inline and named footnotes numbered sequentially together (markdown-it demo pattern)',
        'Footnote 1[^first], footnote 2[^second], dup[^second], inline^[Text of inline footnote].\n\n[^first]: Footnote **can have markup**\n\n    and multiple paragraphs.\n\n[^second]: Footnote text.',
        '<p>Footnote 1<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>, ' +
          'footnote 2<sup id="fnref-2"><a href="#fn-2" class="footnote-ref">2</a></sup>, ' +
          'dup<sup id="fnref-2-2"><a href="#fn-2" class="footnote-ref">2</a></sup>, ' +
          'inline<sup id="fnref-3"><a href="#fn-3" class="footnote-ref">3</a></sup>.</p>\n' +
          '<section class="footnotes">\n<hr>\n<ol>\n' +
          '<li id="fn-1"><p>Footnote <strong>can have markup</strong></p>\n<p>and multiple paragraphs. <a href="#fnref-1" class="footnote-backref">↩</a></p></li>\n' +
          '<li id="fn-2">Footnote text. <a href="#fnref-2" class="footnote-backref">↩</a> <a href="#fnref-2-2" class="footnote-backref">↩</a></li>\n' +
          '<li id="fn-3">Text of inline footnote <a href="#fnref-3" class="footnote-backref">↩</a></li>\n' +
          '</ol>\n</section>',
      ],
      [
        'respects backslash escapes and inline code spans',
        'Escaped \\^[not a fn], ^\\[also not], and `^[in code]`.',
        '<p>Escaped ^[not a fn], ^[also not], and <code>^[in code]</code>.</p>',
      ],
      [
        'skips ^[text] inside whitelisted HTML tag attributes',
        '<span title="^[in attr]">Safe</span>',
        '<p><span title="^[in attr]">Safe</span></p>',
      ],
      [
        'coexists with superscript immediately preceding named footnote (x^2^[^1])',
        'Formula x^2^[^1].\n\n[^1]: Squared',
        '<p>Formula x<sup>2</sup><sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</p>\n' +
          '<section class="footnotes">\n<hr>\n<ol>\n' +
          '<li id="fn-1">Squared <a href="#fnref-1" class="footnote-backref">↩</a></li>\n' +
          '</ol>\n</section>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('security & ReDoS (< 500ms budget)', () => {
    test('escapes XSS payloads and strips forged sentinels inside inline footnotes', () => {
      const html = md('Text^[<script>alert(1)</script> and \u001A0\u001A] with `safe`.').html();
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('\u001A');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).toContain('<code>safe</code>');
    });

    test('completes in < 500ms on 10,000 unclosed ^[ and [^ markers', () => {
      const payload = '^['.repeat(10_000) + '[^'.repeat(10_000);
      const start = performance.now();
      md(payload).html();
      expect(performance.now() - start).toBeLessThan(500);
    });
  });
});
