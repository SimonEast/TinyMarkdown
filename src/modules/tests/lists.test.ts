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

  //---- Ordered lists ----
  test.each([
    ['1. First\n2. Second\n3. Third', '<ol>\n<li>First</li>\n<li>Second</li>\n<li>Third</li>\n</ol>'],
    ['1. One', '<ol>\n<li>One</li>\n</ol>'],
  ])('parses ordered list: %s', (input, expected) => {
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

  test('handles loose lists separated by blank lines', () => {
    const input = '- First\n\n- Second';
    expect(md(input).html()).toBe(
      '<ul>\n<li>First</li>\n<li>Second</li>\n</ul>'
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
});
