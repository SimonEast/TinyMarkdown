import { describe, expect, test } from 'vitest';
import type { Plugin } from '../../types';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownBasic, tinyMarkdownStandard } from '../../presets';
import { abbreviations } from '../abbreviations';
import { bold } from '../bold';
import { italics } from '../italics';
import { emphasis } from '../emphasis';
import { links } from '../links';
import { images } from '../images';
import { inlineCode } from '../inlineCode';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { headings } from '../headings';
import { lists } from '../lists';
import { blockquotes } from '../blockquotes';
import { alerts } from '../alerts';
import { footnotes } from '../footnotes';
import { typography } from '../typography';
import { htmlWhitelist } from '../htmlWhitelist';
import { autolink } from '../autolink';

describe('abbreviations module', () => {
  describe('valid abbreviation definitions and whole-word expansion', () => {
    const md = tinyMarkdown(abbreviations);

    test.each([
      [
        'Single definition after paragraph',
        'The HTML specification is maintained by the W3C.\n\n*[HTML]: Hyper Text Markup Language\n*[W3C]: World Wide Web Consortium',
        '<p>The <abbr title="Hyper Text Markup Language">HTML</abbr> specification is maintained by the <abbr title="World Wide Web Consortium">W3C</abbr>.</p>',
      ],
      [
        'Definition before paragraph',
        '*[HTML]: Hyper Text Markup Language\n\nHTML is great.',
        '<p><abbr title="Hyper Text Markup Language">HTML</abbr> is great.</p>',
      ],
      [
        'Definition adjacent to text in same paragraph block',
        'Learn HTML today.\n*[HTML]: Hyper Text Markup Language',
        '<p>Learn <abbr title="Hyper Text Markup Language">HTML</abbr> today.</p>',
      ],
      [
        'Multiple occurrences of same abbreviation',
        'HTML and more HTML.\n\n*[HTML]: Hyper Text Markup Language',
        '<p><abbr title="Hyper Text Markup Language">HTML</abbr> and more <abbr title="Hyper Text Markup Language">HTML</abbr>.</p>',
      ],
      [
        'Adjacent punctuation boundaries',
        '(HTML), "HTML", HTML! HTML-based.\n\n*[HTML]: Hyper Text Markup Language',
        '<p>(<abbr title="Hyper Text Markup Language">HTML</abbr>), "<abbr title="Hyper Text Markup Language">HTML</abbr>", <abbr title="Hyper Text Markup Language">HTML</abbr>! <abbr title="Hyper Text Markup Language">HTML</abbr>-based.</p>',
      ],
      [
        'Case-sensitive matching',
        'HTML vs html vs Html.\n\n*[HTML]: Hyper Text Markup Language',
        '<p><abbr title="Hyper Text Markup Language">HTML</abbr> vs html vs Html.</p>',
      ],
      [
        'Whole-word only (no partial word matches)',
        'XHTML and HTML5 and myHTML and HTML_doc stay plain.\n\n*[HTML]: Hyper Text Markup Language',
        '<p>XHTML and HTML5 and myHTML and HTML_doc stay plain.</p>',
      ],
      [
        'Longest match wins for overlapping prefixes',
        'HTML5 extends HTML.\n\n*[HTML]: Hyper Text Markup Language\n*[HTML5]: Fifth revision of HTML',
        '<p><abbr title="Fifth revision of HTML">HTML5</abbr> extends <abbr title="Hyper Text Markup Language">HTML</abbr>.</p>',
      ],
      [
        'Last definition wins on duplicate key',
        'Use API.\n\n*[API]: Old\n*[API]: Application Programming Interface',
        '<p>Use <abbr title="Application Programming Interface">API</abbr>.</p>',
      ],
      [
        'Empty title definition',
        'Use TBD.\n\n*[TBD]:',
        '<p>Use <abbr title="">TBD</abbr>.</p>',
      ],
      [
        'Definition-only document strips cleanly to empty string',
        '*[HTML]: Hyper Text Markup Language',
        '',
      ],
      [
        'Up to 3 leading spaces on definition',
        'Use HTML.\n\n   *[HTML]: Hyper Text Markup Language',
        '<p>Use <abbr title="Hyper Text Markup Language">HTML</abbr>.</p>',
      ],
      [
        'Punctuation and regex-metacharacter keys (C++, Node.js, A&B, e.g., .NET)',
        'Use C++, Node.js, R&D, e.g. .NET.\n\n*[C++]: C Plus Plus\n*[Node.js]: Node JavaScript\n*[R&D]: Research & Development\n*[e.g.]: for example\n*[.NET]: Dot Net',
        '<p>Use <abbr title="C Plus Plus">C++</abbr>, <abbr title="Node JavaScript">Node.js</abbr>, <abbr title="Research &amp; Development">R&amp;D</abbr>, <abbr title="for example">e.g.</abbr> <abbr title="Dot Net">.NET</abbr>.</p>',
      ],
      [
        'Multi-word abbreviation key',
        'Visit New York soon.\n\n*[New York]: The Big Apple',
        '<p>Visit <abbr title="The Big Apple">New York</abbr> soon.</p>',
      ],
      [
        'Unicode abbreviation and word boundary',
        'Café vs Caféx.\n\n*[Café]: Coffee house',
        '<p><abbr title="Coffee house">Café</abbr> vs Caféx.</p>',
      ],
      [
        'Whitespace-only term is not treated as a definition',
        '*[   ]: ignored',
        '<p>*[   ]: ignored</p>',
      ],
      [
        'Backslash-escaped definition line stays literal',
        '\\*[HTML]: Hyper Text Markup Language\n\nHTML stays plain.',
        '<p>*[HTML]: Hyper Text Markup Language</p>\n<p>HTML stays plain.</p>',
      ],
      [
        'Entity-named abbreviation (amp) does not corrupt &amp; entity',
        'A & B uses 5 amp.\n\n*[amp]: Ampere',
        '<p>A &amp; B uses 5 <abbr title="Ampere">amp</abbr>.</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('isolation from code, HTML tags, attributes, and other modules', () => {
    const md = tinyMarkdown(
      codeBlocks,
      indentedCodeBlocks,
      blockquotes,
      headings,
      lists,
      footnotes,
      inlineCode,
      htmlWhitelist(),
      images,
      links,
      bold,
      italics,
      autolink(),
      typography,
      abbreviations
    );

    test.each([
      [
        'Does not replace inside inline code spans',
        '`HTML` and HTML.\n\n*[HTML]: Hyper Text Markup Language',
        '<p><code>HTML</code> and <abbr title="Hyper Text Markup Language">HTML</abbr>.</p>',
      ],
      [
        'Does not replace inside fenced code blocks or parse definitions inside them',
        '```\n*[HTML]: Fake\nHTML\n```\n\nHTML',
        '<pre><code>*[HTML]: Fake\nHTML\n</code></pre>\n<p>HTML</p>',
      ],
      [
        'Does not parse 4-space indented code block as definition',
        '    *[HTML]: Indented\n\nHTML',
        '<pre><code>*[HTML]: Indented\n</code></pre>\n<p>HTML</p>',
      ],
      [
        'Does not corrupt link href attributes while expanding visible link text',
        '[HTML docs](https://example.com/HTML)\n\n*[HTML]: Hyper Text Markup Language',
        '<p><a href="https://example.com/HTML"><abbr title="Hyper Text Markup Language">HTML</abbr> docs</a></p>',
      ],
      [
        'Does not corrupt image src or alt attributes',
        '![HTML logo](https://example.com/HTML.png)\n\n*[HTML]: Hyper Text Markup Language',
        '<p><img src="https://example.com/HTML.png" alt="HTML logo" /></p>',
      ],
      [
        'Does not corrupt HTML tag names (e.g. abbreviation matching "strong" or "em")',
        '**strong** and *em*.\n\n*[strong]: Very powerful\n*[em]: Emphasis unit',
        '<p><strong><abbr title="Very powerful">strong</abbr></strong> and <em><abbr title="Emphasis unit">em</abbr></em>.</p>',
      ],
      [
        'Does not corrupt whitelisted HTML attributes while expanding inner text',
        '<span title="HTML">HTML</span>\n\n*[HTML]: Hyper Text Markup Language',
        '<p><span title="HTML"><abbr title="Hyper Text Markup Language">HTML</abbr></span></p>',
      ],
      [
        'Works across headings, lists, blockquotes, and footnotes',
        '# HTML Guide\n\n> HTML quote\n\n- HTML item[^1]\n\n[^1]: HTML note\n\n*[HTML]: Hyper Text Markup Language',
        '<h1><abbr title="Hyper Text Markup Language">HTML</abbr> Guide</h1>\n<blockquote>\n<p><abbr title="Hyper Text Markup Language">HTML</abbr> quote</p>\n</blockquote>\n<ul>\n<li><abbr title="Hyper Text Markup Language">HTML</abbr> item<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup></li>\n</ul>\n<section class="footnotes">\n<hr>\n<ol>\n<li id="fn-1"><abbr title="Hyper Text Markup Language">HTML</abbr> note <a href="#fnref-1" class="footnote-backref">↩</a></li>\n</ol>\n</section>',
      ],
      [
        'Typography does not corrupt quotes inside abbr title attribute',
        'Use "HTML" here.\n\n*[HTML]: "Hyper" Text Markup Language',
        '<p>Use “<abbr title="&quot;Hyper&quot; Text Markup Language">HTML</abbr>” here.</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('composes cleanly with CommonMark emphasis in either registration order', () => {
      const a = tinyMarkdown(emphasis, abbreviations);
      const b = tinyMarkdown(abbreviations, emphasis);
      const input = '**HTML** and *W3C*\n\n*[HTML]: Hyper Text Markup Language\n*[W3C]: World Wide Web Consortium';
      const expected =
        '<p><strong><abbr title="Hyper Text Markup Language">HTML</abbr></strong> and <em><abbr title="World Wide Web Consortium">W3C</abbr></em></p>';
      expect(a(input).html()).toBe(expected);
      expect(b(input).html()).toBe(expected);
    });
  });

  describe('opt-in behavior and per-render state isolation', () => {
    test('basicPreset and standardPreset do not enable abbreviations by default', () => {
      const input = 'HTML\n\n*[HTML]: Hyper Text Markup Language';
      expect(tinyMarkdownBasic(input).html()).not.toContain('<abbr');
      expect(tinyMarkdownStandard(input).html()).not.toContain('<abbr');
    });

    test('definitions do not leak between separate render calls on the same parser', () => {
      const md = tinyMarkdown(abbreviations);
      expect(md('HTML\n\n*[HTML]: Hyper Text Markup Language').html()).toBe(
        '<p><abbr title="Hyper Text Markup Language">HTML</abbr></p>'
      );
      expect(md('HTML').html()).toBe('<p>HTML</p>');
    });

    test('preserves alerts title attrs and isRaw flag (V11-04 / SEC-24)', () => {
      const md = tinyMarkdown(blockquotes, alerts(), abbreviations);
      const html = md('> [!NOTE] HTML Alert\n> About HTML.\n\n*[HTML]: Hyper Text Markup Language').html();
      expect(html).toContain('<p class="markdown-alert-title">HTML Alert</p>');
      expect(html).toContain('<p>About <abbr title="Hyper Text Markup Language">HTML</abbr>.</p>');
    });

    test('skips isRaw p tuples and preserves attrs on non-raw p tuples', () => {
      const syntheticRaw: Plugin = [
        {
          phase: 'block',
          priority: 28,
          transform: () => [
            ['p', '<strong>Raw</strong>', { class: 'safe-raw' }, true],
            ['p', 'Body HTML\n*[HTML]: Hyper Text Markup Language', { class: 'keep-me' }],
          ],
        },
      ];
      const md = tinyMarkdown(syntheticRaw, abbreviations);
      expect(md('ignored').html()).toBe(
        '<p class="safe-raw"><strong>Raw</strong></p>\n<p class="keep-me">Body <abbr title="Hyper Text Markup Language">HTML</abbr></p>'
      );
    });
  });

  describe('XSS escaping, regex injection, prototype keys, and sentinel isolation', () => {
    const md = tinyMarkdown(inlineCode, links, htmlWhitelist(), typography, abbreviations);

    test.each([
      [
        'Escapes double-quote attribute breakout in title',
        'Use HTML.\n\n*[HTML]: " onmouseover="alert(1)',
        '<p>Use <abbr title="&quot; onmouseover=&quot;alert(1)">HTML</abbr>.</p>',
      ],
      [
        'Escapes script tag breakout in title',
        'Use HTML.\n\n*[HTML]: "><script>alert(1)</script>',
        '<p>Use <abbr title="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;">HTML</abbr>.</p>',
      ],
      [
        'Escapes HTML tags in abbreviation key',
        'Use <script> here.\n\n*[<script>]: Bad tag',
        '<p>Use <abbr title="Bad tag">&lt;script&gt;</abbr> here.</p>',
      ],
      [
        'Handles regex metacharacters and replacement tokens ($&, $1) literally',
        'Match (a+)+$ and .* literally.\n\n*[(a+)+$]: $& $1 $$ Evil\n*[.*]: Dot Star',
        '<p>Match <abbr title="$&amp; $1 $$ Evil">(a+)+$</abbr> and <abbr title="Dot Star">.*</abbr> literally.</p>',
      ],
      [
        'Handles prototype keys (__proto__, constructor, toString) safely',
        'Check __proto__ and constructor and toString.\n\n*[__proto__]: Proto\n*[constructor]: Ctor\n*[toString]: Str',
        '<p>Check <abbr title="Proto">__proto__</abbr> and <abbr title="Ctor">constructor</abbr> and <abbr title="Str">toString</abbr>.</p>',
      ],
      [
        'Prototype keys do not match when not explicitly defined',
        'Check __proto__ and constructor and toString.\n\n*[HTML]: Hyper Text Markup Language',
        '<p>Check __proto__ and constructor and toString.</p>',
      ],
      [
        'Forged sentinel in title or body cannot leak stashed HTML',
        'Use HTML `code`.\n\n*[HTML]: \u001A0\u001A',
        '<p>Use <abbr title="0">HTML</abbr> <code>code</code>.</p>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('ReDoS & algorithmic DoS safety (linear-time budget < 500 ms)', () => {
    const md = tinyMarkdown(abbreviations);

    test.each([
      [
        '20,000-char body with 100 overlapping regex-meta definitions',
        `${'HTML C++ (a+)+$ foo bar '.repeat(800)}\n\n${Array.from(
          { length: 100 },
          (_, i) => `*[KEY_${i}(a+)+]: Expansion ${i}`
        ).join('\n')}\n*[HTML]: Hyper Text Markup Language\n*[C++]: C Plus Plus`,
      ],
      [
        '10,000 unclosed angle brackets with active abbreviation',
        `${'<'.repeat(10000)} HTML\n\n*[HTML]: Hyper Text Markup Language`,
      ],
      [
        '10,000 ampersands without semicolons with active abbreviation',
        `${'&amp'.repeat(2500)} HTML\n\n*[HTML]: Hyper Text Markup Language`,
      ],
      [
        '5,000 unclosed *[ markers',
        `${'*[abc '.repeat(850)} HTML\n\n*[HTML]: Hyper Text Markup Language`,
      ],
    ])('%s completes in < 500 ms', (_, input) => {
      const start = performance.now();
      const html = md(input).html();
      const elapsed = performance.now() - start;
      expect(html).toContain('<abbr title="Hyper Text Markup Language">HTML</abbr>');
      expect(elapsed).toBeLessThan(500);
    });

    test.each([
      [
        '10 KB repeated punctuation long-key DoS vector',
        `${'!'.repeat(5000)}c\n\n*[${'!'.repeat(5000)}b]: x`,
      ],
      [
        '20 KB multi-word long-key DoS vector',
        `${'a '.repeat(5000)}c\n\n*[${'a '.repeat(5000)}b]: x`,
      ],
    ])('%s completes in < 500 ms without quadratic scaling', (_, input) => {
      const start = performance.now();
      const html = md(input).html();
      const elapsed = performance.now() - start;
      expect(html).not.toContain('<abbr');
      expect(elapsed).toBeLessThan(500);
    });

    test('enforces 128-char maximum abbreviation key length (<= 128 expands, > 128 ignored)', () => {
      const maxKey = 'A'.repeat(128);
      const overKey = 'B'.repeat(129);
      expect(md(`Use ${maxKey}.\n\n*[${maxKey}]: Max Key`).html()).toBe(
        `<p>Use <abbr title="Max Key">${maxKey}</abbr>.</p>`
      );
      expect(md(`Use ${overKey}.\n\n*[${overKey}]: Too Long`).html()).toBe(
        `<p>Use ${overKey}.</p>\n<p>*[${overKey}]: Too Long</p>`
      );
    });
  });
});
