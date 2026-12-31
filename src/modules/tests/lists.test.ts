import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { lists } from '../lists';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';
import { codeBlocks } from '../codeBlocks';
import { blockquotes } from '../blockquotes';
import { headings } from '../headings';
import { hr } from '../hr';

describe('lists plugin', () => {
  const md = tinyMarkdown(lists);

  //---- Unordered lists with various bullet markers ----
  test.each([
    ['- Item 1\n- Item 2', '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'],
    ['* Item 1\n* Item 2', '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'],
    ['+ Item 1\n+ Item 2', '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>'],
  ])('parses unordered list: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Ordered lists (dot and paren markers) ----
  test.each([
    ['1. First\n2. Second\n3. Third', '<ol>\n<li>First</li>\n<li>Second</li>\n<li>Third</li>\n</ol>'],
    ['1. One', '<ol>\n<li>One</li>\n</ol>'],
    ['0. Zero\n1. One', '<ol start="0">\n<li>Zero</li>\n<li>One</li>\n</ol>'],
    ['1) First\n2) Second\n3) Third', '<ol>\n<li>First</li>\n<li>Second</li>\n<li>Third</li>\n</ol>'],
    ['3) Third\n4) Fourth', '<ol start="3">\n<li>Third</li>\n<li>Fourth</li>\n</ol>'],
  ])('parses ordered list: %s', (input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Paragraph interruption rules (CommonMark §5.3) ----
  test.each([
    [
      'Non-1 dot ordered marker does not interrupt paragraph',
      'The number of windows in my house is\n14. The number of doors is 6.',
      '<p>The number of windows in my house is\n14. The number of doors is 6.</p>',
    ],
    [
      'Non-1 paren ordered marker does not interrupt paragraph',
      'Intro line\n2) Not a list item',
      '<p>Intro line\n2) Not a list item</p>',
    ],
    [
      '1. ordered marker interrupts paragraph',
      'Intro line\n1. First item\n2. Second item',
      '<p>Intro line</p>\n<ol>\n<li>First item</li>\n<li>Second item</li>\n</ol>',
    ],
    [
      '1) ordered marker interrupts paragraph',
      'Intro line\n1) First item\n2) Second item',
      '<p>Intro line</p>\n<ol>\n<li>First item</li>\n<li>Second item</li>\n</ol>',
    ],
    [
      'Empty list item does not interrupt paragraph',
      'Foo\n-',
      '<p>Foo\n-</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Splitting lists when marker changes (CommonMark §5.3) ----
  test.each([
    [
      'Different bullet markers split into separate <ul> lists',
      '- a\n* b\n+ c',
      '<ul>\n<li>a</li>\n</ul>\n<ul>\n<li>b</li>\n</ul>\n<ul>\n<li>c</li>\n</ul>',
    ],
    [
      'Different bullet markers across blank line stay tight separate lists',
      '- a\n\n* b',
      '<ul>\n<li>a</li>\n</ul>\n<ul>\n<li>b</li>\n</ul>',
    ],
    [
      'Ordered list delimiter change (. vs )) splits into separate <ol> lists',
      '1. a\n2) b',
      '<ol>\n<li>a</li>\n</ol>\n<ol start="2">\n<li>b</li>\n</ol>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Empty list items ----
  test.each([
    ['Single empty hyphen item', '-', '<ul>\n<li></li>\n</ul>'],
    ['Single empty asterisk item with trailing spaces', '*   ', '<ul>\n<li></li>\n</ul>'],
    ['Empty item among populated items', '- foo\n-\n- bar', '<ul>\n<li>foo</li>\n<li></li>\n<li>bar</li>\n</ul>'],
    ['Empty ordered dot item', '1.', '<ol>\n<li></li>\n</ol>'],
    ['Empty ordered paren item', '1)', '<ol>\n<li></li>\n</ol>'],
    ['Empty item in loose list stays <li></li>', '- foo\n\n-', '<ul>\n<li><p>foo</p></li>\n<li></li>\n</ul>'],
    [
      'Empty item followed by blank line does not absorb indented paragraph (CommonMark #280)',
      '-\n\n  foo',
      '<ul>\n<li></li>\n</ul>\n<p>  foo</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Content-indent sibling vs nested rules (CommonMark §5.2) ----
  test.each([
    [
      'Staircase 0-3 space indentation stays a single flat unordered list (CommonMark #310)',
      '- a\n - b\n  - c\n   - d\n  - e\n - f\n- g',
      '<ul>\n<li>a</li>\n<li>b</li>\n<li>c</li>\n<li>d</li>\n<li>e</li>\n<li>f</li>\n<li>g</li>\n</ul>',
    ],
    [
      'Staircase 0-3 space loose ordered items stay a single loose <ol> (CommonMark #311)',
      '1. a\n\n  2. b\n\n   3. c',
      '<ol>\n<li><p>a</p></li>\n<li><p>b</p></li>\n<li><p>c</p></li>\n</ol>',
    ],
    [
      '4-space indented marker below 3-space sibling is a continuation line (CommonMark #312)',
      '- a\n - b\n  - c\n   - d\n    - e',
      '<ul>\n<li>a</li>\n<li>b</li>\n<li>c</li>\n<li>d\n- e</li>\n</ul>',
    ],
    [
      '3-space bullet under 4-col ordered marker splits into sibling <ul> (CommonMark #297)',
      '10) foo\n   - bar',
      '<ol start="10">\n<li>foo</li>\n</ol>\n<ul>\n<li>bar</li>\n</ul>',
    ],
    [
      'Top-level 4-space indented marker is not parsed as a list (CommonMark #289)',
      '    1. foo\n    2. bar',
      '<p>    1. foo\n    2. bar</p>',
    ],
    [
      'Wide marker padding (4 spaces) aligns continuation paragraph to contentIndent (CommonMark #258)',
      ' -    one\n\n      two',
      '<ul>\n<li><p>one</p>\n<p>two</p></li>\n</ul>',
    ],
    [
      'Under-indented paragraph after wide marker closes list (CommonMark #276)',
      '-    foo\n\n  bar',
      '<ul>\n<li>foo</li>\n</ul>\n<p>  bar</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Same-line nested lists (CommonMark #298, #299) ----
  test.each([
    [
      'Same-line nested unordered list',
      '- - foo',
      '<ul>\n<li>\n<ul>\n<li>foo</li>\n</ul>\n</li>\n</ul>',
    ],
    [
      'Same-line nested mixed ordered/unordered list',
      '1. - 2. foo',
      '<ol>\n<li>\n<ul>\n<li>\n<ol start="2">\n<li>foo</li>\n</ol>\n</li>\n</ul>\n</li>\n</ol>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });

  //---- Nested lists and HTML5 structure ----
  test('renders 2-level nested unordered list with strict HTML5 li nesting', () => {
    const input = '- Parent\n  - Child';
    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li>Parent\n' +
      '<ul>\n' +
      '<li>Child</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '</ul>'
    );
  });

  test('renders 3-level deeply nested list', () => {
    const input = [
      '- Level 1',
      '  - Level 2',
      '    - Level 3',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li>Level 1\n' +
      '<ul>\n' +
      '<li>Level 2\n' +
      '<ul>\n' +
      '<li>Level 3</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '</ul>'
    );
  });

  test('renders mixed ordered and unordered lists', () => {
    const input = [
      '1. Preparation',
      '   - Gather ingredients',
      '   - Preheat oven',
      '2. Cooking',
      '   - Mix together',
      '3. Serving',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ol>\n' +
      '<li>Preparation\n' +
      '<ul>\n' +
      '<li>Gather ingredients</li>\n' +
      '<li>Preheat oven</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '<li>Cooking\n' +
      '<ul>\n' +
      '<li>Mix together</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '<li>Serving</li>\n' +
      '</ol>'
    );
  });

  test('handles adjacent paragraphs without blank lines', () => {
    const input = 'Intro text\n- List A\n- List B\nOutro text';
    expect(md(input).html()).toBe(
      '<p>Intro text</p>\n<ul>\n<li>List A</li>\n<li>List B</li>\n</ul>\n<p>Outro text</p>'
    );
  });

  test('handles loose lists separated by blank lines with <p> wrappers', () => {
    const input = '- First\n\n- Second';
    expect(md(input).html()).toBe(
      '<ul>\n<li><p>First</p></li>\n<li><p>Second</p></li>\n</ul>'
    );
  });

  test('marks entire list as loose if any item is separated by a blank line', () => {
    const input = '- Item 1\n- Item 2\n\n- Item 3';
    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><p>Item 1</p></li>\n' +
      '<li><p>Item 2</p></li>\n' +
      '<li><p>Item 3</p></li>\n' +
      '</ul>'
    );
  });

  //---- Custom ordered list start numbers ----
  test('ordered list starting at 1 omits start attribute', () => {
    expect(md('1. First\n2. Second').html()).toBe(
      '<ol>\n<li>First</li>\n<li>Second</li>\n</ol>'
    );
  });

  test('ordered list starting at number other than 1 emits start attribute', () => {
    expect(md('3. Third\n4. Fourth').html()).toBe(
      '<ol start="3">\n<li>Third</li>\n<li>Fourth</li>\n</ol>'
    );
    expect(md('10. Ten').html()).toBe(
      '<ol start="10">\n<li>Ten</li>\n</ol>'
    );
  });

  test('loose ordered list maintains start attribute and single container', () => {
    const input = '5. Fifth\n\n6. Sixth\n\n7. Seventh';
    expect(md(input).html()).toBe(
      '<ol start="5">\n' +
      '<li><p>Fifth</p></li>\n' +
      '<li><p>Sixth</p></li>\n' +
      '<li><p>Seventh</p></li>\n' +
      '</ol>'
    );
  });

  //---- Multi-paragraph list continuation & scoped looseness ----
  test('supports multi-paragraph list items indented by 2+ spaces', () => {
    const input = [
      '- First item',
      '',
      '  Second paragraph of first item',
      '',
      '- Second item',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><p>First item</p>\n<p>Second paragraph of first item</p></li>\n' +
      '<li><p>Second item</p></li>\n' +
      '</ul>'
    );
  });

  test('supports multi-paragraph list items indented by tabs', () => {
    const input = '- First item\n\n\tTab-indented paragraph\n\n- Second item';
    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><p>First item</p>\n<p>Tab-indented paragraph</p></li>\n' +
      '<li><p>Second item</p></li>\n' +
      '</ul>'
    );
  });

  test('renders tight nested sublist inside loose outer list', () => {
    const input = [
      '- Outer 1',
      '  - Inner 1',
      '  - Inner 2',
      '',
      '- Outer 2',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><p>Outer 1</p>\n' +
      '<ul>\n' +
      '<li>Inner 1</li>\n' +
      '<li>Inner 2</li>\n' +
      '</ul>\n' +
      '</li>\n' +
      '<li><p>Outer 2</p></li>\n' +
      '</ul>'
    );
  });

  test.each([
    [
      'Multi-paragraph item immediately followed by sibling marks list loose (CommonMark #316)',
      '- a\n- b\n\n  c\n- d',
      '<ul>\n<li><p>a</p></li>\n<li><p>b</p>\n<p>c</p></li>\n<li><p>d</p></li>\n</ul>',
    ],
    [
      'Deeply nested multi-paragraph item only loosens innermost list (CommonMark #307)',
      '- foo\n  - bar\n    - baz\n\n\n      bim',
      '<ul>\n<li>foo\n<ul>\n<li>bar\n<ul>\n<li><p>baz</p>\n<p>bim</p></li>\n</ul>\n</li>\n</ul>\n</li>\n</ul>',
    ],
    [
      'Loose inner sublist keeps outer list tight (CommonMark #319)',
      '- a\n  - b\n\n    c\n- d',
      '<ul>\n<li>a\n<ul>\n<li><p>b</p>\n<p>c</p></li>\n</ul>\n</li>\n<li>d</li>\n</ul>',
    ],
    [
      'Parent continuation paragraph after tight nested sublist (CommonMark #325)',
      '* foo\n  * bar\n\n  baz',
      '<ul>\n<li><p>foo</p>\n<ul>\n<li>bar</li>\n</ul>\n<p>baz</p>\n</li>\n</ul>',
    ],
    [
      '5+ spaces after list marker caps content indent at marker + 1 (CommonMark §5.2)',
      '-     code',
      '<ul>\n<li>code</li>\n</ul>',
    ],
    [
      'Indented continuation line immediately after empty list item',
      '-\n  continued',
      '<ul>\n<li>continued</li>\n</ul>',
    ],
    [
      'Multi-line indented continuation attached to p tuple inside mixed block',
      '- a\n\n  b\n  c\n- d',
      '<ul>\n<li><p>a</p>\n<p>b\nc</p></li>\n<li><p>d</p></li>\n</ul>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('lists integration with inline formatting', () => {
  const md = tinyMarkdown(lists, bold, italics, inlineCode, links);

  test('formats inline styles inside list items', () => {
    const input = [
      '- **Bold** item',
      '- *Italic* item',
      '- `code` item',
      '- [Link](https://example.com)',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><strong>Bold</strong> item</li>\n' +
      '<li><em>Italic</em> item</li>\n' +
      '<li><code>code</code> item</li>\n' +
      '<li><a href="https://example.com">Link</a></li>\n' +
      '</ul>'
    );
  });

  test('formats inline styles inside loose multi-paragraph list items', () => {
    const input = [
      '- **Bold** item',
      '',
      '  *Italic* paragraph',
      '',
      '- Final `item`',
    ].join('\n');

    expect(md(input).html()).toBe(
      '<ul>\n' +
      '<li><p><strong>Bold</strong> item</p>\n<p><em>Italic</em> paragraph</p></li>\n' +
      '<li><p>Final <code>item</code></p></li>\n' +
      '</ul>'
    );
  });
});

describe('lists XSS / HTML escaping', () => {
  const md = tinyMarkdown(lists);

  test.each([
    [
      'Unordered list item escapes script tag',
      '- <script>alert(1)</script>',
      '<ul>\n<li>&lt;script&gt;alert(1)&lt;/script&gt;</li>\n</ul>',
    ],
    [
      'Ordered list item escapes img onerror payload',
      '1. <img src=x onerror="alert(1)">',
      '<ol>\n<li>&lt;img src=x onerror="alert(1)"&gt;</li>\n</ol>',
    ],
    [
      'Nested list item escapes svg onload payload',
      '- Parent\n  - <svg onload=alert(1)>',
      '<ul>\n<li>Parent\n<ul>\n<li>&lt;svg onload=alert(1)&gt;</li>\n</ul>\n</li>\n</ul>',
    ],
    [
      'List item escapes closing tag breakout attempt',
      '- </li></ul><script>alert(1)</script>',
      '<ul>\n<li>&lt;/li&gt;&lt;/ul&gt;&lt;script&gt;alert(1)&lt;/script&gt;</li>\n</ul>',
    ],
    [
      'Loose multi-paragraph list continuation escapes HTML',
      '- First\n\n  <iframe src="javascript:alert(1)"></iframe>',
      '<ul>\n<li><p>First</p>\n<p>&lt;iframe src="javascript:alert(1)"&gt;&lt;/iframe&gt;</p></li>\n</ul>',
    ],
    [
      'Ordered list start attribute cannot be injected with quotes or handlers',
      '2" onclick="alert(1). Malicious item',
      '<p>2" onclick="alert(1). Malicious item</p>',
    ],
  ])('%s', (_, input, expected) => {
    expect(md(input).html()).toBe(expected);
  });
});

describe('lists ReDoS / linear-time O(N) safety', () => {
  const md = tinyMarkdown(lists);

  test.each([
    [
      '5,000 nested/indented list lines',
      Array.from({ length: 5000 }, (_, i) => `${'  '.repeat(i % 5)}- Item ${i}`).join('\n'),
      500,
    ],
    [
      '2,000 indented blocks following a list (no O(N^2) lookahead)',
      '- Start\n\n' + Array.from({ length: 2000 }, (_, i) => `    block ${i}`).join('\n\n'),
      500,
    ],
    [
      '1,000 same-line nested list markers',
      '- '.repeat(1000) + 'deep',
      500,
    ],
    [
      '10,000 same-line nested list markers (VULN-014 O(N))',
      '- '.repeat(10000) + 'deep',
      500,
    ],
  ])('%s completes within budget', (_, input, budgetMs) => {
    const start = performance.now();
    md(input).html();
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(budgetMs);
  });

  test('VULN-014: same-line nested marker HR check preserves parity and scales linearly', () => {
    // Thematic break parity inside list items after removing per-iteration slice/regex
    expect(md('- * * *').html()).toBe('<ul>\n<li>\n<hr>\n</li>\n</ul>');
    expect(md('- - - -').html()).toBe('<ul>\n<li>\n<hr>\n</li>\n</ul>');
    expect(md('- _ _ _   ').html()).toBe('<ul>\n<li>\n<hr>\n</li>\n</ul>');
    expect(md('- - - - x').html()).toContain('<li>x</li>');
    expect(md('- * *').html()).toBe('<ul>\n<li>\n<ul>\n<li>\n<ul>\n<li></li>\n</ul>\n</li>\n</ul>\n</li>\n</ul>');

    // Linear scaling sanity check: 20k vs 10k repeated '- ' prefixes
    const input10k = '- '.repeat(10000) + 'deep';
    const input20k = '- '.repeat(20000) + 'deep';
    md(input10k).html(); // warm up JIT
    const t1Start = performance.now();
    md(input10k).html();
    const t1 = performance.now() - t1Start;
    const t2Start = performance.now();
    md(input20k).html();
    const t2 = performance.now() - t2Start;
    expect(t2).toBeLessThan(Math.max(t1 * 2.5, 25));
  });

  test('closes active list when blank-line-separated unindented paragraph precedes another list item', () => {
    const input = '- first\n\nStandalone paragraph\n- second';
    expect(md(input).html()).toBe(
      '<ul>\n<li>first</li>\n</ul>\n<p>Standalone paragraph</p>\n<ul>\n<li>second</li>\n</ul>'
    );
  });
});

describe('lists plugin — Cluster A container blocks in list items (Ticket #114)', () => {
  const mdFull = tinyMarkdown(codeBlocks, blockquotes, headings, hr, lists);

  test.each([
    [
      'fenced code block indented inside numbered list item without splitting list',
      '1. Step one\n\n   ```js\n   const x = 1;\n   ```\n\n2. Step two',
      '<ol>\n<li>Step one\n<pre><code class="language-js">const x = 1;\n</code></pre>\n</li>\n<li>Step two</li>\n</ol>',
    ],
    [
      '4-space indented fenced code block and blockquote inside list item (CommonMark #263)',
      '1.  foo\n\n    ```\n    bar\n    ```\n\n    baz\n\n    > bam',
      '<ol>\n<li><p>foo</p>\n<pre><code>bar\n</code></pre>\n<p>baz</p>\n<blockquote>\n<p>bam</p>\n</blockquote>\n</li>\n</ol>',
    ],
    [
      'blockquote indented inside tight list item (CommonMark #320)',
      '* a\n  > b\n  >\n* c',
      '<ul>\n<li>a\n<blockquote>\n<p>b</p>\n</blockquote>\n</li>\n<li>c</li>\n</ul>',
    ],
    [
      'blockquote and fenced code block inside same tight list item (CommonMark #321)',
      '- a\n  > b\n  ```\n  c\n  ```\n- d',
      '<ul>\n<li>a\n<blockquote>\n<p>b</p>\n</blockquote>\n<pre><code>c\n</code></pre>\n</li>\n<li>d</li>\n</ul>',
    ],
    [
      'thematic break inside list item (CommonMark #61)',
      '- Foo\n- * * *',
      '<ul>\n<li>Foo</li>\n<li>\n<hr>\n</li>\n</ul>',
    ],
    [
      'ATX heading inside list item (CommonMark #300 first item)',
      '- # Foo ###\n- Bar',
      '<ul>\n<li>\n<h1>Foo</h1>\n</li>\n<li>Bar</li>\n</ul>',
    ],
    [
      'top-level unindented fenced code block still closes list',
      '- item\n\n```js\nconst y = 2;\n```',
      '<ul>\n<li>item</li>\n</ul>\n<pre><code class="language-js">const y = 2;\n</code></pre>',
    ],
    [
      'top-level unindented blockquote still closes list',
      '- item\n\n> quote',
      '<ul>\n<li>item</li>\n</ul>\n<blockquote>\n<p>quote</p>\n</blockquote>',
    ],
  ])('%s', (_, input, expected) => {
    expect(mdFull(input).html()).toBe(expected);
  });

  test('sanitizes XSS info string and escapes HTML inside raw 4-space indented list fence', () => {
    const input = '1.  intro\n\n    ```js&#x20;onerror=alert(1)\n    <script>alert(1)</script>\n    ```';
    const html = mdFull(input).html();
    expect(html).toContain('<code class="language-js">');
    expect(html).not.toContain('onerror=');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
