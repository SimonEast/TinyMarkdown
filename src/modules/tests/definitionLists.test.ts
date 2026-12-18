import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { blockquotes } from '../blockquotes';
import { bold } from '../bold';
import { brs } from '../brs';
import { codeBlocks } from '../codeBlocks';
import { definitionLists } from '../definitionLists';
import { footnotes } from '../footnotes';
import { headings } from '../headings';
import { hr } from '../hr';
import { htmlWhitelist } from '../htmlWhitelist';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { inlineCode } from '../inlineCode';
import { italics } from '../italics';
import { links } from '../links';
import { lists } from '../lists';
import { strikethrough } from '../strikethrough';
import { subSup } from '../subSup';
import { tables } from '../tables';
import { basicPreset, standardPreset } from '../../presets';

describe('definitionLists plugin', () => {
  const md = tinyMarkdown(definitionLists);

  // ---- Core MultiMarkdown / PHP Markdown Extra syntax ----
  test.each([
    [
      'single term and single definition',
      'Apple\n: Pomaceous fruit of plants of the genus Malus.',
      '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit of plants of the genus Malus.</dd>\n</dl>',
    ],
    [
      'single term with multiple definitions',
      'Apple\n: Pomaceous fruit of plants of the genus Malus.\n: An American computer company.',
      '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit of plants of the genus Malus.</dd>\n<dd>An American computer company.</dd>\n</dl>',
    ],
    [
      'multiple terms sharing a single definition',
      'Term 1\nTerm 2\n: Shared definition.',
      '<dl>\n<dt>Term 1</dt>\n<dt>Term 2</dt>\n<dd>Shared definition.</dd>\n</dl>',
    ],
    [
      'multiple terms sharing multiple definitions',
      'Apple\nMalus domestica\n: Pomaceous fruit.\n: Technology company.',
      '<dl>\n<dt>Apple</dt>\n<dt>Malus domestica</dt>\n<dd>Pomaceous fruit.</dd>\n<dd>Technology company.</dd>\n</dl>',
    ],
    [
      'tab or multiple spaces after colon marker',
      'Apple\n:\tTab-separated definition.\n:   Multi-space definition.',
      '<dl>\n<dt>Apple</dt>\n<dd>Tab-separated definition.</dd>\n<dd>Multi-space definition.</dd>\n</dl>',
    ],
    [
      'up to 3 leading spaces before colon marker and term',
      '  Apple\n   : Indented marker within 0-3 spaces.',
      '<dl>\n<dt>Apple</dt>\n<dd>Indented marker within 0-3 spaces.</dd>\n</dl>',
    ],
    [
      'lazy (unindented) continuation lines inside a definition',
      'Apple\n: Pomaceous fruit of plants\nof the genus Malus\nin the family Rosaceae.\n: An American computer company.',
      '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit of plants\nof the genus Malus\nin the family Rosaceae.</dd>\n<dd>An American computer company.</dd>\n</dl>',
    ],
    [
      'indented continuation lines (spaces and tabs) inside a definition',
      'Apple\n: First line of definition.\n  Second indented line.\n\tThird tab-indented line.',
      '<dl>\n<dt>Apple</dt>\n<dd>First line of definition.\nSecond indented line.\nThird tab-indented line.</dd>\n</dl>',
    ],
    [
      'merges adjacent definition list blocks separated by a blank line',
      'Apple\n: Pomaceous fruit of plants of the genus Malus.\n: An American computer company.\n\nOrange\n: The fruit of an evergreen tree of the genus Citrus.',
      '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit of plants of the genus Malus.</dd>\n<dd>An American computer company.</dd>\n<dt>Orange</dt>\n<dd>The fruit of an evergreen tree of the genus Citrus.</dd>\n</dl>',
    ],
    [
      'loose definition list (blank line between term and definition)',
      'Apple\n\n: Pomaceous fruit of plants of the genus Malus.',
      '<dl>\n<dt>Apple</dt>\n<dd>Pomaceous fruit of plants of the genus Malus.</dd>\n</dl>',
    ],
    [
      'loose multi-term definition list merged across blank lines',
      'Apple\n\n: Fruit.\n\nOrange\nCitrus sinensis\n\n: Citrus fruit.',
      '<dl>\n<dt>Apple</dt>\n<dd>Fruit.</dd>\n<dt>Orange</dt>\n<dt>Citrus sinensis</dt>\n<dd>Citrus fruit.</dd>\n</dl>',
    ],
    [
      'blank line between multiple definitions of the same term',
      'Apple\n: First definition.\n\n: Second definition.',
      '<dl>\n<dt>Apple</dt>\n<dd>First definition.</dd>\n<dd>Second definition.</dd>\n</dl>',
    ],
    [
      'separates definition lists when interrupted by a normal paragraph',
      'Apple\n: Fruit.\n\nIntervening paragraph.\n\nOrange\n: Citrus.',
      '<dl>\n<dt>Apple</dt>\n<dd>Fruit.</dd>\n</dl>\n<p>Intervening paragraph.</p>\n<dl>\n<dt>Orange</dt>\n<dd>Citrus.</dd>\n</dl>',
    ],
    [
      'empty definition marker followed by indented continuation',
      'Term\n: \n  Continued on next line.',
      '<dl>\n<dt>Term</dt>\n<dd>Continued on next line.</dd>\n</dl>',
    ],
    [
      'empty definition marker without continuation',
      'Term\n: ',
      '<dl>\n<dt>Term</dt>\n<dd></dd>\n</dl>',
    ],
    [
      'definition containing colons inside text',
      'URL\n: https://example.com:8080/path',
      '<dl>\n<dt>URL</dt>\n<dd>https://example.com:8080/path</dd>\n</dl>',
    ],
    // ---- Compact ~ syntax (Ticket #85) ----
    [
      'compact tilde (~) single definition',
      'Term 1\n  ~ Definition 1',
      '<dl>\n<dt>Term 1</dt>\n<dd>Definition 1</dd>\n</dl>',
    ],
    [
      'compact tilde (~) multiple terms and definitions (markdown-it demo)',
      'Term 1\n  ~ Definition 1\n\nTerm 2\n  ~ Definition 2a\n  ~ Definition 2b',
      '<dl>\n<dt>Term 1</dt>\n<dd>Definition 1</dd>\n<dt>Term 2</dt>\n<dd>Definition 2a</dd>\n<dd>Definition 2b</dd>\n</dl>',
    ],
    [
      'loose tilde (~) definition list',
      'Term\n\n~ Loose tilde definition.',
      '<dl>\n<dt>Term</dt>\n<dd>Loose tilde definition.</dd>\n</dl>',
    ],
    // ---- Indented continuation blocks inside <dd> (Ticket #85) ----
    [
      '4-space indented follow-up paragraph inside <dd>',
      'Term\n: First paragraph.\n\n    Second paragraph.',
      '<dl>\n<dt>Term</dt>\n<dd>\n<p>First paragraph.</p>\n<p>Second paragraph.</p>\n</dd>\n</dl>',
    ],
    [
      'tab-indented follow-up paragraph inside <dd>',
      'Term\n: First paragraph.\n\n\tTab paragraph.',
      '<dl>\n<dt>Term</dt>\n<dd>\n<p>First paragraph.</p>\n<p>Tab paragraph.</p>\n</dd>\n</dl>',
    ],
    [
      '8-space indented code block and 4-space third paragraph inside <dd>',
      'Term 2\n\n:   Definition 2\n\n        { some code, part of Definition 2 }\n\n    Third paragraph of definition 2.',
      '<dl>\n<dt>Term 2</dt>\n<dd>\n<p>Definition 2</p>\n<pre><code>{ some code, part of Definition 2 }\n</code></pre>\n<p>Third paragraph of definition 2.</p>\n</dd>\n</dl>',
    ],
    [
      'multi-block <dd> followed by another definition and another term in same <dl>',
      'Term 1\n: Def 1a\n\n    Para 1b\n\n: Def 1c\n\nTerm 2\n: Def 2',
      '<dl>\n<dt>Term 1</dt>\n<dd>\n<p>Def 1a</p>\n<p>Para 1b</p>\n</dd>\n<dd>Def 1c</dd>\n<dt>Term 2</dt>\n<dd>Def 2</dd>\n</dl>',
    ],
  ])('parses %s', (_label, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  // ---- Non-interference with normal paragraphs, emojis, and orphan markers ----
  test.each([
    [
      'normal paragraph without colon',
      'Just a plain paragraph\nwith two lines.',
      '<p>Just a plain paragraph\nwith two lines.</p>',
    ],
    [
      'normal paragraph with mid-line colon',
      'Note: this is not a definition list.',
      '<p>Note: this is not a definition list.</p>',
    ],
    [
      'emoji shortcode (:rocket:) without space after colon',
      'Launch\n:rocket: Liftoff!',
      '<p>Launch\n:rocket: Liftoff!</p>',
    ],
    [
      'multiple emoji shortcodes on consecutive lines',
      ':smile:\n:rocket:\n:tada:',
      '<p>:smile:\n:rocket:\n:tada:</p>',
    ],
    [
      'double colon (::) without space after first colon',
      'Namespace\n::std::vector',
      '<p>Namespace\n::std::vector</p>',
    ],
    [
      'bare colon without trailing space',
      'Heading\n:',
      '<p>Heading\n:</p>',
    ],
    [
      'escaped colon marker (\\:)',
      'Term\n\\: Not a definition',
      '<p>Term\n: Not a definition</p>',
    ],
    [
      'escaped tilde marker (\\~)',
      'Term\n\\~ Not a definition',
      '<p>Term\n~ Not a definition</p>',
    ],
    [
      'double tilde (~~) is not treated as a definition marker',
      'Term\n~~ Not a definition',
      '<p>Term\n~~ Not a definition</p>',
    ],
    [
      'subscript (~sub~) without space after tilde is not a definition marker',
      'Formula\n~2~O',
      '<p>Formula\n~2~O</p>',
    ],
    [
      'orphan definition marker at start of document (no preceding term)',
      ': Orphan definition without term',
      '<p>: Orphan definition without term</p>',
    ],
    [
      'orphan tilde definition marker at start of document',
      '~ Orphan tilde without term',
      '<p>~ Orphan tilde without term</p>',
    ],
    [
      '4-space indented colon line is not treated as a definition marker',
      'Term\n    : Indented four spaces',
      '<p>Term\n    : Indented four spaces</p>',
    ],
    [
      'tab-indented colon line is not treated as a definition marker',
      'Term\n\t: Tab indented',
      '<p>Term\n\t: Tab indented</p>',
    ],
    [
      '4-space indented term followed by colon line is left untouched',
      '    Code line\n: Not a definition for code',
      '<p>    Code line\n: Not a definition for code</p>',
    ],
  ])('does not misparse %s', (_label, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  test('opt-in only: not included in basicPreset or standardPreset', () => {
    const input = 'Apple\n: Pomaceous fruit.';
    expect(tinyMarkdown(basicPreset).render(input)).toBe('<p>Apple\n: Pomaceous fruit.</p>');
    expect(tinyMarkdown(standardPreset).render(input)).toBe('<p>Apple\n: Pomaceous fruit.</p>');
  });
});

describe('definitionLists integration with inline and block modules', () => {
  const mdFull = tinyMarkdown(
    codeBlocks,
    blockquotes,
    headings,
    hr,
    footnotes,
    tables,
    lists,
    definitionLists,
    indentedCodeBlocks,
    inlineCode,
    bold,
    italics,
    strikethrough,
    subSup,
    links,
    brs
  );

  test.each([
    [
      'inline formatting inside both <dt> and <dd>',
      '**Apple** (`Malus`)\n: *Pomaceous* fruit — see [Wikipedia](https://en.wikipedia.org/wiki/Apple).',
      '<dl>\n<dt><strong>Apple</strong> (<code>Malus</code>)</dt>\n<dd><em>Pomaceous</em> fruit — see <a href="https://en.wikipedia.org/wiki/Apple">Wikipedia</a>.</dd>\n</dl>',
    ],
    [
      'markdown-it demo multi-paragraph + 8-space code inside <dd> with indentedCodeBlocks active',
      'Term 2 with *inline markup*\n\n:   Definition 2\n\n        { some code, part of Definition 2 }\n\n    Third paragraph of definition 2.\n\n*After*',
      '<dl>\n<dt>Term 2 with <em>inline markup</em></dt>\n<dd>\n<p>Definition 2</p>\n<pre><code>{ some code, part of Definition 2 }\n</code></pre>\n<p>Third paragraph of definition 2.</p>\n</dd>\n</dl>\n<p><em>After</em></p>',
    ],
    [
      'does not interfere with strikethrough (~~) or subscript (~sub~)',
      'Word\n~~deleted~~ and H~2~O',
      '<p>Word\n<del>deleted</del> and H<sub>2</sub>O</p>',
    ],
    [
      'hard line breaks (trailing two spaces) preserved inside <dd>',
      'Address\n: 123 Main St  \n  Melbourne VIC',
      '<dl>\n<dt>Address</dt>\n<dd>123 Main St<br>\nMelbourne VIC</dd>\n</dl>',
    ],
    [
      'does not interfere with fenced code blocks (``` or ~~~)',
      '~~~markdown\nApple\n~ Not a definition list\n~~~',
      '<pre><code class="language-markdown">Apple\n~ Not a definition list\n</code></pre>',
    ],
    [
      'does not interfere with 4-space indented code blocks',
      '    Apple\n    : Indented code block',
      '<pre><code>Apple\n: Indented code block\n</code></pre>',
    ],
    [
      'does not steal a preceding 4-space indented code block for a loose : line',
      '    code()\n\n: Orphan after code',
      '<pre><code>code()\n</code></pre>\n<p>: Orphan after code</p>',
    ],
    [
      'does not steal a preceding heading for an orphan : line',
      '## Glossary\n\n: Orphan after heading',
      '<h2>Glossary</h2>\n<p>: Orphan after heading</p>',
    ],
    [
      'works inside blockquotes',
      '> Apple\n> : Fruit inside blockquote.',
      '<blockquote>\n<dl>\n<dt>Apple</dt>\n<dd>Fruit inside blockquote.</dd>\n</dl>\n</blockquote>',
    ],
    [
      'coexists cleanly with headings, lists, and footnotes',
      '## Terms\n\n- Bullet 1\n\nApple\n: Fruit[^1].\n\n[^1]: Footnote text.',
      '<h2>Terms</h2>\n<ul>\n<li>Bullet 1</li>\n</ul>\n<dl>\n<dt>Apple</dt>\n<dd>Fruit<sup id="fnref-1"><a href="#fn-1" class="footnote-ref">1</a></sup>.</dd>\n</dl>\n<section class="footnotes">\n<hr>\n<ol>\n<li id="fn-1">Footnote text. <a href="#fnref-1" class="footnote-backref">↩</a></li>\n</ol>\n</section>',
    ],
  ])('handles %s', (_label, input, expected) => {
    expect(mdFull(input).html()).toBe(expected);
  });
});

describe('definitionLists security (XSS & ReDoS)', () => {
  const mdSec = tinyMarkdown(definitionLists, inlineCode, bold, italics, links);
  const mdWhitelist = tinyMarkdown(definitionLists, htmlWhitelist(), links);

  test.each([
    [
      'script tag in <dt> term',
      '<script>alert(1)</script>\n: Safe definition',
      '<dl>\n<dt>&lt;script&gt;alert(1)&lt;/script&gt;</dt>\n<dd>Safe definition</dd>\n</dl>',
    ],
    [
      'script tag and event handler in <dd> definition',
      'Term\n: <img src=x onerror="alert(1)"><script>evil()</script>',
      '<dl>\n<dt>Term</dt>\n<dd>&lt;img src=x onerror="alert(1)"&gt;&lt;script&gt;evil()&lt;/script&gt;</dd>\n</dl>',
    ],
    [
      'script tag in nested 8-space code block and 4-space continuation <p> inside <dd>',
      'Term\n: First\n\n        <script>alert(1)</script>\n\n    <img src=x onerror=alert(2)>',
      '<dl>\n<dt>Term</dt>\n<dd>\n<p>First</p>\n<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;\n</code></pre>\n<p>&lt;img src=x onerror=alert(2)&gt;</p>\n</dd>\n</dl>',
    ],
    [
      'javascript: URL in link inside <dt> and <dd>',
      '[Click](javascript:alert(1))\n: [Bad](javascript:alert(2))',
      '<dl>\n<dt>Click</dt>\n<dd>Bad</dd>\n</dl>',
    ],
    [
      'literal sentinel character \\u001A injection is stripped by core',
      'Term \u001A0\u001A\n: Def `code` \u001A0\u001A',
      '<dl>\n<dt>Term 0</dt>\n<dd>Def <code>code</code> 0</dd>\n</dl>',
    ],
    [
      'HTML injection via continuation lines is escaped',
      'Term\n: Safe line\n  <svg onload=alert(1)>',
      '<dl>\n<dt>Term</dt>\n<dd>Safe line\n&lt;svg onload=alert(1)&gt;</dd>\n</dl>',
    ],
  ])('prevents XSS for %s', (_label, input, expected) => {
    const html = mdSec(input).html();
    expect(html).toBe(expected);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('javascript:');
  });

  test('sanitizes HTML safely when paired with htmlWhitelist()', () => {
    const html = mdWhitelist(
      '<b>Safe</b><script>alert(1)</script>\n: <a href="javascript:alert(1)" onclick="evil()">Link</a>'
    ).html();
    expect(html).toBe(
      '<dl>\n<dt><b>Safe</b>&lt;script&gt;alert(1)&lt;/script&gt;</dt>\n<dd><a>Link</a></dd>\n</dl>'
    );
  });

  test('ReDoS & algorithmic DoS resilience (< 500ms on large adversarial inputs)', () => {
    const adversarialInputs = [
      // 10,000 colon-prefixed lines without space (emoji/shortcode storm)
      ':'.repeat(20_000) + '\n' + ':a:'.repeat(10_000),
      // 10,000 tilde-prefixed lines
      '~'.repeat(20_000) + '\n' + '~a~'.repeat(10_000),
      // 5,000 term/definition pairs
      Array.from({ length: 5_000 }, (_, i) => `Term ${i}\n: Definition ${i}`).join('\n\n'),
      // Deep whitespace prefix before colon
      'Term\n' + ' '.repeat(20_000) + ': Not a marker',
      // 5,000 continuation lines inside a single definition
      'Term\n: Start\n' + '  continuation line\n'.repeat(5_000),
      // 2,000 blank-line-separated indented continuation blocks inside a single <dd>
      'Term\n: Start\n\n' + '    Indented para\n\n'.repeat(2_000),
      // 5,000 orphan definition blocks
      ': orphan\n\n'.repeat(5_000),
    ];

    for (const payload of adversarialInputs) {
      const start = performance.now();
      mdSec(payload).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    }
  });
});
