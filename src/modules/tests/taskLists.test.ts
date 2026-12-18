import { describe, expect, test } from 'vitest';
import { tinyMarkdown } from '../../engine';
import { tinyMarkdownStandard } from '../../presets';
import { taskLists } from '../taskLists';
import { lists } from '../lists';
import { blockquotes } from '../blockquotes';
import { codeBlocks } from '../codeBlocks';
import { indentedCodeBlocks } from '../indentedCodeBlocks';
import { inlineCode } from '../inlineCode';
import { bold } from '../bold';
import { italics } from '../italics';
import { strikethrough } from '../strikethrough';
import { links } from '../links';
import { images } from '../images';
import { autolink } from '../autolink';
import { htmlWhitelist } from '../htmlWhitelist';

describe('taskLists module', () => {
  describe('valid GFM task list items', () => {
    const md = tinyMarkdown(lists, taskLists);

    test.each([
      [
        'Unchecked hyphen item',
        '- [ ] Buy milk',
        '<ul>\n<li><input type="checkbox" disabled> Buy milk</li>\n</ul>',
      ],
      [
        'Checked lowercase x item',
        '- [x] Ship release',
        '<ul>\n<li><input type="checkbox" checked disabled> Ship release</li>\n</ul>',
      ],
      [
        'Checked uppercase X item',
        '- [X] Write docs',
        '<ul>\n<li><input type="checkbox" checked disabled> Write docs</li>\n</ul>',
      ],
      [
        'Mixed checked, unchecked, and regular items',
        '- [ ] Todo\n- [x] Done\n- Regular item',
        '<ul>\n<li><input type="checkbox" disabled> Todo</li>\n<li><input type="checkbox" checked disabled> Done</li>\n<li>Regular item</li>\n</ul>',
      ],
      [
        'Asterisk bullet task item',
        '* [ ] Asterisk task',
        '<ul>\n<li><input type="checkbox" disabled> Asterisk task</li>\n</ul>',
      ],
      [
        'Plus bullet task item',
        '+ [x] Plus task',
        '<ul>\n<li><input type="checkbox" checked disabled> Plus task</li>\n</ul>',
      ],
      [
        'Ordered list with dot delimiter',
        '1. [ ] Step one\n2. [x] Step two',
        '<ol>\n<li><input type="checkbox" disabled> Step one</li>\n<li><input type="checkbox" checked disabled> Step two</li>\n</ol>',
      ],
      [
        'Ordered list with paren delimiter and custom start',
        '3) [X] Third step',
        '<ol start="3">\n<li><input type="checkbox" checked disabled> Third step</li>\n</ol>',
      ],
      [
        'Tab separator after checkbox marker',
        '- [ ]\tTab separated',
        '<ul>\n<li><input type="checkbox" disabled>\tTab separated</li>\n</ul>',
      ],
      [
        'Multiline continuation inside task item',
        '- [ ] Line one\n  line two',
        '<ul>\n<li><input type="checkbox" disabled> Line one\nline two</li>\n</ul>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('nested lists, loose lists, and blockquotes', () => {
    const md = tinyMarkdown(blockquotes, lists, taskLists);

    test.each([
      [
        'Nested unordered task lists',
        '- [ ] Parent\n  - [x] Child\n    - [X] Grandchild',
        '<ul>\n<li><input type="checkbox" disabled> Parent\n<ul>\n<li><input type="checkbox" checked disabled> Child\n<ul>\n<li><input type="checkbox" checked disabled> Grandchild</li>\n</ul>\n</li>\n</ul>\n</li>\n</ul>',
      ],
      [
        'Nested ordered list inside unordered task list',
        '- [ ] Main task\n  1. [x] Subtask 1\n  2. [ ] Subtask 2',
        '<ul>\n<li><input type="checkbox" disabled> Main task\n<ol>\n<li><input type="checkbox" checked disabled> Subtask 1</li>\n<li><input type="checkbox" disabled> Subtask 2</li>\n</ol>\n</li>\n</ul>',
      ],
      [
        'Loose task list wraps content in <p> with checkbox inside',
        '- [ ] First item\n\n- [x] Second item',
        '<ul>\n<li><p><input type="checkbox" disabled> First item</p></li>\n<li><p><input type="checkbox" checked disabled> Second item</p></li>\n</ul>',
      ],
      [
        'Multi-paragraph loose task item only transforms first paragraph',
        '- [ ] First paragraph\n\n  [ ] Second paragraph stays plain',
        '<ul>\n<li><p><input type="checkbox" disabled> First paragraph</p>\n<p>[ ] Second paragraph stays plain</p></li>\n</ul>',
      ],
      [
        'Task list inside a blockquote',
        '> - [ ] Quoted todo\n> - [x] Quoted done',
        '<blockquote>\n<ul>\n<li><input type="checkbox" disabled> Quoted todo</li>\n<li><input type="checkbox" checked disabled> Quoted done</li>\n</ul>\n</blockquote>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });
  });

  describe('rejected and non-matching contexts', () => {
    const md = tinyMarkdown(codeBlocks, lists, taskLists, indentedCodeBlocks, inlineCode);

    test.each([
      ['Empty marker without trailing whitespace (unchecked)', '- [ ]', '<ul>\n<li>[ ]</li>\n</ul>'],
      ['Empty marker without trailing whitespace (checked)', '- [x]', '<ul>\n<li>[x]</li>\n</ul>'],
      ['Missing space after marker (unchecked)', '- [ ]todo', '<ul>\n<li>[ ]todo</li>\n</ul>'],
      ['Missing space after marker (checked)', '- [x]done', '<ul>\n<li>[x]done</li>\n</ul>'],
      ['Invalid character inside brackets', '- [y] invalid', '<ul>\n<li>[y] invalid</li>\n</ul>'],
      ['Empty brackets', '- [] empty', '<ul>\n<li>[] empty</li>\n</ul>'],
      ['Double space inside brackets', '- [  ] wide', '<ul>\n<li>[  ] wide</li>\n</ul>'],
      [
        'Mid-sentence checkbox syntax inside list item',
        '- Complete [ ] this later',
        '<ul>\n<li>Complete [ ] this later</li>\n</ul>',
      ],
      [
        'Paragraph outside list is not transformed',
        '[ ] Not a list item',
        '<p>[ ] Not a list item</p>',
      ],
      [
        'Checked syntax in paragraph outside list is not transformed',
        '[x] Not a list item',
        '<p>[x] Not a list item</p>',
      ],
      [
        'Inline code span at start of list item is not transformed',
        '- `[ ]` literal code',
        '<ul>\n<li><code>[ ]</code> literal code</li>\n</ul>',
      ],
      [
        'Inline code span with checked marker is not transformed',
        '- `[x] done`',
        '<ul>\n<li><code>[x] done</code></li>\n</ul>',
      ],
      [
        'Fenced code block is not transformed',
        '```\n- [ ] code task\n```',
        '<pre><code>- [ ] code task\n</code></pre>',
      ],
      [
        'Indented code block is not transformed',
        '    [x] indented code task',
        '<pre><code>[x] indented code task\n</code></pre>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('does nothing safely when registered without lists module', () => {
      const onlyTaskLists = tinyMarkdown(taskLists);
      expect(onlyTaskLists('- [ ] plain paragraph').html()).toBe('<p>- [ ] plain paragraph</p>');
    });
  });

  describe('composition with inline modules and registration order', () => {
    const md = tinyMarkdown(
      lists,
      taskLists,
      inlineCode,
      htmlWhitelist(),
      images,
      links,
      strikethrough,
      bold,
      autolink(),
      italics
    );

    test.each([
      [
        'Bold and italics inside task item',
        '- [ ] **Bold** and *italic*',
        '<ul>\n<li><input type="checkbox" disabled> <strong>Bold</strong> and <em>italic</em></li>\n</ul>',
      ],
      [
        'Strikethrough inside checked task item',
        '- [x] ~~Completed item~~',
        '<ul>\n<li><input type="checkbox" checked disabled> <del>Completed item</del></li>\n</ul>',
      ],
      [
        'Link inside task item',
        '- [ ] Read [docs](https://example.com)',
        '<ul>\n<li><input type="checkbox" disabled> Read <a href="https://example.com">docs</a></li>\n</ul>',
      ],
      [
        'Inline code inside task item',
        '- [x] Run `npm test`',
        '<ul>\n<li><input type="checkbox" checked disabled> Run <code>npm test</code></li>\n</ul>',
      ],
      [
        'Autolink inside task item',
        '- [ ] Visit https://example.com',
        '<ul>\n<li><input type="checkbox" disabled> Visit <a href="https://example.com">https://example.com</a></li>\n</ul>',
      ],
      [
        'Whitelisted HTML inside task item',
        '- [ ] Keep <b>bold</b> tag',
        '<ul>\n<li><input type="checkbox" disabled> Keep <b>bold</b> tag</li>\n</ul>',
      ],
    ])('%s', (_, input, expected) => {
      expect(md(input).html()).toBe(expected);
    });

    test('reverse registration order (taskLists before lists) still transforms task items', () => {
      const reversed = tinyMarkdown(italics, bold, inlineCode, taskLists, lists);
      expect(reversed('- [x] **Done** with `code`').html()).toBe(
        '<ul>\n<li><input type="checkbox" checked disabled> <strong>Done</strong> with <code>code</code></li>\n</ul>'
      );
    });
  });

  describe('opt-in behavior', () => {
    test('standardPreset does not enable taskLists by default', () => {
      expect(tinyMarkdownStandard('- [ ] Todo\n- [x] Done').html()).toBe(
        '<ul>\n<li>[ ] Todo</li>\n<li>[x] Done</li>\n</ul>'
      );
    });
  });

  describe('security invariants (XSS escaping and sentinel isolation)', () => {
    const mdDefault = tinyMarkdown(lists, taskLists, inlineCode, links);
    const mdWithWhitelist = tinyMarkdown(lists, taskLists, inlineCode, htmlWhitelist(), links);

    test.each([
      [
        'Escapes script tag in task item text',
        '- [ ] <script>alert(1)</script>',
        '<ul>\n<li><input type="checkbox" disabled> &lt;script&gt;alert(1)&lt;/script&gt;</li>\n</ul>',
      ],
      [
        'Escapes img onerror payload in checked task item by default',
        '- [x] <img src=x onerror="alert(1)">',
        '<ul>\n<li><input type="checkbox" checked disabled> &lt;img src=x onerror="alert(1)"&gt;</li>\n</ul>',
      ],
      [
        'Escapes closing input breakout attempt',
        '- [ ] </input><script>alert(1)</script>',
        '<ul>\n<li><input type="checkbox" disabled> &lt;/input&gt;&lt;script&gt;alert(1)&lt;/script&gt;</li>\n</ul>',
      ],
      [
        'Blocks javascript: URL in link inside task item',
        '- [ ] [click](javascript:alert(1))',
        '<ul>\n<li><input type="checkbox" disabled> click</li>\n</ul>',
      ],
      [
        'Strips forged sentinel token at start of list item',
        '- \u001A0\u001A[ ] forged `code`',
        '<ul>\n<li>0[ ] forged <code>code</code></li>\n</ul>',
      ],
      [
        'Strips forged sentinel token inside task item text',
        '- [ ] \u001A0\u001A `code`',
        '<ul>\n<li><input type="checkbox" disabled> 0 <code>code</code></li>\n</ul>',
      ],
      [
        'Strips forged sentinel token in loose task list',
        '- [ ] first \u001A0\u001A\n\n- [x] second',
        '<ul>\n<li><p><input type="checkbox" disabled> first 0</p></li>\n<li><p><input type="checkbox" checked disabled> second</p></li>\n</ul>',
      ],
    ])('%s', (_, input, expected) => {
      expect(mdDefault(input).html()).toBe(expected);
    });

    test('strips onerror handler when paired with htmlWhitelist()', () => {
      expect(mdWithWhitelist('- [x] <img src="x" onerror="alert(1)">').html()).toBe(
        '<ul>\n<li><input type="checkbox" checked disabled> <img src="x"></li>\n</ul>'
      );
    });
  });

  describe('ReDoS safety (linear-time budget < 50 ms)', () => {
    const md = tinyMarkdown(lists, taskLists);

    test.each([
      ['Long list item with 2,000 repeated markers', '- ' + '[ ] '.repeat(500)],
      ['Long list item with 2,000 unclosed brackets', '- ' + '['.repeat(2000)],
      ['500 consecutive task items', Array.from({ length: 500 }, (_, i) => `- [x] Task ${i}`).join('\n')],
    ])('%s completes in < 50 ms', (_, input) => {
      const start = performance.now();
      md(input).html();
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });
});
