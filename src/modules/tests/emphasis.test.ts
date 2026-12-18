import { describe, expect, test } from 'vitest';
import commonmarkSpec from 'commonmark-spec';
import { tinyMarkdown } from '../../engine';
import { standardPreset } from '../../presets';
import { inlineCode } from '../inlineCode';
import { htmlWhitelist } from '../htmlWhitelist';
import { links } from '../links';
import { images } from '../images';
import { bold } from '../bold';
import { italics } from '../italics';
import { emphasis } from '../emphasis';
import { normalizeHtml } from '../../../tests/conformance/normalize-html.mjs';

describe('emphasis module (CommonMark §6.2 O(N) delimiter stack)', () => {
  const md = tinyMarkdown(emphasis);

  describe('Core emphasis, strong, flanking, and intraword rules', () => {
    test.each([
      ['Single asterisks', '*foo*', '<p><em>foo</em></p>'],
      ['Single underscores', '_foo_', '<p><em>foo</em></p>'],
      ['Double asterisks', '**foo**', '<p><strong>foo</strong></p>'],
      ['Double underscores', '__foo__', '<p><strong>foo</strong></p>'],
      ['Triple asterisks (CommonMark #467)', '***foo***', '<p><em><strong>foo</strong></em></p>'],
      ['Triple underscores', '___foo___', '<p><em><strong>foo</strong></em></p>'],
      ['Intraword asterisks allowed', 'foo*bar*baz', '<p>foo<em>bar</em>baz</p>'],
      ['Intraword triple asterisks (CommonMark #416)', 'foo***bar***baz', '<p>foo<em><strong>bar</strong></em>baz</p>'],
      ['Intraword underscores suppressed', 'foo_bar_baz', '<p>foo_bar_baz</p>'],
      ['Intraword double underscores suppressed', 'foo__bar__baz', '<p>foo__bar__baz</p>'],
      ['Unicode intraword underscores suppressed (leading)', 'пристаням_стремятся_', '<p>пристаням_стремятся_</p>'],
      ['Unicode intraword underscores suppressed (trailing)', '_пристаням_стремятся', '<p>_пристаням_стремятся</p>'],
      ['Outer-flanked underscores with inner double underscores (CommonMark #402)', '__foo__bar__baz__', '<p><strong>foo__bar__baz</strong></p>'],
      ['Space-padded asterisks rejected', '* foo *', '<p>* foo *</p>'],
      ['Space-padded double asterisks rejected (CommonMark #379)', '** foo bar**', '<p>** foo bar**</p>'],
      ['Spaced math operators rejected', '2 * 3 * 4', '<p>2 * 3 * 4</p>'],
      ['Punctuation flanking rejected for *(*foo) (CommonMark #368)', '*(*foo)', '<p>*(*foo)</p>'],
      ['Punctuation flanking rejected for **(**foo) (CommonMark #392)', '**(**foo)', '<p>**(**foo)</p>'],
      ['Nested asterisk italics with parens (CommonMark #369)', '*(*foo*)*', '<p><em>(<em>foo</em>)</em></p>'],
      ['Nested underscore italics with parens (CommonMark #373)', '_(_foo_)_', '<p><em>(<em>foo</em>)</em></p>'],
      ['Currency symbol punctuation flanking ($)', '*$*alpha.', '<p>*$*alpha.</p>'],
      ['Currency symbol punctuation flanking (£)', '*£*bravo.', '<p>*£*bravo.</p>'],
      ['Currency symbol punctuation flanking (€)', '*€*charlie.', '<p>*€*charlie.</p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('Nested, overlapping, Rule of 3, and asymmetric runs', () => {
    test.each([
      ['Shared opener ***foo** bar* (CommonMark #413)', '***foo** bar*', '<p><em><strong>foo</strong> bar</em></p>'],
      ['Shared closer *foo **bar***', '*foo **bar***', '<p><em>foo <strong>bar</strong></em></p>'],
      ['Shared closer **foo *bar*** (CommonMark #431)', '**foo *bar***', '<p><strong>foo <em>bar</em></strong></p>'],
      ['Nested bold **foo **bar** baz**', '**foo **bar** baz**', '<p><strong>foo <strong>bar</strong> baz</strong></p>'],
      ['Nested underscore bold __foo __bar__ baz__ (CommonMark #425)', '__foo __bar__ baz__', '<p><strong>foo <strong>bar</strong> baz</strong></p>'],
      ['Nested underscore italics _foo _bar_ baz_ (CommonMark #407)', '_foo _bar_ baz_', '<p><em>foo <em>bar</em> baz</em></p>'],
      ['Deep nesting *foo **bar *baz* bim** bop* (CommonMark #418)', '*foo **bar *baz* bim** bop*', '<p><em>foo <strong>bar <em>baz</em> bim</strong> bop</em></p>'],
      ['Multiline deep nesting (CommonMark #432)', '**foo *bar **baz**\nbim* bop**', '<p><strong>foo <em>bar <strong>baz</strong>\nbim</em> bop</strong></p>'],
      ['Rule of 3 blocks intraword ** inside * (CommonMark #412)', '*foo**bar*', '<p><em>foo**bar</em></p>'],
      ['Rule of 3 allows multiples of 3 (CommonMark #417)', 'foo******bar*********baz', '<p>foo<strong><strong><strong>bar</strong></strong></strong>***baz</p>'],
      ['Non-crossing mixed delimiters (CommonMark #469)', '*foo _bar* baz_', '<p><em>foo _bar</em> baz_</p>'],
      ['Non-crossing nested delimiters (CommonMark #470)', '*foo __bar *baz bim__ bam*', '<p><em>foo <strong>bar *baz bim</strong> bam</em></p>'],
      ['Asymmetric opener ***foo** (CommonMark #444)', '***foo**', '<p>*<strong>foo</strong></p>'],
      ['Asymmetric underscores __foo_ (CommonMark #454)', '__foo_', '<p>_<em>foo</em></p>'],
      ['Asymmetric underscores _foo__ (CommonMark #455)', '_foo__', '<p><em>foo</em>_</p>'],
      ['Asymmetric underscores ___foo__ (CommonMark #456)', '___foo__', '<p>_<strong>foo</strong></p>'],
      ['Asymmetric underscores ____foo_ (CommonMark #457)', '____foo_', '<p>___<em>foo</em></p>'],
      ['Asymmetric underscores __foo___ (CommonMark #458)', '__foo___', '<p><strong>foo</strong>_</p>'],
      ['Asymmetric underscores _foo____ (CommonMark #459)', '_foo____', '<p><em>foo</em>___</p>'],
      ['Quadruple asterisks ****foo**** (CommonMark #464)', '****foo****', '<p><strong><strong>foo</strong></strong></p>'],
      ['Quadruple underscores ____foo____ (CommonMark #465)', '____foo____', '<p><strong><strong>foo</strong></strong></p>'],
      ['Five underscores _____foo_____ (CommonMark #468)', '_____foo_____', '<p><em><strong><strong>foo</strong></strong></em></p>'],
      ['Nested bold **foo **bar**** (CommonMark #427)', '**foo **bar****', '<p><strong>foo <strong>bar</strong></strong></p>'],
      ['Nested underscore bold ____foo__ bar__ (CommonMark #426)', '____foo__ bar__', '<p><strong><strong>foo</strong> bar</strong></p>'],
      ['Nested underscore italics __foo_ bar_ (CommonMark #408)', '__foo_ bar_', '<p><em><em>foo</em> bar</em></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe.each([
    ['links before emphasis', tinyMarkdown(inlineCode, htmlWhitelist(), images, links, emphasis)],
    ['emphasis before links', tinyMarkdown(emphasis, links, images, htmlWhitelist(), inlineCode)],
  ])('HTML tag, link boundary, and sentinel safety (%s)', (_, comboMd) => {
    test.each([
      [
        'Preserves underscores in whitelisted anchor href',
        '<a href="https://a.com/a_b_c">a_b_c</a>',
        '<p><a href="https://a.com/a_b_c">a_b_c</a></p>',
      ],
      [
        'Preserves asterisks in whitelisted anchor href',
        '<a href="https://a.com/*foo*">link</a>',
        '<p><a href="https://a.com/*foo*">link</a></p>',
      ],
      [
        'Preserves underscores and asterisks in Markdown link href',
        '[click](https://a.com/a_b_c/*x*)',
        '<p><a href="https://a.com/a_b_c/*x*">click</a></p>',
      ],
      [
        'Underscore strong inside link label',
        '[__foo__](/url)',
        '<p><a href="/url"><strong>foo</strong></a></p>',
      ],
      [
        'Emphasis wrapping and inside a link (CommonMark #419)',
        '*foo [*bar*](/url)*',
        '<p><em>foo <a href="/url"><em>bar</em></a></em></p>',
      ],
      [
        'Asterisk does not cross link opening tag (CommonMark #473)',
        '*[bar*](/url)',
        '<p>*<a href="/url">bar*</a></p>',
      ],
      [
        'Underscore does not cross link opening tag (CommonMark #474)',
        '_foo [bar_](/url)',
        '<p>_foo <a href="/url">bar_</a></p>',
      ],
      [
        'Bold wrapping inline code with underscores and asterisks',
        '**a `code_with_*stars*` b**',
        '<p><strong>a <code>code_with_*stars*</code> b</strong></p>',
      ],
      [
        'Emphasis wrapping image element',
        '*![alt](https://a.com/a_b.png)*',
        '<p><em><img src="https://a.com/a_b.png" alt="alt" /></em></p>',
      ],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(comboMd(input).html()).toBe(expected);
    });
  });

  describe.each([
    ['emphasis + bold + italics', tinyMarkdown(emphasis, bold, italics)],
    ['bold + italics + emphasis', tinyMarkdown(bold, italics, emphasis)],
  ])('Safe accidental combination with bold & italics (%s)', (_, combinedMd) => {
    test.each([
      ['Simple bold without double-wrapping', '**bold**', '<p><strong>bold</strong></p>'],
      ['Simple italics without double-wrapping', '*italic*', '<p><em>italic</em></p>'],
      ['Triple asterisks without double-wrapping', '***both***', '<p><em><strong>both</strong></em></p>'],
      ['Shared opener ***foo** bar*', '***foo** bar*', '<p><em><strong>foo</strong> bar</em></p>'],
      ['Deep nesting *foo **bar *baz* bim** bop*', '*foo **bar *baz* bim** bop*', '<p><em>foo <strong>bar <em>baz</em> bim</strong> bop</em></p>'],
    ])('%s: md(%j) -> %j', (_, input, expected) => {
      expect(combinedMd(input).html()).toBe(expected);
    });
  });

  describe('XSS / HTML escaping safety', () => {
    test.each([
      [
        'Escapes script tag inside strong',
        '**<script>alert(1)</script>**',
        '<p><strong>&lt;script&gt;alert(1)&lt;/script&gt;</strong></p>',
      ],
      [
        'Escapes nested tag breakout inside emphasis',
        '_</em><script>alert(1)</script>_',
        '<p><em>&lt;/em&gt;&lt;script&gt;alert(1)&lt;/script&gt;</em></p>',
      ],
      [
        'Escapes HTML inside triple asterisks',
        '***<b onmouseover=alert(1)>x</b>***',
        '<p><em><strong>&lt;b onmouseover=alert(1)&gt;x&lt;/b&gt;</strong></em></p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test.each([
      ['Astral-plane emoji inside asterisk emphasis', '*😀*', '<p><em>😀</em></p>'],
      ['Astral-plane emoji before emphasis span', '😀 *text*', '<p>😀 <em>text</em></p>'],
      ['Astral-plane emoji inside underscore emphasis', '_😀_', '<p><em>😀</em></p>'],
      ['Repeated unmatched closers short-circuit via openersBottom', '_a b* c*', '<p>_a b* c*</p>'],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('O(N) ReDoS stress tests', () => {
    // V8 coverage instrumentation adds ~2–3x overhead on tight character-scanning loops;
    // keep O(N) bounds tight while preventing coverage-mode / parallel-load flakes.
    const isCoverage =
      process.env.VITEST_COVERAGE === '1' ||
      process.argv.some((arg) => arg === '--coverage' || arg.startsWith('--coverage=')) ||
      process.env.npm_lifecycle_event === 'test:coverage';
    const stressCeilingMs = isCoverage ? 1000 : 500;
    const crossScopeCeilingMs = isCoverage ? 1000 : 500;

    // Warm up JIT before timing the stress matrix
    md('*a* **b** _c_').html();

    test.each([
      ['50,000 raw asterisks', '*'.repeat(50000)],
      ['50,000 raw underscores', '_'.repeat(50000)],
      ['25,000 unclosed *a runs', '*a '.repeat(25000)],
      ['25,000 unmatched a* runs', 'a*'.repeat(25000)],
      ['16,667 repeated _a_ runs', '_a_'.repeat(16667)],
      ['10,000 unclosed ***a runs', '***a '.repeat(10000)],
      ['10,000 unmatched openers + closers triggering openersBottom', '_a '.repeat(10000) + 'b* '.repeat(10000)],
    ])('completes in linear time: %s', (_, payload) => {
      const start = performance.now();
      md(payload).html();
      expect(performance.now() - start).toBeLessThan(stressCeilingMs);
    });

    test('cross-scope O(N) safety across 10,000 links with unmatched delimiters', () => {
      const linkedMd = tinyMarkdown(links, emphasis);
      // Warm up JIT on small input before timing
      linkedMd('[*a](/u)[a*](/u)').html();
      const payload = '[*a](/u)'.repeat(5000) + '[a*](/u)'.repeat(5000);
      const start = performance.now();
      const out = linkedMd(payload).html();
      const elapsed = performance.now() - start;
      expect(out).not.toContain('<em>');
      expect(elapsed).toBeLessThan(crossScopeCeilingMs);
    });
  });

  describe('CommonMark 0.31.2 conformance gate', () => {
    test('passes >= 120/132 Emphasis and strong emphasis examples', () => {
      const baseWithoutRegexEmphasis = standardPreset.filter(
        (plugin) => plugin !== bold && plugin !== italics
      );
      const cmMd = tinyMarkdown(...baseWithoutRegexEmphasis, emphasis);

      const examples = commonmarkSpec.tests.filter(
        (t: { section: string }) => t.section === 'Emphasis and strong emphasis'
      );
      expect(examples.length).toBe(132);

      let passed = 0;
      for (const ex of examples) {
        const actual = normalizeHtml(cmMd(ex.markdown).html());
        const expected = normalizeHtml(ex.html);
        if (actual === expected) passed++;
      }

      expect(passed).toBeGreaterThanOrEqual(120);
    });
  });
});
