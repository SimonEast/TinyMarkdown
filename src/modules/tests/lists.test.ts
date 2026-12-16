import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { lists } from '../lists';
import { bold } from '../bold';
import { italics } from '../italics';
import { inlineCode } from '../inlineCode';
import { links } from '../links';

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

  //---- Multi-paragraph list continuation ----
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
